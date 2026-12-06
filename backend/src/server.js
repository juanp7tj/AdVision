/**
 * ADVision Backend - Entry point
 * Modularized from original 2789-line server.js
 * Phase 04: Faithful extraction preserving all endpoints and 6-agent orchestration
 */

import app from './app.js';
import config from './config/index.js';
import { getDb } from './database/connection.js';
import { hasEncryptionKey, encryptLegacySecrets } from './database/connection.js';

const PORT = config.port;

console.log(`🚀 ADVision Backend starting on port ${PORT}...`);
console.log(`📦 Node ${process.version} | ${config.nodeEnv}`);

// Initialize DB and run legacy secret encryption
const db = getDb();
console.log(`🗄️  Database: ${config.dbPath}`);

if (hasEncryptionKey()) {
    const { meta, nvidia } = encryptLegacySecrets(db);
    if (meta || nvidia) {
        console.log(`🔒 Secrets legados criptografados at-rest: ${meta} Meta, ${nvidia} NVIDIA`);
    }
} else {
    console.warn('⚠️  MASTER_ENCRYPTION_KEY não configurada — secrets ficarão em plaintext no banco.');
    console.warn('    Configure o .env (ver .env.example) e reinicie para criptografar automaticamente.');
}

console.log(`Auth JWT: ${config.jwtSecret ? 'ATIVO' : '❌ JWT_SECRET ausente — /api retornará 503'}`);
console.log(`Crypto at-rest: ${hasEncryptionKey() ? 'ATIVA (AES-256-GCM)' : '⚠️ inativa'}`);
console.log(`Webhook verify token: ${config.metaWebhookVerifyToken ? 'fixo via env ✔' : '❌ META_WEBHOOK_VERIFY_TOKEN ausente'}`);

// Start server
const server = app.listen(PORT, () => {
    console.log(`\n✅ Servidor rodando na porta ${PORT}`);
    console.log(`   Endpoint de credenciais: POST /webhook/meta-credentials`);
    console.log(`   Endpoint de verificação: GET /api/credentials`);
    console.log(`   Meta Graph API: ${config.graphApiBase}`);
    console.log(`   Health check: GET /health\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

export default app;