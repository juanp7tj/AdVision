/**
 * Migration Runner — aplica migrações versionadas em ordem.
 * Tabela de controle: schema_migrations(version, applied_at, checksum)
 * Uso: node backend/src/database/migrate.js [--rollback N]
 */

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { getDb, exec, prepare, transaction, tableExists } from './connection.js';
import config from '../config/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIGRATIONS_DIR = path.resolve(__dirname, '..', '..', '..', 'database', 'migrations');

function ensureMigrationsTable() {
    exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version TEXT PRIMARY KEY,
            applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            checksum TEXT NOT NULL
        );
    `);
}

function getAppliedMigrations() {
    return prepare('SELECT version, checksum FROM schema_migrations ORDER BY applied_at').all()
        .reduce((acc, row) => { acc[row.version] = row.checksum; return acc; }, {});
}

function getMigrationFiles() {
    return fs.readdirSync(MIGRATIONS_DIR)
        .filter(f => f.endsWith('.js'))
        .sort();
}

function loadMigration(file) {
    const migrationPath = path.join(MIGRATIONS_DIR, file);
    // ES modules: dynamic import
    return import('file://' + migrationPath);
}

function computeChecksum(content) {
    return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
}

async function runMigrations(options = {}) {
    const { rollbackTo = null } = options;
    ensureMigrationsTable();

    const applied = getAppliedMigrations();
    const files = getMigrationFiles();

    if (rollbackTo) {
        // Rollback: remove migrações após a versão alvo (em ordem reversa)
        const toRollback = files
            .filter(f => f > rollbackTo && applied[f])
            .sort((a, b) => b.localeCompare(a));

        for (const file of toRollback) {
            const mod = await loadMigration(file);
            if (mod.down) {
                console.log(`⏪ Rolling back ${file}...`);
                transaction(() => {
                    mod.down(getDb());
                    prepare('DELETE FROM schema_migrations WHERE version = ?').run(file);
                });
                console.log(`✔ Rolled back ${file}`);
            } else {
                console.warn(`⚠ ${file} não tem função down() — pulando rollback`);
            }
        }
        return;
    }

    // Aplicar migrações pendentes
    for (const file of files) {
        if (applied[file]) {
            // Verificar checksum para detectar alterações
            const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
            const checksum = computeChecksum(content);
            if (applied[file] !== checksum) {
                console.warn(`⚠ ${file}: checksum divergente (já aplicado: ${applied[file]}, atual: ${checksum})`);
            }
            continue;
        }

        console.log(`⬆ Applying ${file}...`);
        const mod = await loadMigration(file);
        const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
        const checksum = computeChecksum(content);

        transaction(() => {
            mod.up(getDb());
            prepare('INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)').run(file, checksum);
        });
        console.log(`✔ Applied ${file}`);
    }

    console.log('Migrações concluídas.');
}

// CLI
const args = process.argv.slice(2);
const rollbackArg = args.find(a => a.startsWith('--rollback'));
const rollbackTo = rollbackArg ? rollbackArg.split('=')[1] || args[args.indexOf(rollbackArg) + 1] : null;

runMigrations({ rollbackTo }).catch(err => {
    console.error('Erro nas migrações:', err);
    process.exit(1);
});

export { runMigrations, ensureMigrationsTable };