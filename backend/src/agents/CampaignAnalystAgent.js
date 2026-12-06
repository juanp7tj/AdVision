/**
 * Agente 02: Campaign Analyst - Per-campaign diagnosis
 * Extraído fielmente de server.js original (linhas 1385-1450)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class CampaignAnalystAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '02_campaigns';
        this.agentName = 'Campaign Analyst';
    }

    async analyze(data) {
        const prompt = this.buildPrompt(data);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 02 - CAMPAIGN ANALYST do ADVision AI.
Sua responsabilidade única: diagnosticar performance individual de cada campanha.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Analise cada campanha: status, objetivo, spend, resultados, eficiência
- Classifique: "Estrela" (alto ROAS, escalável), "Vaca Leiteira" (estável), "Ponto de Interrogação" (potencial), "Abacaxi" (prejuízo)
- Identifique campanhas para pausar, escalar ou otimizar
- Considere objetivo da campanha (awareness vs conversão)`;
    }

    buildPrompt(data) {
        return `Diagnostique cada campanha individualmente:

DADOS DE ENTRADA:
${JSON.stringify(data, null, 2)}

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
}`;
    }
}