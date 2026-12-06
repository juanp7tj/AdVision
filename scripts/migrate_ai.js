const Database = require('better-sqlite3');
const path = require('path');
const DB_PATH = path.join(__dirname, 'advision.db');
const db = new Database(DB_PATH);

console.log('Running AI migration...');

// NVIDIA Credentials table
db.exec(`
    CREATE TABLE IF NOT EXISTS nvidia_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        api_key TEXT NOT NULL,
        model TEXT DEFAULT 'meta/llama-3.1-70b-instruct',
        is_active INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// AI Executions table - tracks each orchestration run
db.exec(`
    CREATE TABLE IF NOT EXISTS ai_executions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_account_id TEXT NOT NULL,
        meta_credential_id INTEGER NOT NULL,
        nvidia_credential_id INTEGER NOT NULL,
        period TEXT NOT NULL,
        status TEXT DEFAULT 'pending', -- pending, running, completed, failed
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME,
        error_message TEXT,
        total_cost_usd REAL DEFAULT 0,
        total_tokens INTEGER DEFAULT 0,
        FOREIGN KEY (meta_credential_id) REFERENCES credentials(id),
        FOREIGN KEY (nvidia_credential_id) REFERENCES nvidia_credentials(id)
    );
`);

// Agent Results table - stores each agent's output
db.exec(`
    CREATE TABLE IF NOT EXISTS agent_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        execution_id INTEGER NOT NULL,
        agent_id TEXT NOT NULL, -- '01_metrics', '02_campaigns', '03_trends', '04_strategist', '05_auditor', '06_writer'
        agent_name TEXT NOT NULL,
        input_hash TEXT, -- hash of input data for caching
        output_json TEXT NOT NULL, -- structured JSON output
        tokens_used INTEGER DEFAULT 0,
        cost_usd REAL DEFAULT 0,
        latency_ms INTEGER DEFAULT 0,
        status TEXT DEFAULT 'success', -- success, failed, partial
        error_message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
    );
`);

// AI Reports table - final compiled reports
db.exec(`
    CREATE TABLE IF NOT EXISTS ai_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        execution_id INTEGER NOT NULL,
        user_account_id TEXT NOT NULL,
        title TEXT NOT NULL,
        executive_summary TEXT,
        full_report_json TEXT NOT NULL, -- complete structured report
        html_content TEXT, -- rendered HTML for display
        period TEXT NOT NULL,
        status TEXT DEFAULT 'draft', -- draft, final, archived
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
    );
`);

// Indexes for performance
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_account ON ai_executions(user_account_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_status ON ai_executions(status);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_execution ON agent_results(execution_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_agent ON agent_results(agent_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_execution ON ai_reports(execution_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_account ON ai_reports(user_account_id);`);

console.log('Migration completed successfully!');

// Verify tables
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('\nAll tables:', tables.map(t => t.name));

for (const t of tables) {
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(t.name);
  console.log('\n--- ' + t.name + ' ---');
  console.log(schema.sql);
}