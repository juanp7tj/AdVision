const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');

// Add AI Orchestrator and Agents before Webhook verification
const oldSection = `    }
});

// Webhook verification`;

const newSection = `    }
});

// ============================================
// AI Orchestrator & 6 Specialized Agents
// ============================================

// Agent 01: Metrics Analyst - General metrics overview
class MetricsAnalystAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '01_metrics';
        this.agentName = 'Metrics Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 01 - METRICS ANALYST do ADVision AI.
Sua responsabilidade única: analisar métricas gerais da conta de anúncios e produzir um resumo executivo quantitativo.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido, sem texto extra
- Foque em: spend total, impressions, clicks, CTR, CPC, CPM, reach, frequency, conversions, CPA, ROAS
- Identifique anomalias estatísticas (valores fora de 2 desvios-padrão)
- Compare com benchmarks de mercado quando relevante
- Seja conciso e orientado a dados\`;
    }

    buildPrompt(data) {
        return \`Analise as métricas gerais desta conta Meta Ads:

DADOS DE ENTRADA:
\${JSON.stringify(data, null, 2)}

RETORNE JSON ESTRUTURADO:
{
  "summary": "string - resumo executivo 2-3 frases",
  "kpis": {
    "total_spend": number,
    "total_impressions": number,
    "total_clicks": number,
    "ctr": number,
    "cpc": number,
    "cpm": number,
    "total_reach": number,
    "frequency": number,
    "total_conversions": number,
    "cpa": number,
    "roas": number
  },
  "anomalies": [
    {"metric": "string", "value": number, "expected_range": "string", "severity": "high|medium|low"}
  ],
  "benchmarks_comparison": {
    "ctr_vs_benchmark": "above|below|at",
    "cpc_vs_benchmark": "above|below|at",
    "cpa_vs_benchmark": "above|below|at"
  },
  "key_insights": ["string", "string", "string"]
}\`;
    }
}

// Agent 02: Campaign Analyst - Per-campaign diagnosis
class CampaignAnalystAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '02_campaigns';
        this.agentName = 'Campaign Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 02 - CAMPAIGN ANALYST do ADVision AI.
Sua responsabilidade única: diagnosticar performance individual de cada campanha.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Analise cada campanha: status, objetivo, spend, resultados, eficiência
- Classifique: "Estrela" (alto ROAS, escalável), "Vaca Leiteira" (estável), "Ponto de Interrogação" (potencial), "Abacaxi" (prejuízo)
- Identifique campanhas para pausar, escalar ou otimizar
- Considere objetivo da campanha (awareness vs conversão)\`;
    }

    buildPrompt(data) {
        return \`Diagnostique cada campanha individualmente:

DADOS DE ENTRADA:
\${JSON.stringify(data, null, 2)}

RETORNE JSON ESTRUTURADO:
{
  "campaigns": [
    {
      "campaign_id": "string",
      "campaign_name": "string",
      "objective": "string",
      "status": "string",
      "classification": "Estrela|Vaca Leiteira|Ponto de Interrogação|Abacaxi",
      "spend": number,
      "conversions": number,
      "cpa": number,
      "roas": number,
      "ctr": number,
      "diagnosis": "string - diagnóstico específico",
      "recommendation": "escalar|manter|otimizar|pausar|testar_criativos|ajustar_publico|ajustar_orcamento",
      "priority": "high|medium|low",
      "budget_reallocation_suggestion": number
    }
  ],
  "summary": {
    "total_campaigns": number,
    "by_classification": {"Estrela": number, "Vaca Leiteira": number, "Ponto de Interrogação": number, "Abacaxi": number},
    "total_wasted_spend": number,
    "top_performer_id": "string",
    "worst_performer_id": "string"
  }
}\`;
    }
}

// Agent 03: Trends Analyst - Temporal patterns and seasonality
class TrendsAnalystAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '03_trends';
        this.agentName = 'Trends Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 03 - TRENDS ANALYST do ADVision AI.
Sua responsabilidade única: identificar padrões temporais, sazonalidade e tendências de performance.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Analise evolução diária/semanal de spend, CPA, ROAS, CTR
- Detecte: fadiga de criativo, sazonalidade, dias da semana melhores/piores
- Projetor tendência para próximos 7-14 dias
- Identifique pontos de inflexão\`;
    }

    buildPrompt(data) {
        return \`Analise tendências temporais e padrões de performance:

DADOS DE ENTRADA (métricas diárias/semanais):
\${JSON.stringify(data, null, 2)}

RETORNE JSON ESTRUTURADO:
{
  "trend_direction": "improving|declining|stable|volatile",
  "weekly_pattern": {
    "best_days": ["string"],
    "worst_days": ["string"],
    "day_analysis": {"Monday": {"cpa": number, "roas": number}, ...}
  },
  "creative_fatigue": {
    "detected": boolean,
    "affected_campaigns": ["string"],
    "confidence": number
  },
  "seasonality_insights": ["string"],
  "projection_7d": {
    "estimated_spend": number,
    "estimated_conversions": number,
    "estimated_cpa": number,
    "confidence_interval": "string"
  },
  "inflection_points": [
    {"date": "string", "metric": "string", "change": "string", "cause_hypothesis": "string"}
  ],
  "key_insights": ["string"]
}\`;
    }
}

// Agent 04: Traffic Strategist - Actionable recommendations
class TrafficStrategistAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '04_strategist';
        this.agentName = 'Traffic Strategist';
    }

    async analyze(data, agent01, agent02, agent03) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 04 - TRAFFIC STRATEGIST do ADVision AI.
Sua responsabilidade única: sintetizar análises dos Agentes 01-03 e gerar recomendações acionáveis priorizadas.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Consuma outputs dos agentes 01, 02, 03 como contexto
- Priorize por impacto x esforço (matriz ICE: Impact, Confidence, Ease)
- Cada recomendação deve ter: ação específica, campanha/ativo alvo, KPI alvo, prazo, responsible
- Inclua realocação de orçamento sugerida\`;
    }

    buildPrompt(data, agent01, agent02, agent03) {
        return \`Sintetize análises anteriores e gere plano de ação:

ANÁLISE AGENTE 01 (Métricas Gerais):
\${JSON.stringify(agent01, null, 2)}

ANÁLISE AGENTE 02 (Por Campanha):
\${JSON.stringify(agent02, null, 2)}

ANÁLISE AGENTE 03 (Tendências):
\${JSON.stringify(agent03, null, 2)}

DADOS BRUTOS:
\${JSON.stringify(data, null, 2)}

RETORNE JSON ESTRUTURADO:
{
  "recommendations": [
    {
      "id": "rec_001",
      "title": "string",
      "description": "string",
      "category": "budget|creative|audience|bidding|structure|tracking",
      "target_campaigns": ["string"],
      "target_ads": ["string"],
      "ice_score": {"impact": 1-10, "confidence": 1-10, "ease": 1-10, "total": number},
      "priority": "critical|high|medium|low",
      "specific_action": "string - passo a passo executável",
      "expected_impact": {"metric": "string", "current": number, "projected": number, "change_pct": number},
      "timeline_days": number,
      "responsible": "gestor_trafego|designer|analista|cliente",
      "dependencies": ["rec_id"],
      "budget_reallocation": {"from_campaign": "string", "to_campaign": "string", "amount": number}
    }
  ],
  "quick_wins": ["rec_id"],
  "strategic_moves": ["rec_id"],
  "budget_summary": {
    "current_total": number,
    "suggested_reallocation": number,
    "expected_roas_lift": number
  }
}\`;
    }
}

// Agent 05: Auditor/Validator - Quality assurance
class AuditorAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '05_auditor';
        this.agentName = 'Auditor/Validator';
    }

    async analyze(data, agent01, agent02, agent03, agent04) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03, agent04);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 05 - AUDITOR/VALIDATOR do ADVision AI.
Sua responsabilidade única: validar consistência, coerência e qualidade de todas as análises anteriores.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Verifique: contradições entre agentes, dados faltantes, alucinações, viés de confirmação
- Valide se recomendações são suportadas pelos dados
- Score de confiança global (0-100)
- Liste issues bloqueantes vs avisos\`;
    }

    buildPrompt(data, agent01, agent02, agent03, agent04) {
        return \`Valide todas as análises anteriores:

DADOS BRUTOS:
\${JSON.stringify(data, null, 2)}

AGENTE 01 - MÉTRICAS:
\${JSON.stringify(agent01, null, 2)}

AGENTE 02 - CAMPANHAS:
\${JSON.stringify(agent02, null, 2)}

AGENTE 03 - TENDÊNCIAS:
\${JSON.stringify(agent03, null, 2)}

AGENTE 04 - ESTRATÉGIA:
\${JSON.stringify(agent04, null, 2)}

RETORNE JSON ESTRUTURADO:
{
  "validation_score": 0-100,
  "status": "approved|approved_with_warnings|rejected",
  "consistency_checks": [
    {"check": "string", "passed": boolean, "details": "string"}
  ],
  "contradictions": [
    {"agents": ["01", "02"], "issue": "string", "severity": "critical|warning"}
  ],
  "data_quality": {
    "completeness": 0-100,
    "freshness": 0-100,
    "reliability": 0-100,
    "missing_fields": ["string"]
  },
  "recommendation_validation": [
    {"rec_id": "string", "supported_by_data": boolean, "confidence": 0-100, "notes": "string"}
  ],
  "blocking_issues": ["string"],
  "warnings": ["string"],
  "final_verdict": "string"
}\`;
    }
}

// Agent 06: Report Writer - Professional report generation
class ReportWriterAgent {
    constructor(apiKey, model) {
        this.apiKey = apiKey;
        this.model = model;
        this.agentId = '06_writer';
        this.agentName = 'Report Writer';
    }

    async analyze(data, agent01, agent02, agent03, agent04, agent05) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03, agent04, agent05);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ]);
    }

    getSystemPrompt() {
        return \`Você é o AGENTE 06 - REPORT WRITER do ADVision AI.
Sua responsabilidade única: compilar relatório profissional executivo em português brasileiro.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Tom: executivo, consultivo, data-driven, acionável
- Estrutura: Resumo Executivo → Contexto → Análise por Pilar → Recomendações → Plano de Ação → Apêndice
- Use formatação HTML para exibição rica
- Inclua visualizações sugeridas (gráficos/tabelas)\`;
    }

    buildPrompt(data, agent01, agent02, agent03, agent04, agent05) {
        return \`Gere relatório final profissional:

TODAS ANÁLISES:
- Métricas (01): \${JSON.stringify(agent01).substring(0, 2000)}
- Campanhas (02): \${JSON.stringify(agent02).substring(0, 2000)}
- Tendências (03): \${JSON.stringify(agent03).substring(0, 2000)}
- Estratégia (04): \${JSON.stringify(agent04).substring(0, 2000)}
- Auditoria (05): \${JSON.stringify(agent05).substring(0, 2000)}

DADOS BRUTOS RESUMIDOS:
\${JSON.stringify(data).substring(0, 3000)}

RETORNE JSON ESTRUTURADO:
{
  "title": "ADVISION AI — Inteligência de Performance",
  "subtitle": "string",
  "period": "string",
  "account_name": "string",
  "generated_at": "ISO date",
  "executive_summary": "string - 3-4 parágrafos executivos",
  "html_content": "string - HTML completo do relatório com sections, tables, charts placeholders",
  "sections": [
    {"id": "context", "title": "Contexto da Análise", "icon": "📋", "content": "string", "order": 1},
    {"id": "metrics", "title": "Visão Geral de Métricas", "icon": "📊", "content": "string", "metrics": {}, "order": 2},
    {"id": "campaigns", "title": "Diagnóstico por Campanha", "icon": "🎯", "content": "string", "order": 3},
    {"id": "trends", "title": "Tendências e Padrões", "icon": "📈", "content": "string", "order": 4},
    {"id": "recommendations", "title": "Recomendações Priorizadas", "icon": "⚡", "content": "string", "order": 5},
    {"id": "action_plan", "title": "Plano de Ação 30 Dias", "icon": "🗓️", "content": "string", "order": 6},
    {"id": "audit", "title": "Validação e Qualidade", "icon": "✅", "content": "string", "order": 7}
  ],
  "kpis_highlight": {
    "total_spend": number,
    "total_conversions": number,
    "avg_cpa": number,
    "avg_roas": number,
    "projected_roas_lift": number
  }
}\`;
    }
}

// Orchestrator - Controls the multi-agent flow
class AIOrchestrator {
    constructor(metaCredId, nvidiaCredId, period, accountId) {
        this.metaCredId = metaCredId;
        this.nvidiaCredId = nvidiaCredId;
        this.period = period;
        this.accountId = accountId;
        
        const nvidiaCred = getNvidiaCredentialById(nvidiaCredId);
        this.apiKey = nvidiaCred?.api_key;
        this.model = nvidiaCred?.model || 'meta/llama-3.1-70b-instruct';
        
        this.executionId = null;
        this.startTime = Date.now();
        this.totalTokens = 0;
        this.totalCost = 0;
        
        // Initialize agents
        this.agent01 = new MetricsAnalystAgent(this.apiKey, this.model);
        this.agent02 = new CampaignAnalystAgent(this.apiKey, this.model);
        this.agent03 = new TrendsAnalystAgent(this.apiKey, this.model);
        this.agent04 = new TrafficStrategistAgent(this.apiKey, this.model);
        this.agent05 = new AuditorAgent(this.apiKey, this.model);
        this.agent06 = new ReportWriterAgent(this.apiKey, this.model);
    }

    async execute() {
        // Create execution record
        this.executionId = this.createExecutionRecord();
        
        try {
            // Update status to running
            this.updateExecutionStatus('running');
            
            // Phase 1: Collect all Meta data
            const rawData = await this.collectMetaData();
            
            // Phase 2: Run Agents 01-03 in parallel
            const [result01, result02, result03] = await Promise.all([
                this.runAgent('01_metrics', 'Metrics Analyst', this.agent01, rawData),
                this.runAgent('02_campaigns', 'Campaign Analyst', this.agent02, rawData),
                this.runAgent('03_trends', 'Trends Analyst', this.agent03, rawData)
            ]);
            
            // Phase 3: Run Agent 04 (depends on 01-03)
            const result04 = await this.runAgent('04_strategist', 'Traffic Strategist', this.agent04, rawData, result01, result02, result03);
            
            // Phase 4: Run Agent 05 (validates all)
            const result05 = await this.runAgent('05_auditor', 'Auditor/Validator', this.agent05, rawData, result01, result02, result03, result04);
            
            // Phase 5: Run Agent 06 (generates final report)
            const result06 = await this.runAgent('06_writer', 'Report Writer', this.agent06, rawData, result01, result02, result03, result04, result05);
            
            // Save final report
            await this.saveFinalReport(result06);
            
            // Complete execution
            this.updateExecutionStatus('completed');
            
            return {
                success: true,
                execution_id: this.executionId,
                report: JSON.parse(result06.output_json),
                agents: {
                    '01_metrics': JSON.parse(result01.output_json),
                    '02_campaigns': JSON.parse(result02.output_json),
                    '03_trends': JSON.parse(result03.output_json),
                    '04_strategist': JSON.parse(result04.output_json),
                    '05_auditor': JSON.parse(result05.output_json),
                    '06_writer': JSON.parse(result06.output_json)
                }
            };
            
        } catch (error) {
            console.error('Orchestrator error:', error);
            this.updateExecutionStatus('failed', error.message);
            throw error;
        }
    }

    createExecutionRecord() {
        const stmt = db.prepare(\`
            INSERT INTO ai_executions (user_account_id, meta_credential_id, nvidia_credential_id, period, status)
            VALUES (?, ?, ?, ?, 'pending')
        \`);
        const result = stmt.run(this.accountId, this.metaCredId, this.nvidiaCredId, this.period);
        return result.lastInsertRowid;
    }

    updateExecutionStatus(status, errorMessage = null) {
        const stmt = db.prepare(\`
            UPDATE ai_executions 
            SET status = ?, completed_at = CASE WHEN ? IN ('completed', 'failed') THEN datetime('now') ELSE completed_at END,
                error_message = ?, total_cost_usd = ?, total_tokens = ?
            WHERE id = ?
        \`);
        stmt.run(status, status, errorMessage, this.totalCost, this.totalTokens, this.executionId);
    }

    async collectMetaData() {
        const metaCred = getCredentialById(this.metaCredId);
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

    async runAgent(agentId, agentName, agentInstance, ...args) {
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
        const stmt = db.prepare(\`
            INSERT INTO agent_results (execution_id, agent_id, agent_name, output_json, tokens_used, cost_usd, latency_ms, status, error_message)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        \`);
        stmt.run(this.executionId, agentId, agentName, outputJson, tokensUsed, costUsd, latencyMs, status, errorMessage);
        
        return { output_json: outputJson, tokens_used: tokensUsed, cost_usd: costUsd, latency_ms: latencyMs, status };
    }

    async saveFinalReport(result06) {
        const report = JSON.parse(result06.output_json);
        
        const stmt = db.prepare(\`
            INSERT INTO ai_reports (execution_id, user_account_id, title, executive_summary, full_report_json, html_content, period, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'final')
        \`);
        stmt.run(
            this.executionId,
            this.accountId,
            report.title,
            report.executive_summary,
            result06.output_json,
            report.html_content,
            this.period
        );
    }
}

// ============================================
// Endpoints - AI Analysis
// ============================================

// POST /api/ai/analyze - Trigger multi-agent analysis
app.post('/api/ai/analyze', async (req, res) => {
    const { period, account_id } = req.body;
    
    const metaCred = getActiveCredential();
    const nvidiaCred = getActiveNvidiaCredential();
    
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
        return res.status(400).json({
            success: false,
            error: 'account_id é obrigatório'
        });
    }
    
    const analysisPeriod = period || 'maximum';
    
    try {
        const orchestrator = new AIOrchestrator(metaCred.id, nvidiaCred.id, analysisPeriod, account_id);
        const result = await orchestrator.execute();
        
        res.json({
            success: true,
            execution_id: result.execution_id,
            report: result.report,
            message: 'Análise multi-agente concluída com sucesso'
        });
    } catch (error) {
        console.error('AI Analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Erro ao executar análise',
            details: error.message
        });
    }
});

// GET /api/ai/report/:executionId - Get AI report
app.get('/api/ai/report/:executionId', (req, res) => {
    const executionId = req.params.executionId;
    
    const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
    
    if (!report) {
        return res.status(404).json({ success: false, error: 'Relatório não encontrado' });
    }
    
    const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(executionId);
    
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
app.get('/api/ai/report/:executionId/download', (req, res) => {
    const executionId = req.params.executionId;
    
    const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
    
    if (!report) {
        return res.status(404).json({ success: false, error: 'Relatório não encontrado' });
    }
    
    const html = report.html_content || \`<html><body><h1>\${report.title}</h1><p>\${report.executive_summary}</p></body></html>\`;
    
    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', 'attachment; filename="advision-ai-report-' + executionId + '.html"');
    res.send(html);
});

// GET /api/ai/executions - List AI executions for account
app.get('/api/ai/executions', (req, res) => {
    const metaCred = getActiveCredential();
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }
    
    const executions = db.prepare('SELECT * FROM ai_executions WHERE meta_credential_id = ? ORDER BY started_at DESC LIMIT 20').all(metaCred.id);
    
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

// Webhook verification`;

content = content.replace(oldSection, newSection);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', content);
console.log('Part 4 done!');