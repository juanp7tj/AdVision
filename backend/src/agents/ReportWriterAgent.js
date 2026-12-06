/**
 * Agente 06: Report Writer - Professional report generation
 * Extraído fielmente de server.js original (linhas 1666-1736)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class ReportWriterAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '06_writer';
        this.agentName = 'Report Writer';
    }

    async analyze(data, agent01, agent02, agent03, agent04, agent05) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03, agent04, agent05);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 06 - REPORT WRITER do ADVision AI.
Sua responsabilidade única: compilar relatório profissional executivo em português brasileiro.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Tom: executivo, consultivo, data-driven, acionável
- Estrutura: Resumo Executivo → Contexto → Análise por Pilar → Recomendações → Plano de Ação → Apêndice
- Use formatação HTML para exibição rica
- Inclua visualizações sugeridas (gráficos/tabelas)`;
    }

    buildPrompt(data, agent01, agent02, agent03, agent04, agent05) {
        return `Gere relatório final profissional:

TODAS ANÁLISES:
- Métricas (01): ${JSON.stringify(agent01).substring(0, 2000)}
- Campanhas (02): ${JSON.stringify(agent02).substring(0, 2000)}
- Tendências (03): ${JSON.stringify(agent03).substring(0, 2000)}
- Estratégia (04): ${JSON.stringify(agent04).substring(0, 2000)}
- Auditoria (05): ${JSON.stringify(agent05).substring(0, 2000)}

DADOS BRUTOS RESUMIDOS:
${JSON.stringify(data).substring(0, 3000)}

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
}`;
    }
}