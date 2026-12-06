/**
 * Migração 005 — Adiciona organization_id (prep Fase 08 multi-tenant)
 * Idempotente: verifica existência antes de alterar.
 */

export function up(db) {
    // Tabela organizations
    db.exec(`
        CREATE TABLE IF NOT EXISTS organizations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slug TEXT UNIQUE NOT NULL,
            plan_id INTEGER REFERENCES plans(id),
            settings TEXT DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Tabela organization_members
    db.exec(`
        CREATE TABLE IF NOT EXISTS organization_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            organization_id INTEGER NOT NULL REFERENCES organizations(id),
            user_id INTEGER NOT NULL REFERENCES users(id),
            role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
            invited_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            accepted_at DATETIME,
            UNIQUE(organization_id, user_id)
        );
    `);

    // Tabela plans (limites por plano)
    db.exec(`
        CREATE TABLE IF NOT EXISTS plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            slug TEXT NOT NULL UNIQUE,
            max_accounts INTEGER DEFAULT 5,
            max_ai_executions_month INTEGER DEFAULT 100,
            max_chat_messages_month INTEGER DEFAULT 1000,
            price_usd_monthly REAL DEFAULT 0,
            features TEXT DEFAULT '[]',
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Inserir planos padrão
    db.prepare(`
        INSERT OR IGNORE INTO plans (name, slug, max_accounts, max_ai_executions_month, max_chat_messages_month, price_usd_monthly, features)
        VALUES
            ('Free', 'free', 2, 20, 100, 0, '["dashboard","basic_reports"]'),
            ('Pro', 'pro', 10, 200, 1000, 49, '["dashboard","advanced_reports","chat","export_pdf","alerts"]'),
            ('Enterprise', 'enterprise', 50, 1000, 5000, 199, '["dashboard","advanced_reports","chat","export_pdf","export_xlsx","alerts","sso","custom_agents","api_access"]')
    `).run();

    // Adicionar organization_id às tabelas de dados
    const dataTables = [
        'credentials',
        'nvidia_credentials',
        'ai_executions',
        'chat_sessions',
        'ai_reports'
    ];

    for (const table of dataTables) {
        const cols = db.prepare(`PRAGMA table_info(${table})`).all();
        const hasOrgId = cols.some(c => c.name === 'organization_id');
        if (!hasOrgId) {
            db.exec(`ALTER TABLE ${table} ADD COLUMN organization_id INTEGER REFERENCES organizations(id);`);
        }
    }

    // Adicionar organization_id em users (owner da org)
    const userCols = db.prepare(`PRAGMA table_info(users)`).all();
    if (!userCols.some(c => c.name === 'organization_id')) {
        db.exec(`ALTER TABLE users ADD COLUMN organization_id INTEGER REFERENCES organizations(id);`);
    }

    // Índices compostos para multi-tenant
    db.exec(`CREATE INDEX IF NOT EXISTS idx_credentials_org ON credentials(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_nvidia_credentials_org ON nvidia_credentials(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_executions_org ON ai_executions(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_sessions_org ON chat_sessions(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_reports_org ON ai_reports(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_org_members_org ON organization_members(organization_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members(user_id);`);
}

export function down(db) {
    // Índices
    db.exec(`DROP INDEX IF EXISTS idx_org_members_user;`);
    db.exec(`DROP INDEX IF EXISTS idx_org_members_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_users_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_ai_reports_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_chat_sessions_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_ai_executions_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_nvidia_credentials_org;`);
    db.exec(`DROP INDEX IF EXISTS idx_credentials_org;`);

    // Tabelas
    db.exec(`DROP TABLE IF EXISTS organization_members;`);
    db.exec(`DROP TABLE IF EXISTS organizations;`);
    db.exec(`DROP TABLE IF EXISTS plans;`);

    // organization_id nas tabelas de dados — SQLite não suporta DROP COLUMN facilmente
    console.warn('Rollback de organization_id requer recriação de tabelas — não implementado automaticamente.');
}