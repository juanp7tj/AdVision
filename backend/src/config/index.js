/**
 * Configuração centralizada — validação de env + constantes.
 * Carregado uma vez no boot; falha rápido se variáveis obrigatórias faltam.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function requireEnv(name, validator = String) {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
    }
    return validator(value);
}

function optionalEnv(name, defaultValue, validator = String) {
    const value = process.env[name];
    if (value === undefined || value === '') return defaultValue;
    return validator(value);
}

const config = {
    // Servidor
    port: optionalEnv('PORT', 3000, Number),
    nodeEnv: optionalEnv('NODE_ENV', 'development'),

    // Webhook Meta
    metaWebhookVerifyToken: requireEnv('META_WEBHOOK_VERIFY_TOKEN'),

    // Meta Graph API (referência — credenciais reais vêm do DB criptografado)
    metaAppId: optionalEnv('META_APP_ID', ''),
    metaAppSecret: optionalEnv('META_APP_SECRET', ''),
    graphApiBase: 'https://graph.facebook.com/v19.0',

    // NVIDIA (referência — credenciais reais vêm do DB criptografado)
    nvidiaDefaultModel: optionalEnv('NVIDIA_DEFAULT_MODEL', 'nvidia/nemotron-3-ultra-550b-a55b'),
    nvidiaCostPerMillionTokens: optionalEnv('NVIDIA_COST_PER_MILLION_TOKENS', 0.90, Number),

    // Segurança
    masterEncryptionKey: optionalEnv('MASTER_ENCRYPTION_KEY', ''),
    jwtSecret: requireEnv('JWT_SECRET'),
    frontendOrigin: optionalEnv('FRONTEND_ORIGIN', 'http://localhost:3000'),

    // Database
    dbPath: optionalEnv('DB_PATH', path.resolve(__dirname, '../../../advision.db')),

    // Rate limits
    rateLimits: {
        global: { windowMs: 60_000, limit: 100 },
        auth: { windowMs: 60_000, limit: 10 },
        ai: { windowMs: 60_000, limit: 30 },
    },

    // JWT
    jwt: {
        expiresIn: '12h',
        issuer: 'advision',
    },

    // Crypto
    crypto: {
        algorithm: 'aes-256-gcm',
        ivLength: 12,
        tagLength: 16,
        prefix: 'enc:v1:',
    },
};

export default config;