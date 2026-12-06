/**
 * AI Reports route - GET /api/ai/report/:executionId + /download
 * Extraído fielmente de server.js original (linhas 2055-2099)
 * Relative paths - mounted at /api/ai/report
 */

import express from 'express';
import { getDb } from '../database/connection.js';
import { ADVisionAnalysisService } from '../services/ADVisionAnalysisService.js';

const router = express.Router();

// GET /api/ai/report/:executionId - Get report
router.get('/:executionId', (req, res) => {
    const executionId = req.params.executionId;
    
    const report = getDb().prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
    
    if (!report) {
        return res.status(404).json({ success: false, error: 'Relatório não encontrado' });
    }
    
    const agentResults = getDb().prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(executionId);
    
    res.json({
        success: true,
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
        }
    });
});

// GET /api/ai/report/:executionId/download - Download AI report as HTML
router.get('/:executionId/download', (req, res) => {
    const executionId = req.params.executionId;
    
    const report = getDb().prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
    
    if (!report) {
        return res.status(404).json({ success: false, error: 'Relatório não encontrado' });
    }
    
    const html = report.html_content || `<html><body><h1>${report.title}</h1><p>${report.executive_summary}</p></body></html>`;
    
    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', 'attachment; filename="advision-ai-report-' + executionId + '.html"');
    res.send(html);
});

export default router;
