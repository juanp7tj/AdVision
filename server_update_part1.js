const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');

// Part 1: Add NVIDIA constants and database initialization after existing DB init
const oldDBInit = `// Initialize SQLite Database
const db = new Database(DB_PATH);
db.exec(\`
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
\`);

// Migration: add new columns if they don't exist
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN expires_at INTEGER;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN scopes TEXT;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN token_type TEXT;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN is_valid INTEGER DEFAULT 0;\`);
} catch (e) {}

`;

const newDBInit = `// Initialize SQLite Database
const db = new Database(DB_PATH);
db.exec(\`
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
\`);

// Migration: add new columns if they don't exist
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN expires_at INTEGER;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN scopes TEXT;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN token_type TEXT;\`);
} catch (e) {}
try {
    db.exec(\`ALTER TABLE credentials ADD COLUMN is_valid INTEGER DEFAULT 0;\`);
} catch (e) {}

// NVIDIA API Configuration
const NVIDIA_API_BASE = 'https://integrate.api.nvidia.com/v1';

// Initialize AI tables
db.exec(\`
    CREATE TABLE IF NOT EXISTS nvidia_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        api_key TEXT NOT NULL,
        model TEXT DEFAULT 'meta/llama-3.1-70b-instruct',
        is_active INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
\`);

db.exec(\`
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
\`);

db.exec(\`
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
\`);

db.exec(\`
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
\`);

// Indexes for AI tables
db.exec(\`CREATE INDEX IF NOT EXISTS idx_ai_executions_account ON ai_executions(user_account_id);\`);
db.exec(\`CREATE INDEX IF NOT EXISTS idx_ai_executions_status ON ai_executions(status);\`);
db.exec(\`CREATE INDEX IF NOT EXISTS idx_agent_results_execution ON agent_results(execution_id);\`);
db.exec(\`CREATE INDEX IF NOT EXISTS idx_agent_results_agent ON agent_results(agent_id);\`);
db.exec(\`CREATE INDEX IF NOT EXISTS idx_ai_reports_execution ON ai_reports(execution_id);\`);
db.exec(\`CREATE INDEX IF NOT EXISTS idx_ai_reports_account ON ai_reports(user_account_id);\`);

`;

content = content.replace(oldDBInit, newDBInit);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', content);
console.log('Part 1 done!');