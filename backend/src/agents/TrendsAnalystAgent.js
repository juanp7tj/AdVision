/**
 * Agente 03: Trends Analyst - Temporal patterns and seasonality
 * Extraído fielmente de server.js original (linhas 1452-1514)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class TrendsAnalystAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '03_trends';
        this.agentName = 'Trends Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 03 - TRENDS ANALYST do ADVision AI.
Sua responsabilidade única: identificar padrões temporais, sazonalidade e tendências de performance.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Analise evolução diária/semanal de spend, CPA, ROAS, CTR
- Detecte: fadiga de criativo, sazonalidade, dias da semana melhores/piores
- Projetor tendência para próximos 7-14 dias
- Identifique pontos de inflexão`;
    }

    buildPrompt(data) {
        return `Analise tendências temporais e padrões de performance:

DADOS DE ENTRADA (métricas diárias/semanais):
${JSON.stringify(data, null, 2)}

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
}`;
    }
}