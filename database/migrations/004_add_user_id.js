/**
 * Migração 004 — Adiciona user_id às tabelas existentes (Fase 02)
 * Idempotente: verifica existência antes de alterar.
 */

export function up(db) {
    const tables = [
        'credentials',
        'nvidia_credentials',
        'ai_executions',
        'chat_sessions',
        'ai_reports'
    ];

    for (const table of tables) {
        const cols = db.prepare(`PRAGMA table_info(${table})`).all();
        const hasUserId = cols.some(c => c.name === 'user_id');
        if (!hasUserId) {
            db.exec(`ALTER TABLE ${table} ADD COLUMN user_id INTEGER REFERENCES users(id);`);
        }
    }

    // Índices
    db.exec(`CREATE INDEX IF NOT EXISTS idx_credentials_user ON credentials(user_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_nvidia_credentials_user ON nvidia_credentials(user_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_user ON ai_executions(user_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_user ON ai_reports(user_id);`);
}

export function down(db) {
    // Remover índices
    db.exec(`DROP INDEX IF EXISTS idx_ai_reports_user;`);
    db.exec(`DROP INDEX IF EXISTS idx_chat_sessions_user;`);
    db.exec(`DROP INDEX IF EXISTS idx_ai_executions_user;`);
    db.exec(`DROP INDEX IF EXISTS idx_nvidia_credentials_user;`);
    db.exec(`DROP INDEX IF EXISTS idx_credentials_user;`);

    // SQLite não suporta DROP COLUMN direto em versões antigas
    // Recriação de tabelas seria necessária para rollback real
    // Por simplicidade, apenas avisamos:
    console.warn('Rollback de user_id requer recriação de tabelas — não implementado automaticamente.');
}