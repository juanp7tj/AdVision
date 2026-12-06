/**
 * Migration 003: Chat tables - chat_sessions, chat_messages
 * Schema fiel ao DB real (advision.db) - criado via migrate_chat.js
 */

export const up = (db) => {
    // chat_sessions table
    db.exec(`
        CREATE TABLE IF NOT EXISTS chat_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_account_id TEXT NOT NULL,
            account_id TEXT NOT NULL,
            period TEXT NOT NULL,
            analysis_execution_id INTEGER,
            title TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // chat_messages table
    db.exec(`
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
            content TEXT NOT NULL,
            analysis_context_id INTEGER,
            tokens_used INTEGER DEFAULT 0,
            cost_usd REAL DEFAULT 0,
            latency_ms INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES chat_sessions(id)
        );
    `);

    // Indexes
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_account ON chat_sessions (user_account_id, account_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_sessions_execution ON chat_sessions (analysis_execution_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages (session_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_messages_context ON chat_messages (analysis_context_id);`);
};

export const down = (db) => {
    db.exec(`DROP TABLE IF EXISTS chat_messages;`);
    db.exec(`DROP TABLE IF EXISTS chat_sessions;`);
};