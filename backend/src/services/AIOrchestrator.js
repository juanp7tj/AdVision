/**
 * AIOrchestrator - Controls the multi-agent flow
 * Extraído fielmente de server.js original (linhas 1739-1996)
 */

import { MetricsAnalystAgent } from '../agents/MetricsAnalystAgent.js';
import { CampaignAnalystAgent } from '../agents/CampaignAnalystAgent.js';
import { TrendsAnalystAgent } from '../agents/TrendsAnalystAgent.js';
import { TrafficStrategistAgent } from '../agents/TrafficStrategistAgent.js';
import { AuditorAgent } from '../agents/AuditorAgent.js';
import { ReportWriterAgent } from '../agents/ReportWriterAgent.js';
import { getCredentialById, getNvidiaCredentialById } from '../database/connection.js';
import { fetchCampaigns, fetchCampaignMetrics, fetchAds, fetchAdInsights, fetchAdAccounts } from '../utils/metaApi.js';

export class AIOrchestrator {
    constructor(metaCredId, nvidiaCredId, period, accountId) {
        this.metaCredId = metaCredId;
        this.nvidiaCredId = nvidiaCredId;
        this.period = period;
        this.accountId = accountId;
        
        const nvidiaCred = getNvidiaCredentialById(nvidiaCredId);
        this.apiKey = nvidiaCred?.api_key;
        this.apiId = nvidiaCred?.api_id || null;
        this.model = nvidiaCred?.model || 'nvidia/nemotron-3-ultra-550b-a55b';
        
        this.executionId = null;
        this.startTime = Date.now();
        this.totalTokens = 0;
        this.totalCost = 0;
        
        // Initialize agents
        this.agent01 = new MetricsAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent02 = new CampaignAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent03 = new TrendsAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent04 = new TrafficStrategistAgent(this.apiKey, this.model, this.apiId);
        this.agent05 = new AuditorAgent(this.apiKey, this.model, this.apiId);
        this.agent06 = new ReportWriterAgent(this.apiKey, this.model, this.apiId);
    }

    async execute(db) {
        // Create execution record
        this.executionId = this.createExecutionRecord(db);
        
        try {
            // Update status to running
            this.updateExecutionStatus(db, 'running');
            
            // Phase 1: Collect all Meta data
            const rawData = await this.collectMetaData(db);
            
            // Phase 2: Run Agents 01-03 in parallel
            const [result01, result02, result03] = await Promise.all([
                this.runAgent(db, '01_metrics', 'Metrics Analyst', this.agent01, rawData),
                this.runAgent(db, '02_campaigns', 'Campaign Analyst', this.agent02, rawData),
                this.runAgent(db, '03_trends', 'Trends Analyst', this.agent03, rawData)
            ]);
            
            // Phase 3: Run Agent 04 (depends on 01-03)
            const result04 = await this.runAgent(db, '04_strategist', 'Traffic Strategist', this.agent04, rawData, result01, result02, result03);
            
            // Phase 4: Run Agent 05 (validates all)
            const result05 = await this.runAgent(db, '05_auditor', 'Auditor/Validator', this.agent05, rawData, result01, result02, result03, result04);
            
            // Phase 5: Run Agent 06 (generates final report)
            const result06 = await this.runAgent(db, '06_writer', 'Report Writer', this.agent06, rawData, result01, result02, result03, result04, result05);
            
            // Save final report (handles invalid JSON from agent06)
            await this.saveFinalReport(db, result06);
            
            // Complete execution
            this.updateExecutionStatus(db, 'completed');
            
            // Safe JSON parse helper
            const safeParse = (jsonStr, fallback = {}) => {
                try { return JSON.parse(jsonStr); } catch { return fallback; }
            };
            
            return {
                success: true,
                execution_id: this.executionId,
                report: safeParse(result06.output_json, { 
                    title: 'ADVision AI — Relatório de Performance', 
                    executive_summary: 'Análise concluída com avisos.',
                    html_content: '<p>Relatório gerado.</p>'
                }),
                agents: {
                    '01_metrics': safeParse(result01.output_json, { error: 'Agent failed' }),
                    '02_campaigns': safeParse(result02.output_json, { error: 'Agent failed' }),
                    '03_trends': safeParse(result03.output_json, { error: 'Agent failed' }),
                    '04_strategist': safeParse(result04.output_json, { error: 'Agent failed' }),
                    '05_auditor': safeParse(result05.output_json, { error: 'Agent failed' }),
                    '06_writer': safeParse(result06.output_json, { error: 'Agent failed' })
                }
            };
            
        } catch (error) {
            console.error('Orchestrator error:', error);
            this.updateExecutionStatus(db, 'failed', error.message);
            throw error;
        }
    }

    createExecutionRecord(db) {
        const stmt = db.prepare(`
            INSERT INTO ai_executions (user_account_id, account_id, meta_credential_id, nvidia_credential_id, period, status)
            VALUES (?, ?, ?, ?, ?, 'pending')
        `);
        const result = stmt.run(this.metaCredId, this.accountId, this.metaCredId, this.nvidiaCredId, this.period);
        return result.lastInsertRowid;
    }

    updateExecutionStatus(db, status, errorMessage = null) {
        const stmt = db.prepare(`
            UPDATE ai_executions 
            SET status = ?, completed_at = CASE WHEN ? IN ('completed', 'failed') THEN datetime('now') ELSE completed_at END,
                error_message = ?, total_cost_usd = ?, total_tokens = ?
            WHERE id = ?
        `);
        stmt.run(status, status, errorMessage, this.totalCost, this.totalTokens, this.executionId);
    }

    async collectMetaData(db) {
        const metaCred = getCredentialById(this.metaCredId, db);
        const accessToken = metaCred.access_token;
        
        // Get campaigns
        const campaigns = await fetchCampaigns(accessToken, this.accountId);
        
        // Get metrics for each campaign
        const campaignsWithMetrics = await Promise.all(campaigns.map(async (campaign) => {
            const metrics = await fetchCampaignMetrics(accessToken, campaign.id, this.period);
            const ads = await fetchAds(accessToken, campaign.id);
            
            // Get ad insights
            const adsWithInsights = await Promise.all(ads.map(async (ad) => {
                const insights = await fetchAdInsights(accessToken, ad.id, this.period).catch(() => null);
                return { ...ad, insights };
            }));
            
            return { ...campaign, metrics, ads: adsWithInsights };
        }));
        
        // Get account info
        const accounts = await fetchAdAccounts(accessToken);
        const account = accounts.find(a => a.id === this.accountId);
        
        // Aggregate totals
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
        totals.roas = 0; // Would need revenue data
        
        return {
            account: { id: this.accountId, name: account?.name },
            period: this.period,
            campaigns: campaignsWithMetrics,
            totals,
            collected_at: new Date().toISOString()
        };
    }

    async runAgent(db, agentId, agentName, agentInstance, ...args) {
        const startTime = Date.now();
        let outputJson, tokensUsed = 0, costUsd = 0, latencyMs = 0, status = 'success', errorMessage = null;
        
        try {
            let result;
            if (agentId === '04_strategist') {
                result = await agentInstance.analyze(args[0], args[1], args[2], args[3]);
            } else if (agentId === '05_auditor') {
                result = await agentInstance.analyze(args[0], args[1], args[2], args[3], args[4]);
            } else if (agentId === '06_writer') {
                result = await agentInstance.analyze(args[0], args[1], args[2], args[3], args[4], args[5]);
            } else {
                result = await agentInstance.analyze(args[0]);
            }
            
            outputJson = result.content;
            tokensUsed = result.tokens_used;
            costUsd = result.cost_usd;
            latencyMs = result.latency_ms;
            
            // Validate JSON
            JSON.parse(outputJson);
            
        } catch (error) {
            status = 'failed';
            errorMessage = error.message;
            outputJson = JSON.stringify({ error: error.message, raw_response: outputJson });
        }
        
        latencyMs = Date.now() - startTime;
        this.totalTokens += tokensUsed;
        this.totalCost += costUsd;
        
        // Save agent result
        const stmt = db.prepare(`
            INSERT INTO agent_results (execution_id, agent_id, agent_name, output_json, tokens_used, cost_usd, latency_ms, status, error_message)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        stmt.run(this.executionId, agentId, agentName, outputJson, tokensUsed, costUsd, latencyMs, status, errorMessage);
        
        return { output_json: outputJson, tokens_used: tokensUsed, cost_usd: costUsd, latency_ms: latencyMs, status };
    }

    async saveFinalReport(db, result06) {
        let report;
        let isErrorReport = false;
        
        try {
            report = JSON.parse(result06.output_json);
            // Detect if agent06 returned an error object (e.g., {"error": "NVIDIA API error: 429"})
            if (report && typeof report === 'object' && report.error) {
                isErrorReport = true;
                console.warn('[saveFinalReport] Agent 06 returned error:', report.error);
            }
        } catch (e) {
            console.warn('[saveFinalReport] Agent 06 output invalid JSON, creating fallback report');
            report = {
                title: 'ADVision AI — Relatório de Performance',
                executive_summary: 'Análise gerada com avisos: o agente final não produziu JSON válido.',
                html_content: '<p>Relatório não pôde ser gerado completamente. Verifique os logs dos agentes individuais.</p>'
            };
            isErrorReport = true;
        }
        
        // If it's an error report, don't save as 'final' - let orchestrator handle failure
        if (isErrorReport) {
            // Store as draft/error for debugging, but don't mark completed
            const stmt = db.prepare(`
                INSERT INTO ai_reports (execution_id, user_account_id, title, executive_summary, full_report_json, html_content, period, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'error')
            `);
            stmt.run(
                this.executionId,
                this.accountId,
                report.title || 'ADVision AI — Relatório de Performance (Erro)',
                report.executive_summary || 'Erro na geração do relatório',
                result06.output_json,
                report.html_content || '<p>Erro ao gerar relatório</p>',
                this.period
            );
            throw new Error('Agent 06 produced error report: ' + (report.error || 'invalid JSON'));
        }
        
        const stmt = db.prepare(`
            INSERT INTO ai_reports (execution_id, user_account_id, title, executive_summary, full_report_json, html_content, period, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'final')
        `);
        stmt.run(
            this.executionId,
            this.accountId,
            report.title || 'ADVision AI — Relatório de Performance',
            report.executive_summary || 'Resumo executivo não disponível',
            result06.output_json,
            report.html_content || '<p>Conteúdo HTML não disponível</p>',
            this.period
        );
    }
}