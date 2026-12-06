/**
 * Agente 05: Auditor/Validator - Quality assurance
 * Extraído fielmente de server.js original (linhas 1592-1664)
 */

import { callNvidiaAPI } from '../utils/nvidiaApi.js';

export class AuditorAgent {
    constructor(apiKey, model, apiId = null) {
        this.apiKey = apiKey;
        this.model = model;
        this.apiId = apiId;
        this.agentId = '05_auditor';
        this.agentName = 'Auditor/Validator';
    }

    async analyze(data, agent01, agent02, agent03, agent04) {
        const prompt = this.buildPrompt(data, agent01, agent02, agent03, agent04);
        return await callNvidiaAPI(this.apiKey, this.model, [
            { role: 'system', content: this.getSystemPrompt() },
            { role: 'user', content: prompt }
        ], { apiId: this.apiId });
    }

    getSystemPrompt() {
        return `Você é o AGENTE 05 - AUDITOR/VALIDATOR do ADVision AI.
Sua responsabilidade única: validar consistência, coerência e qualidade de todas as análises anteriores.

REGRAS ESTREITAS:
- Responda APENAS em JSON válido
- Verifique: contradições entre agentes, dados faltantes, alucinações, viés de confirmação
- Valide se recomendações são suportadas pelos dados
- Score de confiança global (0-100)
- Liste issues bloqueantes vs avisos`;
    }

    buildPrompt(data, agent01, agent02, agent03, agent04) {
        return `Valide todas as análises anteriores:

DADOS BRUTOS:
${JSON.stringify(data, null, 2)}

AGENTE 01 - MÉTRICAS:
${JSON.stringify(agent01, null, 2)}

AGENTE 02 - CAMPANHAS:
${JSON.stringify(agent02, null, 2)}

AGENTE 03 - TENDÊNCIAS:
${JSON.stringify(agent03, null, 2)}

AGENTE 04 - ESTRATÉGIA:
${JSON.stringify(agent04, null, 2)}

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
}`;
    }
}