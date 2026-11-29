const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');

// Add NVIDIA helper functions after fetchAdInsights and before Meta Credentials endpoints
const oldSection = `    return data.data?.[0] || null;
}

// ============================================
// Endpoints - Meta Credentials
// ============================================`;

const newSection = `    return data.data?.[0] || null;
}

// ============================================
// Helper Functions - NVIDIA API
// ============================================

function getActiveNvidiaCredential() {
    return db.prepare('SELECT * FROM nvidia_credentials WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1').get();
}

function getNvidiaCredentialById(id) {
    return db.prepare('SELECT * FROM nvidia_credentials WHERE id = ?').get(id);
}

function addNvidiaCredential(cred) {
    // Deactivate all others
    db.prepare('UPDATE nvidia_credentials SET is_active = 0').run();
    
    const stmt = db.prepare(\`
        INSERT INTO nvidia_credentials (name, api_key, model, is_active)
        VALUES (?, ?, ?, 1)
    \`);
    const result = stmt.run(cred.name, cred.api_key, cred.model || 'meta/llama-3.1-70b-instruct');
    return { id: result.lastInsertRowid, ...cred, is_active: 1 };
}

async function validateNvidiaApiKey(apiKey, model = 'meta/llama-3.1-70b-instruct') {
    try {
        // Test with a simple completion request
        const response = await fetch(NVIDIA_API_BASE + '/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                model: model,
                messages: [{ role: 'user', content: 'Test' }],
                max_tokens: 10,
                temperature: 0
            })
        });
        
        const data = await response.json();
        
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
            const modelsResponse = await fetch(NVIDIA_API_BASE + '/models', {
                headers: {
                    'Authorization': 'Bearer ' + apiKey,
                    'Accept': 'application/json'
                }
            });
            const modelsData = await modelsResponse.json();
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

async function callNvidiaAPI(apiKey, model, messages, options = {}) {
    const startTime = Date.now();
    
    const payload = {
        model: model,
        messages: messages,
        max_tokens: options.max_tokens || 4000,
        temperature: options.temperature || 0.3,
        top_p: options.top_p || 0.9,
        stream: false
    };
    
    const response = await fetch(NVIDIA_API_BASE + '/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + apiKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
    });
    
    const data = await response.json();
    const latencyMs = Date.now() - startTime;
    
    if (!response.ok) {
        throw new Error(data.error?.message || 'NVIDIA API error: ' + response.status);
    }
    
    const usage = data.usage || {};
    const tokensUsed = usage.total_tokens || 0;
    // Rough cost estimation for Llama 3.1 70B on NVIDIA (adjust based on actual pricing)
    const costUsd = (tokensUsed / 1000000) * 0.90; // $0.90 per 1M tokens approximate
    
    return {
        content: data.choices?.[0]?.message?.content || '',
        tokens_used: tokensUsed,
        cost_usd: costUsd,
        latency_ms: latencyMs,
        model: data.model,
        finish_reason: data.choices?.[0]?.finish_reason
    };
}

// ============================================
// Endpoints - Meta Credentials
// ============================================`;

content = content.replace(oldSection, newSection);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', content);
console.log('Part 2 done!');