/**
 * Migration 002: AI tables - ai_executions, ai_reports, agent_results
 * Schema fiel ao DB real (advision.db)
 */

export const up = (db) => {
    // ai_executions table (matching real schema)
    db.exec(`
        CREATE TABLE IF NOT EXISTS ai_executions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_account_id TEXT NOT NULL,
            meta_credential_id INTEGER NOT NULL,
            nvidia_credential_id INTEGER NOT NULL,
            account_id TEXT NOT NULL,
            period TEXT NOT NULL,
            status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
            started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            completed_at DATETIME,
            error_message TEXT,
            total_cost_usd REAL DEFAULT 0,
            total_tokens INTEGER DEFAULT 0
        );
    `);

    // ai_reports table (matching real schema)
    db.exec(`
        CREATE TABLE IF NOT EXISTS ai_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            execution_id INTEGER NOT NULL,
            user_account_id TEXT NOT NULL,
            title TEXT,
            executive_summary TEXT,
            full_report_json TEXT NOT NULL,
            html_content TEXT,
            period TEXT NOT NULL,
            status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'final', 'error')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
        );
    `);

    // agent_results table (matching real schema)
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
            status TEXT DEFAULT 'success' CHECK (status IN ('success', 'failed', 'partial')),
            error_message TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (execution_id) REFERENCES ai_executions(id)
        );
    `);

    // Indexes
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_user_account ON ai_executions (user_account_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_account_period ON ai_executions (account_id, period);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_status ON ai_executions (status);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_execution ON ai_reports (execution_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_user_status ON ai_reports (user_account_id, status);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_execution ON agent_results (execution_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_agent_results_agent ON agent_results (agent_id);`);
};

export const down = (db) => {
    db.exec(`DROP TABLE IF EXISTS agent_results;`);
    db.exec(`DROP TABLE IF EXISTS ai_reports;`);
    db.exec(`DROP TABLE IF EXISTS ai_executions;`);
};