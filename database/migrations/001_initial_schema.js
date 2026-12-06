/**
 * Migration 001: Initial schema - core tables from live database
 * Schema fiel ao DB real (advision.db)
 */

export const up = (db) => {
    // users table (from Phase 02)
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // meta_credentials table
    db.exec(`
        CREATE TABLE IF NOT EXISTS meta_credentials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            access_token TEXT NOT NULL,
            token_type TEXT,
            expires_in INTEGER,
            is_active INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `);

    // nvidia_credentials table
    db.exec(`
        CREATE TABLE IF NOT EXISTS nvidia_credentials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            api_key TEXT NOT NULL,
            api_id TEXT,
            model TEXT DEFAULT 'nvidia/nemotron-3-ultra-550b-a55b',
            is_active INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `);

    // user_preferences table (for selected account)
    db.exec(`
        CREATE TABLE IF NOT EXISTS user_preferences (
            user_id INTEGER NOT NULL,
            key TEXT NOT NULL,
            value TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, key),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `);

    // Indexes
    db.exec(`CREATE INDEX IF NOT EXISTS idx_meta_credentials_user_active ON meta_credentials (user_id, is_active);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_nvidia_credentials_user_active ON nvidia_credentials (user_id, is_active);`);
};

export const down = (db) => {
    db.exec(`DROP TABLE IF EXISTS user_preferences;`);
    db.exec(`DROP TABLE IF EXISTS nvidia_credentials;`);
    db.exec(`DROP TABLE IF EXISTS meta_credentials;`);
    db.exec(`DROP TABLE IF EXISTS users;`);
};