/**
 * NVIDIA API helpers
 * Extraído fielmente de server.js original (linhas 467-697)
 * callNvidiaAPI com retry exponencial 429 + repairJson + validateNvidiaApiKey.
 */

import config from '../config/index.js';

const NVIDIA_API_BASE = 'https://integrate.api.nvidia.com/v1';

export async function validateNvidiaApiKey(apiKey, model = 'nvidia/nemotron-3-ultra-550b-a55b', apiId = null) {
    try {
        // Test with a simple completion request
        const headers = {
            'Authorization': 'Bearer ' + apiKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        if (apiId) headers['NVIDIA-Organization-ID'] = apiId;

        const response = await fetch(NVIDIA_API_BASE + '/chat/completions', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                model: model,
                messages: [{ role: 'user', content: 'Test' }],
                max_tokens: 10,
                temperature: 0
            })
        });

        let data;
        try {
            const rawText = await response.text();
            data = JSON.parse(rawText);
        } catch (e) {
            return {
                valid: false,
                error: 'NVIDIA API returned invalid response',
                details: e.message
            };
        }

        if (!response.ok) {
            return {
                valid: false,
                error: data.error?.message || 'Erro na validação da API Key',
                details: data
            };
        }

        // Also fetch available models
        let modelsCount = 0;
        try {
            const modelsHeaders = {
                'Authorization': 'Bearer ' + apiKey,
                'Accept': 'application/json'
            };
            if (apiId) modelsHeaders['NVIDIA-Organization-ID'] = apiId;

            const modelsResponse = await fetch(NVIDIA_API_BASE + '/models', {
                headers: modelsHeaders
            });
            const rawText = await modelsResponse.text();
            const modelsData = JSON.parse(rawText);
            modelsCount = modelsData.data?.length || 0;
        } catch (e) {
            modelsCount = 0;
        }

        return {
            valid: true,
            model: model,
            models_count: modelsCount,
            test_response: data.choices?.[0]?.message?.content || 'OK'
        };
    } catch (error) {
        return {
            valid: false,
            error: 'Erro de conexão com NVIDIA API',
            details: error.message
        };
    }
}

export async function callNvidiaAPI(apiKey, model, messages, options = {}) {
    const { apiId, skipJsonRepair, ...restOptions } = options;
    const maxRetries = 3;
    const baseDelay = 2000;

    const payload = {
        model: model,
        messages: messages,
        max_tokens: restOptions.max_tokens || 8000,
        temperature: restOptions.temperature || 0.2,
        top_p: restOptions.top_p || 0.9,
        stream: false
    };

    const headers = {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    };
    if (apiId) headers['NVIDIA-Organization-ID'] = apiId;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        const startTime = Date.now();

        const response = await fetch(NVIDIA_API_BASE + '/chat/completions', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload)
        });

        const latencyMs = Date.now() - startTime;
        console.log('[NVIDIA] Response status:', response.status, response.statusText);

        // Handle rate limiting with retry
        if (response.status === 429) {
            const delay = baseDelay * Math.pow(2, attempt);
            console.log(`[NVIDIA] Rate limited (429), retry ${attempt + 1}/${maxRetries} in ${delay}ms`);
            if (attempt < maxRetries) {
                await new Promise(r => setTimeout(r, delay));
                continue;
            }
        }

        // Read as text first to handle non-JSON responses
        let rawText;
        try {
            rawText = await response.text();
        } catch (e) {
            throw new Error('Failed to read NVIDIA response: ' + e.message);
        }

        console.log('[NVIDIA] Raw response:', rawText.substring(0, 500));

        let data;
        try {
            data = JSON.parse(rawText);
        } catch (e) {
            console.error('[NVIDIA] Failed to parse JSON:', e.message);
            throw new Error('NVIDIA API returned invalid response: ' + rawText.substring(0, 200));
        }
        console.log('[NVIDIA] Response data keys:', Object.keys(data));

        if (!response.ok) {
            throw new Error(data.error?.message || 'NVIDIA API error: ' + response.status);
        }

        const usage = data.usage || {};
        const tokensUsed = usage.total_tokens || 0;
        const costUsd = (tokensUsed / 1000000) * config.nvidiaCostPerMillionTokens;

        let content = data.choices?.[0]?.message?.content;
        // Some models return reasoning_content instead of content
        if (!content && data.choices?.[0]?.message?.reasoning_content) {
            content = data.choices[0].message.reasoning_content;
        }

        // If still no content, throw error instead of returning empty
        if (!content || content.trim() === '') {
            console.error('[NVIDIA] Empty content in response:', JSON.stringify(data.choices?.[0]?.message).substring(0, 300));
            throw new Error('NVIDIA API returned empty content');
        }

        // Try to fix common JSON issues from model output (only for agents, not chat)
        if (!skipJsonRepair) {
            content = repairJson(content);
        }

        return {
            content: content,
            tokens_used: tokensUsed,
            cost_usd: costUsd,
            latency_ms: latencyMs
        };
    }

    throw new Error('Max retries exceeded for NVIDIA API');
}

export function repairJson(text) {
    if (!text) return '{}';

    // Find first { and last }
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
        return '{}';
    }

    let jsonStr = text.substring(firstBrace, lastBrace + 1);

    // Fix common issues
    // 1. Remove trailing commas before } or ]
    jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');

    // 2. Fix unterminated strings - add closing quote if string ends abruptly
    // This is a heuristic: if we have odd number of quotes in a line-like context
    let quoteCount = 0;
    let inString = false;
    let escaped = false;
    const chars = jsonStr.split('');
    for (let i = 0; i < chars.length; i++) {
        if (escaped) { escaped = false; continue; }
        if (chars[i] === '\\') { escaped = true; continue; }
        if (chars[i] === '"') {
            inString = !inString;
        }
    }
    // If we're still in a string at the end, close it
    if (inString) {
        jsonStr += '"';
    }

    // 3. Try to parse, if fails try more aggressive fixes
    try {
        JSON.parse(jsonStr);
        return jsonStr;
    } catch (e) {
        // More aggressive: balance braces/brackets
        let openBraces = 0, openBrackets = 0;
        for (const c of jsonStr) {
            if (c === '{') openBraces++;
            else if (c === '}') openBraces--;
            else if (c === '[') openBrackets++;
            else if (c === ']') openBrackets--;
        }
        jsonStr += '}'.repeat(Math.max(0, openBraces)) + ']'.repeat(Math.max(0, openBrackets));

        try {
            JSON.parse(jsonStr);
            return jsonStr;
        } catch (e2) {
            console.warn('[NVIDIA] JSON repair failed, returning best effort:', e2.message);
            return jsonStr;
        }
    }
}
