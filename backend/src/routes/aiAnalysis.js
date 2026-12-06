/**
 * AI Analysis routes - Core multi-agent analysis endpoints
 * Extraído fielmente de server.js original (linhas 2003-2510)
 * Relative paths - mounted at /api/ai
 */

import express from 'express';
import { getActiveCredential, getActiveNvidiaCredential } from '../database/connection.js';
import { ADVisionAnalysisService } from '../services/ADVisionAnalysisService.js';

const router = express.Router();

// POST /api/ai/analyze - Trigger multi-agent analysis
router.post('/analyze', async (req, res) => {
    const { period, account_id } = req.body;
    
    const metaCred = getActiveCredential(req.app.get('db'));
    const nvidiaCred = getActiveNvidiaCredential(req.app.get('db'));
    
    if (!metaCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial Meta ativa',
            message: 'Configure e ative um Access Token Meta nas Configurações'
        });
    }
    
    if (!nvidiaCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial NVIDIA ativa',
            message: 'Configure a API Key NVIDIA nas Configurações'
        });
    }
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    const analysisPeriod = period || 'maximum';

    try {
        const result = await ADVisionAnalysisService.getOrCreateAnalysis(
            metaCred.id,
            account_id,
            analysisPeriod,
            metaCred.id,
            nvidiaCred.id
        );

        res.json({
            success: true,
            ...result,
            // For dashboard UI
            status: result.cached ? 'cached' : 'generated',
            message: result.cached ? 'Análise recuperada do cache' : 'Nova análise gerada'
        });
    } catch (error) {
        console.error('Analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Erro ao processar análise',
            details: error.message
        });
    }
});

// GET /api/ai/executions - List AI executions for account
router.get('/executions', (req, res) => {
    const metaCred = getActiveCredential(req.app.get('db'));
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }
    
    const executions = req.app.get('db').prepare('SELECT * FROM ai_executions WHERE meta_credential_id = ? ORDER BY started_at DESC LIMIT 20').all(metaCred.id);
    
    res.json({
        success: true,
        executions: executions.map(e => ({
            id: e.id,
            period: e.period,
            status: e.status,
            started_at: e.started_at,
            completed_at: e.completed_at,
            total_cost_usd: e.total_cost_usd,
            total_tokens: e.total_tokens,
            error_message: e.error_message
        }))
    });
});

// GET /api/ai/analysis - Get or generate analysis for account/period (used by Dashboard)
router.get('/analysis', async (req, res) => {
    const { account_id, period } = req.query;
    
    const metaCred = getActiveCredential(req.app.get('db'));
    const nvidiaCred = getActiveNvidiaCredential(req.app.get('db'));
    
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial Meta ativa' });
    }
    if (!nvidiaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial NVIDIA ativa', code: 'NO_NVIDIA' });
    }
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    const analysisPeriod = period || 'maximum';

    try {
        const result = await ADVisionAnalysisService.getOrCreateAnalysis(
            metaCred.id,
            account_id,
            analysisPeriod,
            metaCred.id,
            nvidiaCred.id
        );

        res.json({
            success: true,
            ...result,
            // For dashboard UI
            status: result.cached ? 'cached' : 'generated',
            message: result.cached ? 'Análise recuperada do cache' : 'Nova análise gerada'
        });
    } catch (error) {
        console.error('Analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Erro ao processar análise',
            details: error.message
        });
    }
});

// POST /api/ai/analysis/refresh - Force new analysis (manual refresh)
router.post('/analysis/refresh', async (req, res) => {
    const { account_id, period } = req.body;
    
    const metaCred = getActiveCredential(req.app.get('db'));
    const nvidiaCred = getActiveNvidiaCredential(req.app.get('db'));
    
    if (!metaCred || !nvidiaCred) {
        return res.status(401).json({ success: false, error: 'Credenciais não configuradas' });
    }
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    try {
        const result = await ADVisionAnalysisService.getOrCreateAnalysis(
            metaCred.id,
            account_id,
            period || 'maximum',
            metaCred.id,
            nvidiaCred.id,
            true // forceNew = true
        );

        res.json({ success: true, ...result, message: 'Análise atualizada com sucesso' });
    } catch (error) {
        console.error('Refresh analysis error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/ai/analysis/status - Check analysis status for account/period
router.get('/analysis/status', async (req, res) => {
    const { account_id, period } = req.query;
    const metaCred = getActiveCredential(req.app.get('db'));
    
    if (!metaCred || !account_id) {
        return res.json({ success: true, has_analysis: false, status: 'no_credentials' });
    }

    const analysis = await ADVisionAnalysisService.getLatestAnalysisForContext(account_id, period || 'maximum', req.app.get('db'));
    
    if (analysis) {
        res.json({
            success: true,
            has_analysis: true,
            status: 'completed',
            execution_id: analysis.id,
            completed_at: analysis.completed_at,
            period: analysis.period,
            executive_summary: analysis.executive_summary
        });
    } else {
        // Check if there's a running/pending execution
        const pending = req.app.get('db').prepare(`
            SELECT id, status, started_at FROM ai_executions 
            WHERE user_account_id = ? AND account_id = ? AND period = ? AND status IN ('pending', 'running')
            ORDER BY started_at DESC LIMIT 1
        `).get(metaCred.id, account_id, period || 'maximum');

        if (pending) {
            res.json({ success: true, has_analysis: false, status: 'processing', execution_id: pending.id, started_at: pending.started_at });
        } else {
            res.json({ success: true, has_analysis: false, status: 'none' });
        }
    }
});

export default router;
