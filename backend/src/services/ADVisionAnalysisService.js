/**
 * ADVisionAnalysisService - Central analysis pipeline with cache, locks, and Meta data collection
 * Extraído fielmente de server.js original (linhas 2134-2391)
 * Convertido para ESM: imports db, metaApi, nvidiaApi, AIOrchestrator, crypto
 */

import crypto from 'crypto';
import { getDb } from '../database/connection.js';
import { getCredentialById, getActiveCredential, getActiveNvidiaCredential } from '../database/connection.js';
import { fetchCampaigns, fetchCampaignMetrics, fetchAds, fetchAdInsights, fetchAdAccounts } from '../utils/metaApi.js';
import { AIOrchestrator } from './AIOrchestrator.js';

// In-memory concurrency guard: Map<dataHash, Promise<analysis result>>
const analysisLocks = new Map();

export class ADVisionAnalysisService {
    static computeDataHash(metaData) {
        // Create deterministic hash from key metrics that would change analysis
        const keyData = {
            account_id: metaData.account?.id,
            period: metaData.period,
            totals: metaData.totals,
            campaigns: metaData.campaigns?.map(c => ({
                id: c.id,
                name: c.name,
                objective: c.objective,
                status: c.status,
                metrics: c.metrics
            }))
        };
        return crypto.createHash('sha256').update(JSON.stringify(keyData)).digest('hex').substring(0, 32);
    }

    static async getOrCreateAnalysis(userAccountId, accountId, period, metaCredId, nvidiaCredId, forceNew = false) {
        const db = getDb();
        const metaCred = getCredentialById(metaCredId, db);
        if (!metaCred) throw new Error('Credencial Meta não encontrada');

        // ===== FAST CACHE CHECK FIRST (no Meta API calls) =====
        if (!forceNew) {
            // Look for recent completed execution (within 6 hours) for same account/period
            const recentExecution = db.prepare(`
                SELECT e.*, r.html_content, r.executive_summary, r.full_report_json, r.data_hash
                FROM ai_executions e
                JOIN ai_reports r ON r.execution_id = e.id
                WHERE e.user_account_id = ? 
                AND e.account_id = ?
                AND e.period = ?
                AND e.status = 'completed'
                AND datetime(e.completed_at) > datetime('now', '-6 hours')
                ORDER BY e.completed_at DESC
                LIMIT 1
            `).get(userAccountId, accountId, period);

            if (recentExecution) {
                console.log('[AnalysisService] Fast Cache HIT - recent execution found (id:', recentExecution.id, ')');
                const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(recentExecution.id);
                
                // Fetch minimal meta data for UI (just account name + totals from snapshot)
                let metaData = { account: { id: accountId, name: '' }, period, campaigns: [], totals: {} };
                if (recentExecution.meta_data_snapshot) {
                    try { metaData = JSON.parse(recentExecution.meta_data_snapshot); } catch {}
                } else {
                    // Fallback: fetch only account name (single cheap call)
                    const accessToken = metaCred.access_token;
                    const accounts = await fetchAdAccounts(accessToken);
                    const account = accounts.find(a => a.id === accountId);
                    metaData.account.name = account?.name || '';
                }

                return {
                    success: true,
                    cached: true,
                    execution_id: recentExecution.id,
                    report: {
                        ...recentExecution,
                        full_report_json: JSON.parse(recentExecution.full_report_json),
                        agent_results: agentResults.map(r => ({
                            agent_id: r.agent_id,
                            agent_name: r.agent_name,
                            output: JSON.parse(r.output_json),
                            tokens_used: r.tokens_used,
                            cost_usd: r.cost_usd,
                            latency_ms: r.latency_ms,
                            status: r.status
                        }))
                    },
                    metaData,
                    dataHash: recentExecution.data_hash
                };
            }
        }

        // ===== CACHE MISS: fetch full Meta data & compute hash =====
        const accessToken = metaCred.access_token;
        const campaigns = await fetchCampaigns(accessToken, accountId);
        
        const campaignsWithMetrics = await Promise.all(campaigns.map(async (campaign) => {
            const metrics = await fetchCampaignMetrics(accessToken, campaign.id, period);
            const ads = await fetchAds(accessToken, campaign.id);
            const adsWithInsights = await Promise.all(ads.map(async (ad) => {
                const insights = await fetchAdInsights(accessToken, ad.id, period).catch(() => null);
                return { ...ad, insights };
            }));
            return { ...campaign, metrics, ads: adsWithInsights };
        }));

        const accounts = await fetchAdAccounts(accessToken);
        const account = accounts.find(a => a.id === accountId);

        const totals = campaignsWithMetrics.reduce((acc, c) => {
            const m = c.metrics || {};
            acc.total_spend += parseFloat(m.spend || 0);
            acc.total_impressions += parseInt(m.impressions || 0);
            acc.total_clicks += parseInt(m.clicks || 0);
            acc.total_reach += parseInt(m.reach || 0);
            acc.total_conversions += parseInt(m.conversions || 0);
            return acc;
        }, { total_spend: 0, total_impressions: 0, total_clicks: 0, total_reach: 0, total_conversions: 0 });

        totals.ctr = totals.total_impressions > 0 ? (totals.total_clicks / totals.total_impressions * 100) : 0;
        totals.cpc = totals.total_clicks > 0 ? totals.total_spend / totals.total_clicks : 0;
        totals.cpm = totals.total_impressions > 0 ? (totals.total_spend / totals.total_impressions * 1000) : 0;
        totals.cpa = totals.total_conversions > 0 ? totals.total_spend / totals.total_conversions : 0;
        totals.roas = 0;

        const metaData = {
            account: { id: accountId, name: account?.name },
            period,
            campaigns: campaignsWithMetrics,
            totals,
            collected_at: new Date().toISOString()
        };

        const dataHash = this.computeDataHash(metaData);

        // Concurrency guard: if same dataHash is already being processed, wait for it
        if (!forceNew && analysisLocks.has(dataHash)) {
            console.log('[AnalysisService] Lock HIT - waiting for in-flight analysis:', dataHash);
            return await analysisLocks.get(dataHash);
        }

        // Secondary exact-match cache check (same data hash)
        if (!forceNew) {
            const existing = db.prepare(`
                SELECT e.*, r.html_content, r.executive_summary, r.full_report_json
                FROM ai_executions e
                JOIN ai_reports r ON r.execution_id = e.id
                WHERE e.user_account_id = ? 
                AND e.account_id = ?
                AND e.period = ?
                AND e.data_hash = ?
                AND e.status = 'completed'
                ORDER BY e.completed_at DESC
                LIMIT 1
            `).get(userAccountId, accountId, period, dataHash);

            if (existing) {
                console.log('[AnalysisService] Exact Cache HIT - same data hash');
                const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(existing.id);
                
                return {
                    success: true,
                    cached: true,
                    execution_id: existing.id,
                    report: {
                        ...existing,
                        full_report_json: JSON.parse(existing.full_report_json),
                        agent_results: agentResults.map(r => ({
                            agent_id: r.agent_id,
                            agent_name: r.agent_name,
                            output: JSON.parse(r.output_json),
                            tokens_used: r.tokens_used,
                            cost_usd: r.cost_usd,
                            latency_ms: r.latency_ms,
                            status: r.status
                        }))
                    },
                    metaData,
                    dataHash
                };
            }
        }

        console.log('[AnalysisService] Cache MISS - triggering new analysis');
        
        // Trigger new analysis via orchestrator with concurrency lock
        const analysisPromise = (async () => {
            const orchestrator = new AIOrchestrator(metaCredId, nvidiaCredId, period, accountId);
            const result = await orchestrator.execute(db);
            
            // Update with data hash and snapshot
            db.prepare(`
                UPDATE ai_executions SET data_hash = ?, meta_data_snapshot = ? WHERE id = ?
            `).run(dataHash, JSON.stringify(metaData), result.execution_id);
            
            // Update report with data hash
            db.prepare(`
                UPDATE ai_reports SET data_hash = ? WHERE execution_id = ?
            `).run(dataHash, result.execution_id);

            const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(result.execution_id);
            const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(result.execution_id);

            return {
                success: true,
                cached: false,
                execution_id: result.execution_id,
                report: {
                    ...report,
                    full_report_json: JSON.parse(report.full_report_json),
                    agent_results: agentResults.map(r => ({
                        agent_id: r.agent_id,
                        agent_name: r.agent_name,
                        output: JSON.parse(r.output_json),
                        tokens_used: r.tokens_used,
                        cost_usd: r.cost_usd,
                        latency_ms: r.latency_ms,
                        status: r.status
                    }))
                },
                metaData,
                dataHash
            };
        })();

        // Store lock and ensure cleanup
        analysisLocks.set(dataHash, analysisPromise);
        try {
            return await analysisPromise;
        } finally {
            analysisLocks.delete(dataHash);
        }
    }

    static async getAnalysisByExecutionId(executionId, db = getDb()) {
        const execution = db.prepare('SELECT * FROM ai_executions WHERE id = ?').get(executionId);
        if (!execution) return null;

        const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
        const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(executionId);

        return {
            execution,
            report: report ? {
                ...report,
                full_report_json: JSON.parse(report.full_report_json),
                agent_results: agentResults.map(r => ({
                    agent_id: r.agent_id,
                    agent_name: r.agent_name,
                    output: JSON.parse(r.output_json),
                    tokens_used: r.tokens_used,
                    cost_usd: r.cost_usd,
                    latency_ms: r.latency_ms,
                    status: r.status
                }))
            } : null
        };
    }

    static async getLatestAnalysisForContext(accountId, period, db = getDb()) {
        const metaCred = getActiveCredential(db);
        if (!metaCred) return null;

        return db.prepare(`
            SELECT e.*, r.html_content, r.executive_summary, r.full_report_json
            FROM ai_executions e
            JOIN ai_reports r ON r.execution_id = e.id
            WHERE e.account_id = ? AND e.period = ? AND e.status = 'completed'
            ORDER BY e.completed_at DESC
            LIMIT 1
        `).get(accountId, period);
    }
}
