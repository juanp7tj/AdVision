/**
 * Criptografia AES-256-GCM para secrets at-rest (tokens Meta, API keys NVIDIA).
 *
 * Formato armazenado:  enc:v1:<iv_b64>:<tag_b64>:<cipher_b64>
 * - Valores sem o prefixo são tratados como plaintext legado (retornados como estão).
 * - A chave vem de MASTER_ENCRYPTION_KEY (base64 de 32 bytes, ou passphrase derivada).
 * - Sem chave configurada: encrypt retorna o valor intacto (modo compatibilidade,
 *   com aviso no boot) para não quebrar o app antes da configuração do .env.
 */

const crypto = require('crypto');

const ALGO = 'aes-256-gcm';
const PREFIX = 'enc:v1:';

function getKey() {
    const raw = process.env.MASTER_ENCRYPTION_KEY;
    if (!raw) return null;

    let buf;
    try {
        buf = Buffer.from(raw, 'base64');
    } catch {
        buf = Buffer.alloc(0);
    }
    if (buf.length !== 32) {
        // Passphrase arbitrária -> deriva 32 bytes determinísticos
        buf = crypto.createHash('sha256').update(raw).digest();
    }
    return buf;
}

function hasEncryptionKey() {
    return getKey() !== null;
}

function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(PREFIX);
}

/**
 * Criptografa um secret. Idempotente (valores já criptografados passam intactos).
 * Sem MASTER_ENCRYPTION_KEY configurada, retorna o plaintext (modo compatibilidade).
 */
function encryptSecret(plain) {
    if (plain === null || plain === undefined || plain === '') return plain;
    if (isEncrypted(plain)) return plain;

    const key = getKey();
    if (!key) return plain;

    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ALGO, key, iv);
    const ciphertext = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/**
 * Descriptografa um secret. Valores sem prefixo (plaintext legado) retornam como estão.
 * Lança erro se o valor está criptografado mas a chave está ausente/incorreta.
 */
function decryptSecret(stored) {
    if (!isEncrypted(stored)) return stored;
    if (stored === null || stored === undefined) return stored;

    const key = getKey();
    if (!key) {
        throw new Error('Valor criptografado no banco, mas MASTER_ENCRYPTION_KEY não está configurada.');
    }

    const parts = stored.split(':');
    if (parts.length !== 5) throw new Error('Formato de valor criptografado inválido.');

    const [, , ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(ALGO, key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const plain = Buffer.concat([
        decipher.update(Buffer.from(dataB64, 'base64')),
        decipher.final()
    ]).toString('utf8');
    return plain;
}

/**
 * Criptografa em lote valores plaintext legados no banco (idempotente).
 * Chamado no boot quando MASTER_ENCRYPTION_KEY está presente.
 */
function encryptLegacySecrets(db) {
    if (!hasEncryptionKey()) return { meta: 0, nvidia: 0 };

    const metaRows = db.prepare('SELECT id, access_token, app_secret FROM credentials').all();
    const updateMeta = db.prepare('UPDATE credentials SET access_token = ?, app_secret = ? WHERE id = ?');
    let meta = 0;
    for (const row of metaRows) {
        if (isEncrypted(row.access_token) && (row.app_secret === null || isEncrypted(row.app_secret))) continue;
        updateMeta.run(
            isEncrypted(row.access_token) ? row.access_token : encryptSecret(row.access_token),
            row.app_secret === null ? null : isEncrypted(row.app_secret) ? row.app_secret : encryptSecret(row.app_secret),
            row.id
        );
        meta++;
    }

    const nvRows = db.prepare('SELECT id, api_key FROM nvidia_credentials').all();
    const updateNv = db.prepare('UPDATE nvidia_credentials SET api_key = ? WHERE id = ?');
    let nvidia = 0;
    for (const row of nvRows) {
        if (isEncrypted(row.api_key)) continue;
        updateNv.run(encryptSecret(row.api_key), row.id);
        nvidia++;
    }

    return { meta, nvidia };
}

module.exports = {
    encryptSecret,
    decryptSecret,
    isEncrypted,
    hasEncryptionKey,
    encryptLegacySecrets,
};
