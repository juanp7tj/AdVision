/**
 * Migração de segurança (Fase 02):
 * - Cria tabela users (bootstrap admin/viewer)
 * - Adiciona user_id às tabelas de dados (base para isolamento por usuário)
 * Idempotente — pode rodar múltiplas vezes.
 */

const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'advision.db');
const db = new Database(DB_PATH);

console.log(`Migração de segurança em: ${DB_PATH}`);

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'viewer')),
        active_credential_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);
console.log('✔ tabela users garantida');

const targets = ['credentials', 'nvidia_credentials', 'ai_executions', 'chat_sessions', 'ai_reports'];
for (const table of targets) {
    const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!exists) {
        console.log(`- tabela ${table} não existe ainda; coluna user_id será criada quando ela for criada`);
        continue;
    }
    try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN user_id INTEGER REFERENCES users(id);`);
        console.log(`✔ ${table}.user_id adicionada`);
    } catch (e) {
        if (String(e.message).includes('duplicate column')) {
            console.log(`- ${table}.user_id já existe`);
        } else {
            throw e;
        }
    }
}

db.exec(`CREATE INDEX IF NOT EXISTS idx_credentials_user ON credentials(user_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_nvidia_credentials_user ON nvidia_credentials(user_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_user ON ai_executions(user_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);`);
console.log('✔ índices user_id garantidos');

db.close();
console.log('Migração de segurança concluída.');
