/**
 * Wrapper better-sqlite3 + helpers de transação, migração e credenciais.
 * Singleton — uma conexão por processo.
 * Helpers de credenciais extraídos fielmente de server.js original (linhas 188-278, 437-465).
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import config from '../config/index.js';
import {
    encryptSecret,
    decryptSecret,
    isEncrypted,
    hasEncryptionKey,
    encryptLegacySecrets,
} from '../utils/crypto.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let db = null;

function getDb() {
    if (!db) {
        db = new Database(config.dbPath);
        // Pragmas recomendados para produção
        db.pragma('journal_mode = WAL');
        db.pragma('synchronous = NORMAL');
        db.pragma('foreign_keys = ON');
        db.pragma('busy_timeout = 5000');
    }
    return db;
}

function closeDb() {
    if (db) {
        db.close();
        db = null;
    }
}

/**
 * Executa callback dentro de transação (commit/rollback automático).
 * Retorna o retorno do callback.
 */
function transaction(fn) {
    const database = getDb();
    const tx = database.transaction(fn);
    return tx();
}

/**
 * Helper para preparar statements uma vez (cache interno do better-sqlite3 já faz isso).
 */
function prepare(sql) {
    return getDb().prepare(sql);
}

/**
 * Executa script de migração (multi-statement).
 */
function exec(sql) {
    return getDb().exec(sql);
}

/**
 * Verifica se tabela existe.
 */
function tableExists(name) {
    return !!getDb().prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?"
    ).get(name);
}

/**
 * Verifica se coluna existe na tabela.
 */
function columnExists(table, column) {
    const cols = getDb().prepare(`PRAGMA table_info(${table})`).all();
    return cols.some(c => c.name === column);
}

/**
 * Adiciona coluna se não existir (idempotente).
 */
function addColumnIfNotExists(table, column, definition) {
    if (!columnExists(table, column)) {
        getDb().exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
        return true;
    }
    return false;
}

/**
 * Cria índice se não existir.
 */
function createIndexIfNotExists(name, table, columns) {
    getDb().exec(`CREATE INDEX IF NOT EXISTS ${name} ON ${table} (${columns});`);
}

// ============================================
// Crypto helpers — re-exportados de utils/crypto.js (AES-256-GCM)
// ============================================

export {
    encryptSecret,
    decryptSecret,
    isEncrypted,
    hasEncryptionKey,
    encryptLegacySecrets,
};

// ============================================
// Credential helpers - Meta (from server.js, linhas 188-278)
// ============================================

export function getCredentials(userId = null, database = getDb()) {
    const rows = userId
        ? database.prepare('SELECT * FROM credentials WHERE user_id IS NULL OR user_id = ? ORDER BY received_at DESC').all(userId)
        : database.prepare('SELECT * FROM credentials ORDER BY received_at DESC').all();
    return rows.map(decryptMetaCredRow);
}

export function decryptMetaCredRow(row) {
    if (!row) return row;
    try {
        row.access_token = decryptSecret(row.access_token);
        if (row.app_secret !== null && row.app_secret !== undefined) {
            row.app_secret = decryptSecret(row.app_secret);
        }
    } catch (err) {
        console.error('Falha ao descriptografar credencial', row.id, '-', err.message);
    }
    return row;
}

export function addCredential(cred, userId = null, database = getDb()) {
    const stmt = database.prepare(`
        INSERT INTO credentials (name, access_token, app_id, app_secret, campaign_id, account_id, expires_at, scopes, token_type, is_valid, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
        cred.name,
        encryptSecret(cred.access_token),
        cred.app_id,
        cred.app_secret ? encryptSecret(cred.app_secret) : null,
        cred.campaign_id,
        cred.account_id,
        cred.expires_at || null,
        cred.scopes || null,
        cred.token_type || null,
        cred.is_valid ? 1 : 0,
        userId
    );
    return { id: result.lastInsertRowid, ...cred };
}

export function deleteCredential(id, database = getDb()) {
    const stmt = database.prepare('DELETE FROM credentials WHERE id = ?');
    return stmt.run(id).changes > 0;
}

export function getLatestCredential(database = getDb()) {
    return decryptMetaCredRow(database.prepare('SELECT * FROM credentials ORDER BY received_at DESC LIMIT 1').get());
}

export function getCredentialById(id, database = getDb()) {
    return decryptMetaCredRow(database.prepare('SELECT * FROM credentials WHERE id = ?').get(id));
}

export function getValidCredentials(database = getDb()) {
    return database.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC').all().map(decryptMetaCredRow);
}

export function updateCredential(id, updates, database = getDb()) {
    const fields = [];
    const values = [];
    for (const [key, value] of Object.entries(updates)) {
        fields.push(`${key} = ?`);
        values.push(value);
    }
    if (fields.length === 0) return null;
    values.push(id);
    const stmt = database.prepare(`UPDATE credentials SET ${fields.join(', ')} WHERE id = ?`);
    return stmt.run(...values);
}

export function setActiveCredential(id, database = getDb()) {
    // Mark all as inactive
    database.prepare('UPDATE credentials SET is_valid = 0').run();
    // Mark selected as active
    return database.prepare('UPDATE credentials SET is_valid = 1 WHERE id = ?').run(id);
}

// Get the active access token (from valid credential)
export function getActiveAccessToken(database = getDb()) {
    const cred = decryptMetaCredRow(database.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC LIMIT 1').get());
    return cred?.access_token || null;
}

export function getActiveCredential(database = getDb()) {
    return decryptMetaCredRow(database.prepare('SELECT * FROM credentials WHERE is_valid = 1 ORDER BY received_at DESC LIMIT 1').get());
}

// ============================================
// Credential helpers - NVIDIA (from server.js, linhas 437-465)
// ============================================

export function decryptNvidiaCredRow(row) {
    if (!row) return row;
    try {
        row.api_key = decryptSecret(row.api_key);
    } catch (err) {
        console.error('Falha ao descriptografar credencial NVIDIA', row.id, '-', err.message);
    }
    return row;
}

export function getActiveNvidiaCredential(database = getDb()) {
    return decryptNvidiaCredRow(database.prepare('SELECT * FROM nvidia_credentials WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1').get());
}

export function getNvidiaCredentialById(id, database = getDb()) {
    return decryptNvidiaCredRow(database.prepare('SELECT * FROM nvidia_credentials WHERE id = ?').get(id));
}

export function addNvidiaCredential(cred, userId = null, database = getDb()) {
    // Deactivate all others
    database.prepare('UPDATE nvidia_credentials SET is_active = 0').run();

    const stmt = database.prepare(`
        INSERT INTO nvidia_credentials (name, api_key, api_id, model, is_active, user_id)
        VALUES (?, ?, ?, ?, 1, ?)
    `);
    const result = stmt.run(cred.name, encryptSecret(cred.api_key), cred.api_id || null, cred.model || 'nvidia/nemotron-3-ultra-550b-a55b', userId);
    return { id: result.lastInsertRowid, ...cred, is_active: 1 };
}

export {
    getDb,
    closeDb,
    transaction,
    prepare,
    exec,
    tableExists,
    columnExists,
    addColumnIfNotExists,
    createIndexIfNotExists,
};
