/**
 * Chat routes - Context-aware AI conversations
 * Extraído fielmente de server.js original (linhas 2513-2745)
 * Relative paths - mounted at /api/ai/chat
 */

import express from 'express';
import { getActiveCredential, getActiveNvidiaCredential } from '../database/connection.js';
import { fetchAdAccounts } from '../utils/metaApi.js';
import { callNvidiaAPI } from '../utils/nvidiaApi.js';
import { ADVisionAnalysisService } from '../services/ADVisionAnalysisService.js';

const router = express.Router();

// POST /api/ai/chat/sessions - Create new chat session linked to analysis
router.post('/sessions', async (req, res) => {
    const { account_id, period, analysis_execution_id } = req.body;
    
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }
    
    const metaCred = getActiveCredential(req.app.get('db'));
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }
    
    const analysisPeriod = period || 'maximum';
    let linkedExecutionId = analysis_execution_id;
    
    // If no execution_id provided, try to find existing analysis for context
    if (!linkedExecutionId) {
        const existing = await ADVisionAnalysisService.getLatestAnalysisForContext(account_id, analysisPeriod, req.app.get('db'));
        if (existing) linkedExecutionId = existing.id;
    }
    
    // Generate session title - try to get account name, fallback to account_id
    let accountName = account_id;
    try {
        const accounts = await fetchAdAccounts(metaCred.access_token);
        const account = accounts.find(a => a.id === account_id);
        if (account?.name) accountName = account.name;
    } catch (e) {
        console.warn('Could not fetch account name for chat title:', e.message);
    }
    const title = `Chat IA — ${accountName} (${analysisPeriod})`;
    
    const stmt = req.app.get('db').prepare(`
        INSERT INTO chat_sessions (user_account_id, account_id, period, analysis_execution_id, title)
        VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(metaCred.id, account_id, analysisPeriod, linkedExecutionId, title);
    
    // If we have a linked analysis, add system message with context
    if (linkedExecutionId) {
        const analysisData = await ADVisionAnalysisService.getAnalysisByExecutionId(linkedExecutionId, req.app.get('db'));
        if (analysisData?.report) {
            const report = analysisData.report.full_report_json;
            const contextMsg = `[CONTEXTO DA ANÁLISE]
Conta: ${report.account_name}
Período: ${report.period}
Resumo: ${report.executive_summary}
Principais KPIs: ${JSON.stringify(report.kpis_highlight)}

Análise disponível para referência. Responda perguntas do usuário baseando-se neste contexto.`;
            
            req.app.get('db').prepare(`
                INSERT INTO chat_messages (session_id, role, content, analysis_context_id)
                VALUES (?, 'system', ?, ?)
            `).run(result.lastInsertRowid, contextMsg, linkedExecutionId);
        }
    }
    
    res.json({
        success: true,
        session: {
            id: result.lastInsertRowid,
            title,
            account_id,
            period: analysisPeriod,
            analysis_execution_id: linkedExecutionId,
            created_at: new Date().toISOString()
        }
    });
});

// GET /api/ai/chat/sessions - List chat sessions for account
router.get('/sessions', (req, res) => {
    const { account_id } = req.query;
    const metaCred = getActiveCredential(req.app.get('db'));
    
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }
    
    let query = 'SELECT * FROM chat_sessions WHERE user_account_id = ?';
    const params = [metaCred.id];
    
    if (account_id) {
        query += ' AND account_id = ?';
        params.push(account_id);
    }
    
    query += ' ORDER BY updated_at DESC LIMIT 50';
    
    const sessions = req.app.get('db').prepare(query).all(...params);
    
    // Add last message preview
    const sessionsWithPreview = sessions.map(s => {
        const lastMsg = req.app.get('db').prepare(`
            SELECT content, created_at FROM chat_messages 
            WHERE session_id = ? AND role != 'system'
            ORDER BY created_at DESC LIMIT 1
        `).get(s.id);
        
        return {
            ...s,
            last_message_preview: lastMsg ? (lastMsg.content.length > 80 ? lastMsg.content.substring(0, 80) + '...' : lastMsg.content) : 'Nova conversa',
            last_message_time: lastMsg?.created_at
        };
    });
    
    res.json({ success: true, sessions: sessionsWithPreview });
});

// GET /api/ai/chat/sessions/:id/messages - Get messages for session
router.get('/sessions/:id/messages', (req, res) => {
    const sessionId = req.params.id;
    
    const messages = req.app.get('db').prepare(`
        SELECT id, role, content, created_at, tokens_used, cost_usd
        FROM chat_messages 
        WHERE session_id = ? AND role != 'system'
        ORDER BY created_at ASC
    `).all(sessionId);
    
    res.json({ success: true, messages });
});

// DELETE /api/ai/chat/sessions/:id - Delete chat session
router.delete('/sessions/:id', (req, res) => {
    const sessionId = req.params.id;
    
    const result = req.app.get('db').prepare('DELETE FROM chat_sessions WHERE id = ?').run(sessionId);
    
    if (result.changes === 0) {
        return res.status(404).json({ success: false, error: 'Sessão não encontrada' });
    }
    
    res.json({ success: true, message: 'Conversa excluída' });
});

// POST /api/ai/chat/sessions/:id/messages - Send message and get AI response
router.post('/sessions/:id/messages', async (req, res) => {
    const sessionId = req.params.id;
    const { message } = req.body;
    
    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, error: 'Mensagem vazia' });
    }
    
    const session = req.app.get('db').prepare('SELECT * FROM chat_sessions WHERE id = ?').get(sessionId);
    if (!session) {
        return res.status(404).json({ success: false, error: 'Sessão não encontrada' });
    }
    
    const metaCred = getActiveCredential(req.app.get('db'));
    const nvidiaCred = getActiveNvidiaCredential(req.app.get('db'));
    
    if (!nvidiaCred) {
        return res.status(401).json({ success: false, error: 'NVIDIA não configurada', code: 'NO_NVIDIA' });
    }
    
    // Save user message
    req.app.get('db').prepare(`
        INSERT INTO chat_messages (session_id, role, content, analysis_context_id)
        VALUES (?, 'user', ?, ?)
    `).run(sessionId, message, session.analysis_execution_id);
    
    // Update session timestamp
    req.app.get('db').prepare("UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);
    
    // Build context for AI
    let context = '';
    let systemPrompt = `Você é o assistente ADVision AI, especialista em tráfego pago e Meta Ads.
Você tem acesso a uma análise completa da conta de anúncios do usuário.
Responda em português brasileiro, seja direto, consultivo e orientado a dados.
Use os dados da análise como base para suas respostas.`;
    
    if (session.analysis_execution_id) {
        const analysisData = await ADVisionAnalysisService.getAnalysisByExecutionId(session.analysis_execution_id, req.app.get('db'));
        if (analysisData?.report) {
            const report = analysisData.report.full_report_json;
            // Handle both full report structure (with sections/kpis_highlight) and minimal structure
            const executiveSummary = report.executive_summary || 'Não disponível';
            const kpis = report.kpis_highlight || {};
            const sections = report.sections || [];
            
            context = `

[ANÁLISE DE REFERÊNCIA - ${report.account_name || 'Conta'} - ${report.period || session.period}]
Resumo Executivo: ${executiveSummary}
KPIs Principais: ${JSON.stringify(kpis)}

Seções da Análise:
${sections.length > 0 
    ? sections.map(s => `${s.title}: ${s.content?.substring(0, 500)}...`).join('\n')
    : report.html_content ? 'Relatório HTML completo disponível (seções não estruturadas)' : 'N/A'}`;
        }
    }
    
    // Get recent conversation history
    const history = req.app.get('db').prepare(`
        SELECT role, content FROM chat_messages 
        WHERE session_id = ? AND role != 'system'
        ORDER BY created_at DESC LIMIT 10
    `).all(sessionId).reverse();
    
    const messages = [
        { role: 'system', content: systemPrompt + context },
        ...history,
        { role: 'user', content: message }
    ];
    
    try {
        const startTime = Date.now();
        console.log('[Chat] Calling NVIDIA API with model:', nvidiaCred.model);
        const response = await callNvidiaAPI(nvidiaCred.api_key, nvidiaCred.model, messages, { apiId: nvidiaCred.api_id || null, skipJsonRepair: true });
        const latencyMs = Date.now() - startTime;
        console.log('[Chat] NVIDIA response received:', response.content?.substring(0, 100));
        
        const assistantContent = response.content;
        
        // Save assistant message
        req.app.get('db').prepare(`
            INSERT INTO chat_messages (session_id, role, content, analysis_context_id, tokens_used, cost_usd, latency_ms)
            VALUES (?, 'assistant', ?, ?, ?, ?, ?)
        `).run(sessionId, assistantContent, session.analysis_execution_id, 
            response.tokens_used, response.cost_usd, latencyMs);
        
        res.json({ success: true, response: assistantContent });
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({ success: false, error: 'Erro ao processar mensagem', details: error.message });
    }
});

export default router;