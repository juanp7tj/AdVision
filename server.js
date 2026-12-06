require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const Database = require('better-sqlite3');

const { requireAuth } = require('./backend/middleware/auth');
const { globalLimiter, authLimiter, aiLimiter } = require('./backend/middleware/rateLimit');
const authRoutes = require('./backend/routes/auth');
const { encryptSecret, decryptSecret, hasEncryptionKey, encryptLegacySecrets } = require('./backend/utils/crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const GRAPH_API_VERSION = 'v19.0';
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
const DB_PATH = path.join(__dirname, 'advision.db');

// Initialize SQLite Database
const db = new Database(DB_PATH);
db.exec(`
    CREATE TABLE IF NOT EXISTS credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        access_token TEXT NOT NULL,
        app_id TEXT,
        app_secret TEXT,
        campaign_id TEXT,
        account_id TEXT,
        expires_at INTEGER,
        scopes TEXT,
        token_type TEXT,
        is_valid INTEGER DEFAULT 0,
        received_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// Migration: add new columns if they don't exist
try {
    db.exec(`ALTER TABLE credentials ADD COLUMN expires_at INTEGER;`);
} catch (e) {}
try {
    db.exec(`ALTER TABLE credentials ADD COLUMN scopes TEXT;`);
} catch (e) {}
try {
    db.exec(`ALTER TABLE credentials ADD COLUMN token_type TEXT;`);
} catch (e) {}
try {
    db.exec(`ALTER TABLE credentials ADD COLUMN is_valid INTEGER DEFAULT 0;`);
} catch (e) {}

// NVIDIA API Configuration
const NVIDIA_API_BASE = 'https://integrate.api.nvidia.com/v1';

// Initialize AI tables
db.exec(`
    CREATE TABLE IF NOT EXISTS nvidia_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        api_key TEXT NOT NULL,
        api_id TEXT,
        model TEXT DEFAULT 'nvidia/nemotron-3-ultra-550b-a55b',
        is_active INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// Add api_id column if not exists (migration)
try {
    db.prepare('ALTER TABLE nvidia_credentials ADD COLUMN api_id TEXT').run();
} catch (e) {
    // Column already exists
}

db.exec(`
    CREATE TABLE IF NOT EXISTS ai_executions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_account_id TEXT NOT NULL,
        meta_credential_id INTEGER NOT NULL,
        nvidia_credential_id INTEGER NOT NULL,
        period TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME,
        error_message TEXT,
        total_cost_usd REAL DEFAULT 0,
        total_tokens INTEGER DEFAULT 0,
        FOREIGN KEY (meta_credential_id) REFERENCES credentials(id),
        FOREIGN KEY (nvidia_credential_id) REFERENCES nvidia_credentials(id)
    );
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS agent_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        execution_id INTEGER NOT NULL,
        agent_id TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        input_hash TEXT,
        output_json TEXT NOT NULL,
        tokens_used INTEGER DEFAULT 0,
        cost_usd REAL DEFAULT 0,
        latency_ms INTEGER DEFAULT 0,
        status TEXT DEFAULT 'success',
        error_message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
    );
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS ai_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        execution_id INTEGER NOT NULL,
        user_account_id TEXT NOT NULL,
        title TEXT NOT NULL,
        executive_summary TEXT,
        full_report_json TEXT NOT NULL,
        html_content TEXT,
        period TEXT NOT NULL,
        status TEXT DEFAULT 'draft',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
    );
`);

// Indexes for AI tables
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_account ON ai_executions(user_account_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_status ON ai_executions(status);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_execution ON agent_results(execution_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_agent ON agent_results(agent_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_execution ON ai_reports(execution_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_account ON ai_reports(user_account_id);`);

// Middleware
app.set('db', db);

app.use(helmet({ contentSecurityPolicy: false })); // CSP off: SPA usa handlers inline (revisitar na Fase 05)

// CORS restrito por allowlist (FRONTEND_ORIGIN no .env, separado por vírgula).
// Conveniência dev: localhost/127.0.0.1 sempre permitidos; outras origens exigem allowlist.
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',').map(s => s.trim()).filter(Boolean);

app.use(cors({
    origin(origin, cb) {
        if (!origin) return cb(null, true); // curl / server-to-server
        if (allowedOrigins.includes(origin)) return cb(null, true);
        try {
            const { hostname } = new URL(origin);
            if (hostname === 'localhost' || hostname === '127.0.0.1') return cb(null, true);
        } catch {}
        // Origem desconhecida: responde SEM headers CORS (o browser bloqueia a leitura)
        return cb(null, false);
    },
    credentials: true
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname)));

// ============================================
// Autenticação + Rate limiting
// ============================================
// /health fica público (monitoramento)
app.get('/health', (req, res) => {
    let dbOk = false;
    try { dbOk = !!db.prepare('SELECT 1').get(); } catch {}
    res.json({ status: dbOk ? 'ok' : 'degraded', db: dbOk, uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/ai', aiLimiter);
// Todas as rotas /api/* exigem JWT (definidas abaixo deste ponto)
app.use('/api', globalLimiter, requireAuth);
// /webhook/* permanece público — a Meta precisa alcançá-lo sem JWT

// ============================================
// Helper Functions - Database
// ============================================

function getCredentials(userId = null) {
    const rows = userId
        ? db.prepare('SELECT * FROM credentials WHERE user_id IS NULL OR user_id = ? ORDER BY received_at DESC').all(userId)
        : db.prepare('SELECT * FROM credentials ORDER BY received_at DESC').all();
    return rows.map(decryptMetaCredRow);
}

function decryptMetaCredRow(row) {
    if (!row) return row;
    try {
        row.access_token = decryptSecret(row.access_token);
        if (row.app_secret !== null && row.app_secret !== undefined) {
            row.app_secret = decryptSecret(row.app_secret);
        }
    } catch (err) {
        console.error('Falha ao descriptografar credencial', row.id, '-', err.message);
    }
    return row;
}

function addCredential(cred, userId = null) {
    const stmt = db.prepare(`
        INSERT INTO credentials (name, access_token, app_id, app_secret, campaign_id, account_id, expires_at, scopes, token_type, is_valid, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
        cred.name, 
        encryptSecret(cred.access_token), 
        cred.app_id, 
        cred.app_secret ? encryptSecret(cred.app_secret) : null, 
        cred.campaign_id, 
        cred.account_id,
        cred.expires_at || null,
        cred.scopes || null,
        cred.token_type || null,
        cred.is_valid ? 1 : 0,
        userId
    );
    return { id: result.lastInsertRowid, ...cred };
}

function deleteCredential(id) {
    const stmt = db.prepare('DELETE FROM credentials WHERE id = ?');
    return stmt.run(id).changes > 0;
}

function getLatestCredential() {
    return decryptMetaCredRow(db.prepare('SELECT * FROM credentials ORDER BY received_at DESC LIMIT 1').get());
}

function getCredentialById(id) {
    return decryptMetaCredRow(db.prepare('SELECT * FROM credentials WHERE id = ?').get(id));
}

function getValidCredentials() {
    return db.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC').all().map(decryptMetaCredRow);
}

function updateCredential(id, updates) {
    const fields = [];
    const values = [];
    for (const [key, value] of Object.entries(updates)) {
        fields.push(`${key} = ?`);
        values.push(value);
    }
    if (fields.length === 0) return null;
    values.push(id);
    const stmt = db.prepare(`UPDATE credentials SET ${fields.join(', ')} WHERE id = ?`);
    return stmt.run(...values);
}

function setActiveCredential(id) {
    // Mark all as inactive
    db.prepare('UPDATE credentials SET is_valid = 0').run();
    // Mark selected as active
    return db.prepare('UPDATE credentials SET is_valid = 1 WHERE id = ?').run(id);
}

// ============================================
// Helper Functions - Meta Graph API
// ============================================

// Get the active access token (from valid credential)
function getActiveAccessToken() {
    const cred = decryptMetaCredRow(db.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC LIMIT 1').get());
    return cred?.access_token || null;
}

function getActiveCredential() {
    return decryptMetaCredRow(db.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC LIMIT 1').get());
}

// Validate token with Meta and check ad accounts access
async function validateMetaToken(accessToken) {
    try {
        // First validate token format and get info
        const debugUrl = `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${accessToken}`;
        const debugResponse = await fetch(debugUrl);
        const debugData = await debugResponse.json();
        
        if (!debugData.data?.is_valid) {
            return { 
                valid: false, 
                error: 'Token inválido ou expirado',
                details: debugData.data?.error || 'Token não válido'
            };
        }
        
        const tokenInfo = {
            valid: true,
            app_id: debugData.data?.app_id,
            expires_at: debugData.data?.expires_at,
            scopes: debugData.data?.scopes || [],
            token_type: debugData.data?.type || 'unknown'
        };
        
        // Check if token has ads permissions
        const requiredScopes = ['ads_read', 'ads_management'];
        const hasAdsPermission = requiredScopes.some(scope => 
            tokenInfo.scopes.some(s => s.toLowerCase().includes(scope))
        );
        
        if (!hasAdsPermission) {
            return {
                valid: false,
                error: 'Permissões insuficientes',
                details: `Token precisa das permissões: ${requiredScopes.join(', ')}. Escopos atuais: ${tokenInfo.scopes.join(', ')}`
            };
        }
        
        // Try to fetch ad accounts to verify access
        try {
            const accounts = await fetchAdAccounts(accessToken);
            return {
                ...tokenInfo,
                accounts_count: accounts.length,
                accounts: accounts.map(a => ({ id: a.id, name: a.name }))
            };
        } catch (accountError) {
            return {
                valid: false,
                error: 'Sem acesso a contas de anúncios',
                details: accountError.message
            };
        }
        
    } catch (error) {
        return { 
            valid: false, 
            error: 'Erro ao validar token', 
            details: error.message 
        };
    }
}

// Get account ID from credentials (optional) - auto-fetch if not set
async function getAccountId() {
    const cred = getLatestCredential();
    if (cred?.account_id && cred.account_id.trim() !== '') {
        return cred.account_id;
    }
    
    // Auto-fetch first available account from token
    const accessToken = getActiveAccessToken();
    if (accessToken) {
        try {
            const accounts = await fetchAdAccounts(accessToken);
            if (accounts.length > 0) {
                return accounts[0].id; // Return first account ID
            }
        } catch (error) {
            console.log('Não foi possível buscar contas automaticamente:', error.message);
        }
    }
    return null;
}

// Generic Graph API request
async function graphApiRequest(endpoint, accessToken, params = {}) {
    const url = new URL(`${GRAPH_API_BASE}${endpoint}`);
    url.searchParams.append('access_token', accessToken);
    
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            url.searchParams.append(key, value);
        }
    });

    const response = await fetch(url.toString());
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error?.message || `Graph API error: ${response.status}`);
    }
    
    return data;
}

// Get all ad accounts accessible by the token
async function fetchAdAccounts(accessToken) {
    const data = await graphApiRequest('/me/adaccounts', accessToken, {
        fields: 'id,name,account_status,currency,timezone_name,business_name,amount_spent',
        limit: 50
    });
    return data.data || [];
}

// Get campaigns for an account
async function fetchCampaigns(accessToken, accountId) {
    const data = await graphApiRequest(`/${accountId}/campaigns`, accessToken, {
        fields: 'id,name,objective,status,buying_type,budget_remaining,daily_budget,lifetime_budget,start_time,stop_time,created_time,updated_time',
        limit: 100
    });
    return data.data || [];
}

// Get campaign insights/metrics
async function fetchCampaignMetrics(accessToken, campaignId, datePreset = 'last_30d') {
    const data = await graphApiRequest(`/${campaignId}/insights`, accessToken, {
        fields: 'impressions,clicks,spend,ctr,cpc,cpm,reach,conversions,cost_per_conversion,frequency,actions',
        date_preset: datePreset,
        limit: 100
    });
    return data.data?.[0] || null;
}

// Get ads for a campaign
async function fetchAds(accessToken, campaignId) {
    const data = await graphApiRequest(`/${campaignId}/ads`, accessToken, {
        fields: 'id,name,status,creative{id,name,thumbnail_url},adset{id,name}',
        limit: 100
    });
    return data.data || [];
}

// Get ad insights
async function fetchAdInsights(accessToken, adId, datePreset = 'last_30d') {
    const data = await graphApiRequest(`/${adId}/insights`, accessToken, {
        fields: 'impressions,clicks,spend,ctr,cpc,cpm,reach,conversions,cost_per_conversion',
        date_preset: datePreset,
        limit: 100
    });
    return data.data?.[0] || null;
}

// ============================================
// Helper Functions - NVIDIA API
// ============================================

function decryptNvidiaCredRow(row) {
    if (!row) return row;
    try {
        row.api_key = decryptSecret(row.api_key);
    } catch (err) {
        console.error('Falha ao descriptografar credencial NVIDIA', row.id, '-', err.message);
    }
    return row;
}

function getActiveNvidiaCredential() {
    return decryptNvidiaCredRow(db.prepare('SELECT * FROM nvidia_credentials WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1').get());
}

function getNvidiaCredentialById(id) {
    return decryptNvidiaCredRow(db.prepare('SELECT * FROM nvidia_credentials WHERE id = ?').get(id));
}

function addNvidiaCredential(cred, userId = null) {
    // Deactivate all others
    db.prepare('UPDATE nvidia_credentials SET is_active = 0').run();
    
    const stmt = db.prepare(`
        INSERT INTO nvidia_credentials (name, api_key, api_id, model, is_active, user_id)
        VALUES (?, ?, ?, ?, 1, ?)
    `);
    const result = stmt.run(cred.name, encryptSecret(cred.api_key), cred.api_id || null, cred.model || 'nvidia/nemotron-3-ultra-550b-a55b', userId);
    return { id: result.lastInsertRowid, ...cred, is_active: 1 };
}

async function validateNvidiaApiKey(apiKey, model = 'nvidia/nemotron-3-ultra-550b-a55b', apiId = null) {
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

async function callNvidiaAPI(apiKey, model, messages, options = {}) {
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
        const costUsd = (tokensUsed / 1000000) * 0.90;
        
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

function repairJson(text) {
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

// ============================================
// Endpoints - Meta Credentials
// ============================================

app.post('/webhook/meta-credentials', async (req, res) => {
    const { access_token, app_id, app_secret, campaign_id, account_id, name } = req.body;
    
    console.log('Credenciais recebidas:');
    console.log({
        access_token: access_token ? '***' + access_token.slice(-10) : null,
        app_id,
        campaign_id,
        account_id,
        name
    });
    
    if (!access_token) {
        return res.status(400).json({ success: false, error: 'access_token é obrigatório' });
    }
    
    // Validate token with Meta before saving
    const validation = await validateMetaToken(access_token);
    
    if (!validation.valid) {
        return res.status(400).json({ 
            success: false, 
            error: validation.error,
            details: validation.details
        });
    }
    
    try {
        const cred = addCredential({
            access_token,
            app_id,
            app_secret,
            campaign_id,
            account_id: account_id || null,
            name: name || `Credential ${getCredentials().length + 1}`,
            expires_at: validation.expires_at || null,
            scopes: validation.scopes ? JSON.stringify(validation.scopes) : null,
            token_type: validation.token_type || null,
            is_valid: 1 // First valid credential becomes active
        }, req.user ? req.user.id : null);
        
        // If this is the first valid credential, mark as active
        const validCreds = getValidCredentials();
        if (validCreds.length === 1) {
            setActiveCredential(cred.id);
        }
        
        res.json({
            success: true,
            message: 'Credenciais validadas e salvas com sucesso!',
            credentials_count: getCredentials().length,
            credential: { id: cred.id, name: cred.name, accounts_count: validation.accounts_count }
        });
    } catch (error) {
        console.error('Erro ao salvar credencial:', error);
        res.status(500).json({ success: false, error: 'Erro ao salvar credencial', details: error.message });
    }
});

app.get('/api/credentials', (req, res) => {
    const credentials = getCredentials(req.user ? req.user.id : null);
    res.json({
        count: credentials.length,
        credentials: credentials.map(cred => ({
            id: cred.id.toString(),
            name: cred.name,
            app_id: cred.app_id,
            campaign_id: cred.campaign_id,
            account_id: cred.account_id,
            is_valid: cred.is_valid === 1,
            received_at: cred.received_at
            // access_token nunca é exposto pela API
        }))
    });
});

app.delete('/api/credentials/:id', (req, res) => {
    const id = req.params.id;
    const deleted = deleteCredential(id);
    
    if (deleted) {
        res.json({ success: true, message: 'Credencial removida' });
    } else {
        res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
});

// POST /api/credentials/:id/activate - Set a credential as active
app.post('/api/credentials/:id/activate', async (req, res) => {
    const id = req.params.id;
    const cred = getCredentialById(id);
    
    if (!cred) {
        return res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
    
    // Validate the token is still valid
    const validation = await validateMetaToken(cred.access_token);
    if (!validation.valid) {
        updateCredential(id, { is_valid: 0 });
        return res.status(401).json({
            success: false,
            error: 'Token inválido ou expirado',
            details: validation.details,
            requires_reauth: true
        });
    }
    
    setActiveCredential(id);
    
    res.json({
        success: true,
        message: 'Credencial ativada com sucesso',
        credential: { id: cred.id, name: cred.name, accounts_count: validation.accounts_count }
    });
});

// POST /api/account/select - Select active ad account for current credential
app.post('/api/account/select', async (req, res) => {
    const { account_id } = req.body;
    const activeCred = getActiveCredential();
    
    if (!activeCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }
    
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }
    
    // Verify the account belongs to this credential
    let accounts;
    try {
        accounts = await fetchAdAccounts(activeCred.access_token);
        const account = accounts.find(a => a.id === account_id);
        if (!account) {
            return res.status(400).json({ success: false, error: 'Conta não pertence a esta credencial' });
        }
    } catch (error) {
        return res.status(500).json({ success: false, error: 'Erro ao verificar conta', details: error.message });
    }
    
    // Update the active credential with selected account_id
    updateCredential(activeCred.id, { account_id });
    
    res.json({
        success: true,
        message: 'Conta selecionada com sucesso',
        account_id,
        account_name: accounts.find(a => a.id === account_id)?.name
    });
});

app.post('/api/validate-meta-credentials', async (req, res) => {
    const { access_token } = req.body;
    
    if (!access_token) {
        return res.status(400).json({ error: 'Access token é obrigatório' });
    }
    
    try {
        const validateUrl = `https://graph.facebook.com/debug_token?input_token=${access_token}&access_token=${access_token}`;
        const response = await fetch(validateUrl);
        const data = await response.json();
        
        res.json({
            valid: data.data?.is_valid || false,
            app_id: data.data?.app_id,
            expires_at: data.data?.expires_at
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao validar credenciais', details: error.message });
    }
});

// ============================================
// Endpoints - NVIDIA AI Credentials
// ============================================

// POST /api/nvidia/credentials - Save NVIDIA API credentials
app.post('/api/nvidia/credentials', async (req, res) => {
    const { api_key, api_id, model, name, skip_validation } = req.body;
    
    console.log('NVIDIA Credentials received:', {
        api_key: api_key ? '***' + api_key.slice(-10) : null,
        api_id,
        model,
        name,
        skip_validation
    });
    
    if (!api_key) {
        return res.status(400).json({ success: false, error: 'API Key NVIDIA é obrigatória' });
    }
    
    let validation = { valid: true, models_count: 0 };
    
    // Optionally validate API key with NVIDIA (skip if requested)
    if (!skip_validation) {
        validation = await validateNvidiaApiKey(api_key, model || 'nvidia/nemotron-3-ultra-550b-a55b', api_id || null);
        
        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                error: validation.error,
                details: validation.details,
                hint: 'Defina skip_validation=true para salvar sem validar'
            });
        }
    }
    
    try {
        const cred = addNvidiaCredential({
            api_key,
            api_id: api_id || null,
            model: model || 'nvidia/nemotron-3-ultra-550b-a55b',
            name: name || 'NVIDIA AI Principal'
        }, req.user ? req.user.id : null);
        
        res.json({
            success: true,
            message: skip_validation 
                ? 'Credenciais NVIDIA salvas (validação pulada - será validada no uso)' 
                : 'Credenciais NVIDIA validadas e salvas com sucesso!',
            credential: { 
                id: cred.id, 
                name: cred.name, 
                model: cred.model,
                models_count: validation.models_count
            }
        });
    } catch (error) {
        console.error('Erro ao salvar credencial NVIDIA:', error);
        res.status(500).json({ success: false, error: 'Erro ao salvar credencial', details: error.message });
    }
});

// POST /api/nvidia/validate - Validate NVIDIA API connection
app.post('/api/nvidia/validate', async (req, res) => {
    const nvidiaCred = getActiveNvidiaCredential();
    
    if (!nvidiaCred) {
        return res.status(401).json({
            success: false,
            valid: false,
            error: 'Nenhuma credencial NVIDIA configurada',
            message: 'Configure a API Key NVIDIA nas Configurações'
        });
    }
    
    try {
        const validation = await validateNvidiaApiKey(nvidiaCred.api_key, nvidiaCred.model, nvidiaCred.api_id || null);
        
        if (validation.valid) {
            res.json({
                success: true,
                valid: true,
                model: validation.model,
                models_count: validation.models_count
            });
        } else {
            res.status(401).json({
                success: false,
                valid: false,
                error: validation.error,
                details: validation.details
            });
        }
    } catch (error) {
        console.error('Erro ao validar NVIDIA:', error);
        res.status(500).json({
            success: false,
            valid: false,
            error: 'Erro ao validar conexão NVIDIA',
            details: error.message
        });
    }
});

// GET /api/nvidia/credentials - List NVIDIA credentials (without API keys)
app.get('/api/nvidia/credentials', (req, res) => {
    const credentials = db.prepare('SELECT id, name, model, is_active, created_at FROM nvidia_credentials ORDER BY created_at DESC').all();
    res.json({
        count: credentials.length,
        credentials: credentials.map(cred => ({
            id: cred.id.toString(),
            name: cred.name,
            model: cred.model,
            is_active: cred.is_active === 1,
            created_at: cred.created_at
        }))
    });
});

// DELETE /api/nvidia/credentials/:id - Delete NVIDIA credential
app.delete('/api/nvidia/credentials/:id', (req, res) => {
    const id = req.params.id;
    const result = db.prepare('DELETE FROM nvidia_credentials WHERE id = ?').run(id);
    
    if (result.changes > 0) {
        res.json({ success: true, message: 'Credencial NVIDIA removida' });
    } else {
        res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
});

// ============================================
// Endpoints - Real Meta Ads Data
// ============================================

// GET /api/accounts - List ad accounts from Meta
app.get('/api/accounts', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    
    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }
    
    try {
        const accounts = await fetchAdAccounts(accessToken);
        res.json({
            success: true,
            count: accounts.length,
            accounts: accounts.map(acc => ({
                id: acc.id,
                name: acc.name,
                status: acc.account_status,
                currency: acc.currency,
                timezone: acc.timezone_name,
                business_name: acc.business_name,
                amount_spent: parseFloat(acc.amount_spent || 0)
            })),
            source: 'meta_api',
            active_credential: { id: activeCred.id, name: activeCred.name }
        });
    } catch (error) {
        console.error('Erro ao buscar contas:', error.message);
        
        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') || 
                            error.message.includes('expired') || 
                            error.message.includes('invalid_token');
        
        if (isTokenError) {
            // Mark credential as invalid
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }
        
        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar contas',
            details: error.message
        });
    }
});

// GET /api/campaigns - List campaigns from Meta
app.get('/api/campaigns', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    // account_id must come from query param (selected by user) or from credential
    const accountId = req.query.account_id || activeCred?.account_id;
    
    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }
    
    if (!accountId) {
        return res.status(400).json({
            success: false,
            error: 'Nenhuma conta de anúncios selecionada',
            message: 'Selecione uma conta no dashboard ou nas configurações'
        });
    }
    
    try {
        const campaigns = await fetchCampaigns(accessToken, accountId);
        res.json({
            success: true,
            count: campaigns.length,
            campaigns: campaigns.map(c => ({
                id: c.id,
                name: c.name,
                objective: c.objective,
                status: c.status,
                buying_type: c.buying_type,
                daily_budget: c.daily_budget ? parseFloat(c.daily_budget) / 100 : 0,
                lifetime_budget: c.lifetime_budget ? parseFloat(c.lifetime_budget) / 100 : 0,
                budget_remaining: c.budget_remaining ? parseFloat(c.budget_remaining) / 100 : 0,
                start_time: c.start_time,
                stop_time: c.stop_time,
                created_time: c.created_time,
                updated_time: c.updated_time,
                account_id: accountId
            })),
            source: 'meta_api',
            account_id: accountId
        });
    } catch (error) {
        console.error('Erro ao buscar campanhas:', error.message);
        
        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') || 
                            error.message.includes('expired') || 
                            error.message.includes('invalid_token');
        
        if (isTokenError) {
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }
        
        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar campanhas',
            details: error.message
        });
    }
});

// GET /api/campaigns/:id/metrics - Get campaign metrics from Meta
app.get('/api/campaigns/:id/metrics', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    const campaignId = req.params.id;
    const datePreset = req.query.date_preset || 'last_30d';
    
    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }
    
    try {
        const metrics = await fetchCampaignMetrics(accessToken, campaignId, datePreset);
        
        if (!metrics) {
            return res.status(404).json({
                success: false,
                error: 'Métricas não encontradas para esta campanha',
                campaign_id: campaignId
            });
        }
        
        // Parse actions for conversions
        let conversions = 0;
        let cpa = 0;
        if (metrics.actions) {
            const purchaseAction = metrics.actions.find(a => a.action_type === 'purchase' || a.action_type === 'lead');
            if (purchaseAction) {
                conversions = parseInt(purchaseAction.value);
            }
        }
        if (metrics.cost_per_conversion) {
            cpa = parseFloat(metrics.cost_per_conversion);
        }
        
        res.json({
            success: true,
            campaign_id: campaignId,
            metrics: {
                impressions: parseInt(metrics.impressions || 0),
                clicks: parseInt(metrics.clicks || 0),
                spend: parseFloat(metrics.spend || 0),
                ctr: parseFloat(metrics.ctr || 0),
                cpc: parseFloat(metrics.cpc || 0),
                cpm: parseFloat(metrics.cpm || 0),
                reach: parseInt(metrics.reach || 0),
                frequency: parseFloat(metrics.frequency || 0),
                conversions: conversions,
                cpa: cpa
            },
            source: 'meta_api',
            date_preset: datePreset
        });
    } catch (error) {
        console.error('Erro ao buscar métricas:', error.message);
        
        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') || 
                            error.message.includes('expired') || 
                            error.message.includes('invalid_token');
        
        if (isTokenError) {
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }
        
        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar métricas',
            details: error.message
        });
    }
});

// GET /api/ads - List ads for a campaign
app.get('/api/ads', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    const { campaign_id } = req.query;
    const datePreset = req.query.date_preset || 'last_30d';
    
    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }
    
    if (!campaign_id) {
        return res.status(400).json({
            success: false,
            error: 'campaign_id query parameter is required'
        });
    }
    
    try {
        const ads = await fetchAds(accessToken, campaign_id);
        
        // Fetch insights for each ad
        const adsWithInsights = await Promise.all(ads.map(async (ad) => {
            const insights = await fetchAdInsights(accessToken, ad.id, datePreset).catch(() => null);
            
            let conversions = 0;
            let cpa = 0;
            if (insights?.actions) {
                const purchaseAction = insights.actions.find(a => a.action_type === 'purchase' || a.action_type === 'lead');
                if (purchaseAction) conversions = parseInt(purchaseAction.value);
            }
            if (insights?.cost_per_conversion) {
                cpa = parseFloat(insights.cost_per_conversion);
            }
            
            return {
                id: ad.id,
                name: ad.name,
                status: ad.status,
                creative: ad.creative ? { id: ad.creative.id, name: ad.creative.name, thumbnail_url: ad.creative.thumbnail_url } : null,
                adset: ad.adset ? { id: ad.adset.id, name: ad.adset.name } : null,
                impressions: parseInt(insights?.impressions || 0),
                clicks: parseInt(insights?.clicks || 0),
                spend: parseFloat(insights?.spend || 0),
                ctr: parseFloat(insights?.ctr || 0),
                cpc: parseFloat(insights?.cpc || 0),
                cpm: parseFloat(insights?.cpm || 0),
                reach: parseInt(insights?.reach || 0),
                conversions,
                cpa
            };
        }));
        
        res.json({
            success: true,
            campaign_id,
            count: adsWithInsights.length,
            ads: adsWithInsights,
            source: 'meta_api',
            date_preset: datePreset
        });
    } catch (error) {
        console.error('Erro ao buscar anúncios:', error.message);
        
        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') || 
                            error.message.includes('expired') || 
                            error.message.includes('invalid_token');
        
        if (isTokenError) {
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }
        
        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar anúncios',
            details: error.message
        });
    }
});

// ============================================
// AI Orchestrator & 6 Specialized Agents
// ============================================

// Agent 01: Metrics Analyst - General metrics overview
class MetricsAnalystAgent {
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

// Agent 02: Campaign Analyst - Per-campaign diagnosis
class CampaignAnalystAgent {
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

// Agent 03: Trends Analyst - Temporal patterns and seasonality
class TrendsAnalystAgent {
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

// Agent 04: Traffic Strategist - Actionable recommendations
class TrafficStrategistAgent {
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

// Agent 05: Auditor/Validator - Quality assurance
class AuditorAgent {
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

// Agent 06: Report Writer - Professional report generation
class ReportWriterAgent {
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

// Orchestrator - Controls the multi-agent flow
class AIOrchestrator {
    constructor(metaCredId, nvidiaCredId, period, accountId) {
        this.metaCredId = metaCredId;
        this.nvidiaCredId = nvidiaCredId;
        this.period = period;
        this.accountId = accountId;
        
        const nvidiaCred = getNvidiaCredentialById(nvidiaCredId);
        this.apiKey = nvidiaCred?.api_key;
        this.apiId = nvidiaCred?.api_id || null;
        this.model = nvidiaCred?.model || 'nvidia/nemotron-3-ultra-550b-a55b';
        
        this.executionId = null;
        this.startTime = Date.now();
        this.totalTokens = 0;
        this.totalCost = 0;
        
        // Initialize agents
        this.agent01 = new MetricsAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent02 = new CampaignAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent03 = new TrendsAnalystAgent(this.apiKey, this.model, this.apiId);
        this.agent04 = new TrafficStrategistAgent(this.apiKey, this.model, this.apiId);
        this.agent05 = new AuditorAgent(this.apiKey, this.model, this.apiId);
        this.agent06 = new ReportWriterAgent(this.apiKey, this.model, this.apiId);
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
            
            // Save final report (handles invalid JSON from agent06)
            await this.saveFinalReport(result06);
            
            // Complete execution
            this.updateExecutionStatus('completed');
            
            // Safe JSON parse helper
            const safeParse = (jsonStr, fallback = {}) => {
                try { return JSON.parse(jsonStr); } catch { return fallback; }
            };
            
            return {
                success: true,
                execution_id: this.executionId,
                report: safeParse(result06.output_json, { 
                    title: 'ADVision AI — Relatório de Performance', 
                    executive_summary: 'Análise concluída com avisos.',
                    html_content: '<p>Relatório gerado.</p>'
                }),
                agents: {
                    '01_metrics': safeParse(result01.output_json, { error: 'Agent failed' }),
                    '02_campaigns': safeParse(result02.output_json, { error: 'Agent failed' }),
                    '03_trends': safeParse(result03.output_json, { error: 'Agent failed' }),
                    '04_strategist': safeParse(result04.output_json, { error: 'Agent failed' }),
                    '05_auditor': safeParse(result05.output_json, { error: 'Agent failed' }),
                    '06_writer': safeParse(result06.output_json, { error: 'Agent failed' })
                }
            };
            
        } catch (error) {
            console.error('Orchestrator error:', error);
            this.updateExecutionStatus('failed', error.message);
            throw error;
        }
    }

    createExecutionRecord() {
        const stmt = db.prepare(`
            INSERT INTO ai_executions (user_account_id, account_id, meta_credential_id, nvidia_credential_id, period, status)
            VALUES (?, ?, ?, ?, ?, 'pending')
        `);
        const result = stmt.run(this.metaCredId, this.accountId, this.metaCredId, this.nvidiaCredId, this.period);
        return result.lastInsertRowid;
    }

    updateExecutionStatus(status, errorMessage = null) {
        const stmt = db.prepare(`
            UPDATE ai_executions 
            SET status = ?, completed_at = CASE WHEN ? IN ('completed', 'failed') THEN datetime('now') ELSE completed_at END,
                error_message = ?, total_cost_usd = ?, total_tokens = ?
            WHERE id = ?
        `);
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
        const stmt = db.prepare(`
            INSERT INTO agent_results (execution_id, agent_id, agent_name, output_json, tokens_used, cost_usd, latency_ms, status, error_message)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        stmt.run(this.executionId, agentId, agentName, outputJson, tokensUsed, costUsd, latencyMs, status, errorMessage);
        
        return { output_json: outputJson, tokens_used: tokensUsed, cost_usd: costUsd, latency_ms: latencyMs, status };
    }

    async saveFinalReport(result06) {
        let report;
        let isErrorReport = false;
        
        try {
            report = JSON.parse(result06.output_json);
            // Detect if agent06 returned an error object (e.g., {"error": "NVIDIA API error: 429"})
            if (report && typeof report === 'object' && report.error) {
                isErrorReport = true;
                console.warn('[saveFinalReport] Agent 06 returned error:', report.error);
            }
        } catch (e) {
            console.warn('[saveFinalReport] Agent 06 output invalid JSON, creating fallback report');
            report = {
                title: 'ADVision AI — Relatório de Performance',
                executive_summary: 'Análise gerada com avisos: o agente final não produziu JSON válido.',
                html_content: '<p>Relatório não pôde ser gerado completamente. Verifique os logs dos agentes individuais.</p>'
            };
            isErrorReport = true;
        }
        
        // If it's an error report, don't save as 'final' - let orchestrator handle failure
        if (isErrorReport) {
            // Store as draft/error for debugging, but don't mark completed
            const stmt = db.prepare(`
                INSERT INTO ai_reports (execution_id, user_account_id, title, executive_summary, full_report_json, html_content, period, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'error')
            `);
            stmt.run(
                this.executionId,
                this.accountId,
                report.title || 'ADVision AI — Relatório de Performance (Erro)',
                report.executive_summary || 'Erro na geração do relatório',
                result06.output_json,
                report.html_content || '<p>Erro ao gerar relatório</p>',
                this.period
            );
            throw new Error('Agent 06 produced error report: ' + (report.error || 'invalid JSON'));
        }
        
        const stmt = db.prepare(`
            INSERT INTO ai_reports (execution_id, user_account_id, title, executive_summary, full_report_json, html_content, period, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'final')
        `);
        stmt.run(
            this.executionId,
            this.accountId,
            report.title || 'ADVision AI — Relatório de Performance',
            report.executive_summary || 'Resumo executivo não disponível',
            result06.output_json,
            report.html_content || '<p>Conteúdo HTML não disponível</p>',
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
    
    const html = report.html_content || `<html><body><h1>${report.title}</h1><p>${report.executive_summary}</p></body></html>`;
    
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

// ============================================
// ADVision AI — Central Analysis Service (Cache & Reuse)
// ============================================

const crypto = require('crypto');

// In-memory concurrency guard: Map<dataHash, Promise<analysis result>>
const analysisLocks = new Map();

class ADVisionAnalysisService {
    static computeDataHash(metaData) {
        // Create deterministic hash from key metrics that would change analysis
        const keyData = {
            account_id: metaData.account?.id,
            period: metaData.period,
            totals: metaData.totals,
            campaigns: metaData.campaigns?.map(c => ({
                id: c.id,
                name: c.name,
                objective: c.objective,
                status: c.status,
                metrics: c.metrics
            }))
        };
        return crypto.createHash('sha256').update(JSON.stringify(keyData)).digest('hex').substring(0, 32);
    }

    static async getOrCreateAnalysis(userAccountId, accountId, period, metaCredId, nvidiaCredId, forceNew = false) {
        const metaCred = getCredentialById(metaCredId);
        if (!metaCred) throw new Error('Credencial Meta não encontrada');

        // ===== FAST CACHE CHECK FIRST (no Meta API calls) =====
        if (!forceNew) {
            // Look for recent completed execution (within 6 hours) for same account/period
            const recentExecution = db.prepare(`
                SELECT e.*, r.html_content, r.executive_summary, r.full_report_json, r.data_hash
                FROM ai_executions e
                JOIN ai_reports r ON r.execution_id = e.id
                WHERE e.user_account_id = ? 
                AND e.account_id = ?
                AND e.period = ?
                AND e.status = 'completed'
                AND datetime(e.completed_at) > datetime('now', '-6 hours')
                ORDER BY e.completed_at DESC
                LIMIT 1
            `).get(userAccountId, accountId, period);

            if (recentExecution) {
                console.log('[AnalysisService] Fast Cache HIT - recent execution found (id:', recentExecution.id, ')');
                const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(recentExecution.id);
                
                // Fetch minimal meta data for UI (just account name + totals from snapshot)
                let metaData = { account: { id: accountId, name: '' }, period, campaigns: [], totals: {} };
                if (recentExecution.meta_data_snapshot) {
                    try { metaData = JSON.parse(recentExecution.meta_data_snapshot); } catch {}
                } else {
                    // Fallback: fetch only account name (single cheap call)
                    const accessToken = metaCred.access_token;
                    const accounts = await fetchAdAccounts(accessToken);
                    const account = accounts.find(a => a.id === accountId);
                    metaData.account.name = account?.name || '';
                }

                return {
                    success: true,
                    cached: true,
                    execution_id: recentExecution.id,
                    report: {
                        ...recentExecution,
                        full_report_json: JSON.parse(recentExecution.full_report_json),
                        agent_results: agentResults.map(r => ({
                            agent_id: r.agent_id,
                            agent_name: r.agent_name,
                            output: JSON.parse(r.output_json),
                            tokens_used: r.tokens_used,
                            cost_usd: r.cost_usd,
                            latency_ms: r.latency_ms,
                            status: r.status
                        }))
                    },
                    metaData,
                    dataHash: recentExecution.data_hash
                };
            }
        }

        // ===== CACHE MISS: fetch full Meta data & compute hash =====
        const accessToken = metaCred.access_token;
        const campaigns = await fetchCampaigns(accessToken, accountId);
        
        const campaignsWithMetrics = await Promise.all(campaigns.map(async (campaign) => {
            const metrics = await fetchCampaignMetrics(accessToken, campaign.id, period);
            const ads = await fetchAds(accessToken, campaign.id);
            const adsWithInsights = await Promise.all(ads.map(async (ad) => {
                const insights = await fetchAdInsights(accessToken, ad.id, period).catch(() => null);
                return { ...ad, insights };
            }));
            return { ...campaign, metrics, ads: adsWithInsights };
        }));

        const accounts = await fetchAdAccounts(accessToken);
        const account = accounts.find(a => a.id === accountId);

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
        totals.roas = 0;

        const metaData = {
            account: { id: accountId, name: account?.name },
            period,
            campaigns: campaignsWithMetrics,
            totals,
            collected_at: new Date().toISOString()
        };

        const dataHash = this.computeDataHash(metaData);

        // Concurrency guard: if same dataHash is already being processed, wait for it
        if (!forceNew && analysisLocks.has(dataHash)) {
            console.log('[AnalysisService] Lock HIT - waiting for in-flight analysis:', dataHash);
            return await analysisLocks.get(dataHash);
        }

        // Secondary exact-match cache check (same data hash)
        if (!forceNew) {
            const existing = db.prepare(`
                SELECT e.*, r.html_content, r.executive_summary, r.full_report_json
                FROM ai_executions e
                JOIN ai_reports r ON r.execution_id = e.id
                WHERE e.user_account_id = ? 
                AND e.account_id = ?
                AND e.period = ?
                AND e.data_hash = ?
                AND e.status = 'completed'
                ORDER BY e.completed_at DESC
                LIMIT 1
            `).get(userAccountId, accountId, period, dataHash);

            if (existing) {
                console.log('[AnalysisService] Exact Cache HIT - same data hash');
                const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(existing.id);
                
                return {
                    success: true,
                    cached: true,
                    execution_id: existing.id,
                    report: {
                        ...existing,
                        full_report_json: JSON.parse(existing.full_report_json),
                        agent_results: agentResults.map(r => ({
                            agent_id: r.agent_id,
                            agent_name: r.agent_name,
                            output: JSON.parse(r.output_json),
                            tokens_used: r.tokens_used,
                            cost_usd: r.cost_usd,
                            latency_ms: r.latency_ms,
                            status: r.status
                        }))
                    },
                    metaData,
                    dataHash
                };
            }
        }

        console.log('[AnalysisService] Cache MISS - triggering new analysis');
        
        // Trigger new analysis via orchestrator with concurrency lock
        const analysisPromise = (async () => {
            const orchestrator = new AIOrchestrator(metaCredId, nvidiaCredId, period, accountId);
            const result = await orchestrator.execute();
            
            // Update with data hash and snapshot
            db.prepare(`
                UPDATE ai_executions SET data_hash = ?, meta_data_snapshot = ? WHERE id = ?
            `).run(dataHash, JSON.stringify(metaData), result.execution_id);
            
            // Update report with data hash
            db.prepare(`
                UPDATE ai_reports SET data_hash = ? WHERE execution_id = ?
            `).run(dataHash, result.execution_id);

            const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(result.execution_id);
            const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(result.execution_id);

            return {
                success: true,
                cached: false,
                execution_id: result.execution_id,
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
                },
                metaData,
                dataHash
            };
        })();

        // Store lock and ensure cleanup
        analysisLocks.set(dataHash, analysisPromise);
        try {
            return await analysisPromise;
        } finally {
            analysisLocks.delete(dataHash);
        }
    }

    static async getAnalysisByExecutionId(executionId) {
        const execution = db.prepare('SELECT * FROM ai_executions WHERE id = ?').get(executionId);
        if (!execution) return null;

        const report = db.prepare('SELECT * FROM ai_reports WHERE execution_id = ?').get(executionId);
        const agentResults = db.prepare('SELECT * FROM agent_results WHERE execution_id = ? ORDER BY agent_id').all(executionId);

        return {
            execution,
            report: report ? {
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
            } : null
        };
    }

    static async getLatestAnalysisForContext(accountId, period) {
        const metaCred = getActiveCredential();
        if (!metaCred) return null;

        return db.prepare(`
            SELECT e.*, r.html_content, r.executive_summary, r.full_report_json
            FROM ai_executions e
            JOIN ai_reports r ON r.execution_id = e.id
            WHERE e.account_id = ? AND e.period = ? AND e.status = 'completed'
            ORDER BY e.completed_at DESC
            LIMIT 1
        `).get(accountId, period);
    }
}

// ============================================
// Endpoints - Central Analysis (Dashboard, Chat, Reports)
// ============================================

// GET /api/ai/analysis - Get or generate analysis for account/period (used by Dashboard)
app.get('/api/ai/analysis', async (req, res) => {
    const { account_id, period } = req.query;
    
    const metaCred = getActiveCredential();
    const nvidiaCred = getActiveNvidiaCredential();
    
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial Meta ativa' });
    }
    if (!nvidiaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial NVIDIA ativa', code: 'NO_NVIDIA' });
    }
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    const analysisPeriod = period || 'maximum';

    try {
        const result = await ADVisionAnalysisService.getOrCreateAnalysis(
            metaCred.id,
            account_id,
            analysisPeriod,
            metaCred.id,
            nvidiaCred.id
        );

        res.json({
            success: true,
            ...result,
            // For dashboard UI
            status: result.cached ? 'cached' : 'generated',
            message: result.cached ? 'Análise recuperada do cache' : 'Nova análise gerada'
        });
    } catch (error) {
        console.error('Analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Erro ao processar análise',
            details: error.message
        });
    }
});

// POST /api/ai/analysis/refresh - Force new analysis (manual refresh)
app.post('/api/ai/analysis/refresh', async (req, res) => {
    const { account_id, period } = req.body;
    
    const metaCred = getActiveCredential();
    const nvidiaCred = getActiveNvidiaCredential();
    
    if (!metaCred || !nvidiaCred) {
        return res.status(401).json({ success: false, error: 'Credenciais não configuradas' });
    }
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    try {
        const result = await ADVisionAnalysisService.getOrCreateAnalysis(
            metaCred.id,
            account_id,
            period || 'maximum',
            metaCred.id,
            nvidiaCred.id,
            true // forceNew = true
        );

        res.json({ success: true, ...result, message: 'Análise atualizada com sucesso' });
    } catch (error) {
        console.error('Refresh analysis error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/ai/analysis/status - Check analysis status for account/period
app.get('/api/ai/analysis/status', async (req, res) => {
    const { account_id, period } = req.query;
    const metaCred = getActiveCredential();
    
    if (!metaCred || !account_id) {
        return res.json({ success: true, has_analysis: false, status: 'no_credentials' });
    }

    const analysis = await ADVisionAnalysisService.getLatestAnalysisForContext(account_id, period || 'maximum');
    
    if (analysis) {
        res.json({
            success: true,
            has_analysis: true,
            status: 'completed',
            execution_id: analysis.id,
            completed_at: analysis.completed_at,
            period: analysis.period,
            executive_summary: analysis.executive_summary
        });
    } else {
        // Check if there's a running/pending execution
        const pending = db.prepare(`
            SELECT id, status, started_at FROM ai_executions 
            WHERE user_account_id = ? AND account_id = ? AND period = ? AND status IN ('pending', 'running')
            ORDER BY started_at DESC LIMIT 1
        `).get(metaCred.id, account_id, period || 'maximum');

        if (pending) {
            res.json({ success: true, has_analysis: false, status: 'processing', execution_id: pending.id, started_at: pending.started_at });
        } else {
            res.json({ success: true, has_analysis: false, status: 'none' });
        }
    }
});

// ============================================
// Endpoints - Chat IA (Context-aware conversations)
// ============================================

// POST /api/ai/chat/sessions - Create new chat session linked to analysis
app.post('/api/ai/chat/sessions', async (req, res) => {
    const { account_id, period, analysis_execution_id } = req.body;
    
    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    const metaCred = getActiveCredential();
    if (!metaCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }

    const analysisPeriod = period || 'maximum';
    let linkedExecutionId = analysis_execution_id;

    // If no execution_id provided, try to find existing analysis for context
    if (!linkedExecutionId) {
        const existing = await ADVisionAnalysisService.getLatestAnalysisForContext(account_id, analysisPeriod);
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

    const stmt = db.prepare(`
        INSERT INTO chat_sessions (user_account_id, account_id, period, analysis_execution_id, title)
        VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(metaCred.id, account_id, analysisPeriod, linkedExecutionId, title);

    // If we have a linked analysis, add system message with context
    if (linkedExecutionId) {
        const analysisData = await ADVisionAnalysisService.getAnalysisByExecutionId(linkedExecutionId);
        if (analysisData?.report) {
            const report = analysisData.report.full_report_json;
            const contextMsg = `[CONTEXTO DA ANÁLISE]
Conta: ${report.account_name}
Período: ${report.period}
Resumo: ${report.executive_summary}
Principais KPIs: ${JSON.stringify(report.kpis_highlight)}

Análise disponível para referência. Responda perguntas do usuário baseando-se neste contexto.`;

            db.prepare(`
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
app.get('/api/ai/chat/sessions', (req, res) => {
    const { account_id } = req.query;
    const metaCred = getActiveCredential();
    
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

    const sessions = db.prepare(query).all(...params);

    // Add last message preview
    const sessionsWithPreview = sessions.map(s => {
        const lastMsg = db.prepare(`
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
app.get('/api/ai/chat/sessions/:id/messages', (req, res) => {
    const sessionId = req.params.id;
    
    const messages = db.prepare(`
        SELECT id, role, content, created_at, tokens_used, cost_usd
        FROM chat_messages 
        WHERE session_id = ? AND role != 'system'
        ORDER BY created_at ASC
    `).all(sessionId);

    res.json({ success: true, messages });
});

// DELETE /api/ai/chat/sessions/:id - Delete chat session
app.delete('/api/ai/chat/sessions/:id', (req, res) => {
    const sessionId = req.params.id;
    
    const result = db.prepare('DELETE FROM chat_sessions WHERE id = ?').run(sessionId);
    
    if (result.changes === 0) {
        return res.status(404).json({ success: false, error: 'Sessão não encontrada' });
    }
    
    res.json({ success: true, message: 'Conversa excluída' });
});

// POST /api/ai/chat/sessions/:id/messages - Send message and get AI response
app.post('/api/ai/chat/sessions/:id/messages', async (req, res) => {
    const sessionId = req.params.id;
    const { message } = req.body;
    
    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, error: 'Mensagem vazia' });
    }

    const session = db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(sessionId);
    if (!session) {
        return res.status(404).json({ success: false, error: 'Sessão não encontrada' });
    }

    const metaCred = getActiveCredential();
    const nvidiaCred = getActiveNvidiaCredential();
    
    if (!nvidiaCred) {
        return res.status(401).json({ success: false, error: 'NVIDIA não configurada', code: 'NO_NVIDIA' });
    }

    // Save user message
    db.prepare(`
        INSERT INTO chat_messages (session_id, role, content, analysis_context_id)
        VALUES (?, 'user', ?, ?)
    `).run(sessionId, message, session.analysis_execution_id);

    // Update session timestamp
    db.prepare('UPDATE chat_sessions SET updated_at = datetime(\'now\') WHERE id = ?').run(sessionId);

    // Build context for AI
    let context = '';
    let systemPrompt = `Você é o assistente ADVision AI, especialista em tráfego pago e Meta Ads.
Você tem acesso a uma análise completa da conta de anúncios do usuário.
Responda em português brasileiro, seja direto, consultivo e orientado a dados.
Use os dados da análise como base para suas respostas.`;

    if (session.analysis_execution_id) {
        const analysisData = await ADVisionAnalysisService.getAnalysisByExecutionId(session.analysis_execution_id);
        if (analysisData?.report) {
            const report = analysisData.report.full_report_json;
            // Handle both full report structure (with sections/kpis_highlight) and minimal structure
            const executiveSummary = report.executive_summary || 'Não disponível';
            const kpis = report.kpis_highlight || {};
            const sections = report.sections || [];
            
            context = `\n\n[ANÁLISE DE REFERÊNCIA - ${report.account_name || 'Conta'} - ${report.period || session.period}]
Resumo Executivo: ${executiveSummary}
KPIs Principais: ${JSON.stringify(kpis)}

Seções da Análise:
${sections.length > 0 
    ? sections.map(s => `${s.title}: ${s.content?.substring(0, 500)}...`).join('\n')
    : report.html_content ? 'Relatório HTML completo disponível (seções não estruturadas)' : 'N/A'}`;
        }
    }

    // Get recent conversation history
    const history = db.prepare(`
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
        db.prepare(`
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

// Webhook verification
app.get('/webhook', (req, res) => {
    // Token FIXO via env — regenerar em cada restart quebrava a verificação da Meta
    const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN;
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    
    if (mode && token) {
        if (mode === 'subscribe' && VERIFY_TOKEN && token === VERIFY_TOKEN) {
            console.log('Webhook verificado com sucesso!');
            res.status(200).send(challenge);
        } else {
            res.status(403).send('Forbidden');
        }
    } else {
        res.status(200).send('Webhook endpoint ativo');
    }
});

// ============================================
// Migração de secrets legados (plaintext -> AES-256-GCM)
// ============================================
if (hasEncryptionKey()) {
    const { meta, nvidia } = encryptLegacySecrets(db);
    if (meta || nvidia) {
        console.log(`🔒 Secrets legados criptografados at-rest: ${meta} Meta, ${nvidia} NVIDIA`);
    }
} else {
    console.warn('⚠️  MASTER_ENCRYPTION_KEY não configurada — secrets ficarão em plaintext no banco.');
    console.warn('    Configure o .env (ver .env.example) e reinicie para criptografar automaticamente.');
}

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
    console.log(`Endpoint de credenciais: POST /webhook/meta-credentials`);
    console.log(`Endpoint de verificação: GET /api/credentials`);
    console.log(`Meta Graph API: ${GRAPH_API_BASE}`);
    console.log(`Database: ${DB_PATH}`);
    console.log(`Auth JWT: ${process.env.JWT_SECRET ? 'ATIVO' : '❌ JWT_SECRET ausente — /api retornará 503'}`);
    console.log(`Crypto at-rest: ${hasEncryptionKey() ? 'ATIVA (AES-256-GCM)' : '⚠️ inativa'}`);
    console.log(`Webhook verify token: ${process.env.META_WEBHOOK_VERIFY_TOKEN ? 'fixo via env ✔' : '❌ META_WEBHOOK_VERIFY_TOKEN ausente'}`);
});

module.exports = app;