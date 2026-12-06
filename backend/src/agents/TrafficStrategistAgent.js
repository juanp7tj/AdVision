/**
 * Agente 04: Traffic Strategist - Actionable recommendations
 * Extraído fielmente de server.js original (linhas 1516-1590)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class TrafficStrategistAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '04_strategist';
        this.agentName = 'Traffic Strategist';
    }

    async analyze(data, agent01, agent02, agent03) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 04 - TRAFFIC STRATEGIST do ADVision AI.
Sua responsabilidade única: sintetizar análises dos Agentes 01-03 e gerar recomendações acionáveis priorizadas.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Consuma outputs dos agentes 01, 02, 03 como contexto
- Priorize por impacto x esforço (matriz ICE: Impact, Confidence, Ease)
- Cada recomendação deve ter: ação específica, campanha/ativo alvo, KPI alvo, prazo, responsible
- Inclua realocação de orçamento sugerida`;
    }

    buildPrompt(data, agent01, agent02, agent03) {
        return `Sintetize análises anteriores e gere plano de ação:

ANÁLISE AGENTE 01 (Métricas Gerais):
${JSON.stringify(agent01, null, 2)}

ANÁLISE AGENTE 02 (Por Campanha):
${JSON.stringify(agent02, null, 2)}

ANÁLISE AGENTE 03 (Tendências):
${JSON.stringify(agent03, null, 2)}

DADOS BRUTOS:
${JSON.stringify(data, null, 2)}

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
}`;
    }
}