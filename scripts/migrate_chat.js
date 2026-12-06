const Database = require('better-sqlite3');
const db = new Database('C:\\Users\\juanp\\Documents\\projeto-7\\advision.db');

console.log('=== Running Chat & Central Analysis Migration ===\n');

// 1. Add data_hash and analysis_version to ai_executions
try {
    db.prepare("ALTER TABLE ai_executions ADD COLUMN data_hash TEXT").run();
    console.log('✓ Added data_hash to ai_executions');
} catch (e) {
    if (!e.message.includes('duplicate column')) console.error('data_hash:', e.message);
    else console.log('○ data_hash already exists');
}

try {
    db.prepare("ALTER TABLE ai_executions ADD COLUMN analysis_version INTEGER DEFAULT 1").run();
    console.log('✓ Added analysis_version to ai_executions');
} catch (e) {
    if (!e.message.includes('duplicate column')) console.error('analysis_version:', e.message);
    else console.log('○ analysis_version already exists');
}

try {
    db.prepare("ALTER TABLE ai_executions ADD COLUMN meta_data_snapshot TEXT").run();
    console.log('✓ Added meta_data_snapshot to ai_executions');
} catch (e) {
    if (!e.message.includes('duplicate column')) console.error('meta_data_snapshot:', e.message);
    else console.log('○ meta_data_snapshot already exists');
}

// 2. Add data_hash to ai_reports
try {
    db.prepare("ALTER TABLE ai_reports ADD COLUMN data_hash TEXT").run();
    console.log('✓ Added data_hash to ai_reports');
} catch (e) {
    if (!e.message.includes('duplicate column')) console.error('data_hash:', e.message);
    else console.log('○ data_hash already exists');
}

// 3. Create chat_sessions table
try {
    db.prepare(`
        CREATE TABLE chat_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_account_id TEXT NOT NULL,
            account_id TEXT NOT NULL,
            period TEXT NOT NULL,
            analysis_execution_id INTEGER,
            title TEXT DEFAULT 'Nova Conversa',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (analysis_execution_id) REFERENCES ai_executions(id)
        )
    `).run();
    console.log('✓ Created chat_sessions table');
} catch (e) {
    if (!e.message.includes('already exists')) console.error('chat_sessions:', e.message);
    else console.log('○ chat_sessions already exists');
}

// 4. Create chat_messages table
try {
    db.prepare(`
        CREATE TABLE chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            role TEXT NOT NULL, -- 'user' | 'assistant' | 'system'
            content TEXT NOT NULL,
            analysis_context_id INTEGER, -- reference to ai_executions for context
            tokens_used INTEGER DEFAULT 0,
            cost_usd REAL DEFAULT 0,
            latency_ms INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
            FOREIGN KEY (analysis_context_id) REFERENCES ai_executions(id)
        )
    `).run();
    console.log('✓ Created chat_messages table');
} catch (e) {
    if (!e.message.includes('already exists')) console.error('chat_messages:', e.message);
    else console.log('○ chat_messages already exists');
}

// 5. Create indexes
const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_ai_executions_account_period ON ai_executions(user_account_id, period)',
    'CREATE INDEX IF NOT EXISTS idx_ai_executions_data_hash ON ai_executions(data_hash)',
    'CREATE INDEX IF NOT EXISTS idx_chat_sessions_account ON chat_sessions(account_id)',
    'CREATE INDEX IF NOT EXISTS idx_chat_sessions_analysis ON chat_sessions(analysis_execution_id)',
    'CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id)',
    'CREATE INDEX IF NOT EXISTS idx_chat_messages_context ON chat_messages(analysis_context_id)'
];

indexes.forEach(sql => {
    try {
        db.prepare(sql).run();
        console.log('✓ Index created');
    } catch (e) {
        console.error('Index error:', e.message);
    }
});

console.log('\n=== Migration Complete ===');