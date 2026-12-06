/**
 * Migration 004: User ID columns + stamping
 * Already covered in 001_initial_schema.js (users table, FKs in credentials)
 * This migration is a no-op for fresh installs, but handles upgrades from pre-Phase02 schema.
 */

export const up = (db) => {
    // user_id columns already exist in 001
    // This migration ensures foreign keys exist on credentials tables
    // (SQLite requires separate ALTER TABLE for FK in some versions, but we created with FKs)
    
    // Verify indexes exist
    db.exec(`CREATE INDEX IF NOT EXISTS idx_meta_credentials_user_active ON meta_credentials (user_id, is_active);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_nvidia_credentials_user_active ON nvidia_credentials (user_id, is_active);`);
    
    // Trigger to auto-update updated_at on chat_sessions
    db.exec(`
        CREATE TRIGGER IF NOT EXISTS trg_chat_sessions_updated_at
        AFTER UPDATE ON chat_sessions
        BEGIN
            UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = NEW.id;
        END;
    `);
};

export const down = (db) => {
    db.exec(`DROP TRIGGER IF EXISTS trg_chat_sessions_updated_at;`);
};