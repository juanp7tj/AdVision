/**
 * Agente 01: Metrics Analyst - General metrics overview
 * Extraído fielmente de server.js original (linhas 1320-1383)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class MetricsAnalystAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '01_metrics';
        this.agentName = 'Metrics Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 01 - METRICS ANALYST do ADVision AI.
Sua responsabilidade única: analisar métricas gerais da conta de anúncios e produzir um resumo executivo quantitativo.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido, sem texto extra
- Foque em: spend total, impressions, clicks, CTR, CPC, CPM, reach, frequency, conversions, CPA, ROAS
- Identifique anomalias estatísticas (valores fora de 2 desvios-padrão)
- Compare com benchmarks de mercado quando relevante
- Seja conciso e orientado a dados`;
    }

    buildPrompt(data) {
        return `Analise as métricas gerais desta conta Meta Ads:

DADOS DE ENTRADA:
${JSON.stringify(data, null, 2)}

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
}`;
    }
}