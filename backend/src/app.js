/**
 * Express app setup — middleware, rotas, error handling.
 * Entry point: backend/src/server.js
 * Mount paths fiel ao server.js original
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import config from './config/index.js';
import logger, { requestLoggerMiddleware } from './utils/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { globalLimiter, authLimiter, aiLimiter } from './middleware/rateLimit.js';
import { requireAuth } from './middleware/auth.js';
import { getDb } from './database/connection.js';

// Carrega .env o mais cedo possível
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();

// Attach db to app for route handlers
app.set('db', getDb());

// ============================================
// Middleware global
// ============================================

// Helmet (CSP off por handlers inline — revisitar Fase 05)
app.use(helmet({ contentSecurityPolicy: false }));

// CORS restrito por allowlist
const allowedOrigins = config.frontendOrigin
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, cb) {
        if (!origin) return cb(null, true); // curl / server-to-server
        if (allowedOrigins.includes(origin)) return cb(null, true);
        try {
            const { hostname } = new URL(origin);
            if (hostname === 'localhost' || hostname === '127.0.0.1') return cb(null, true);
        } catch {}
        // Origem desconhecida: responde SEM headers CORS (browser bloqueia)
        return cb(null, false);
    },
    credentials: true,
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging + request_id
app.use(requestLoggerMiddleware());

// Servir arquivos estáticos (frontend)
app.use(express.static(path.resolve(__dirname, '../../')));

// ============================================
// Health check (público)
// ============================================
app.get('/health', async (req, res) => {
    let dbOk = false;
    try {
        const db = getDb();
        dbOk = !!db.prepare('SELECT 1').get();
    } catch {}

    res.json({
        status: dbOk ? 'ok' : 'degraded',
        db: dbOk,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        version: '1.0.0',
    });
});

// ============================================
// Webhooks (públicos — Meta não envia JWT)
// ============================================
import webhookRoutes from './routes/webhook.js';
app.use('/webhook', webhookRoutes);

// ============================================
// Auth rotas (públicas + rate limit específico)
// ============================================
import authRoutes from './routes/auth.js';
app.use('/api/auth', authLimiter, authRoutes);

// ============================================
// Rate limit específico para IA (ordem fiel ao original: antes do global /api)
// ============================================
app.use('/api/ai', aiLimiter);

// ============================================
// Protected routes — exigem JWT (ordem fiel: após /api/auth e /api/ai limiter)
// ============================================
app.use('/api', globalLimiter, requireAuth);

// ============================================
// Protected API endpoints (original lines 856, 821, 941)
// These are mounted AFTER the global /api middleware so they inherit requireAuth
// ============================================
import { handleValidateMetaCredentials } from './routes/credentials.js';
app.post('/api/validate-meta-credentials', handleValidateMetaCredentials);

import { handleAccountSelect } from './routes/credentials.js';
app.post('/api/account/select', handleAccountSelect);

import { handleNvidiaValidate } from './routes/nvidia.js';
app.post('/api/nvidia/validate', handleNvidiaValidate);

// ============================================
// Importar rotas protegidas
// ============================================
import credentialsRoutes from './routes/credentials.js';
import accountsRoutes from './routes/accounts.js';
import campaignsRoutes from './routes/campaigns.js';
import metricsRoutes from './routes/metrics.js';
import nvidiaRoutes from './routes/nvidia.js';
import aiAnalysisRoutes from './routes/aiAnalysis.js';
import aiReportsRoutes from './routes/aiReports.js';
import chatRoutes from './routes/chat.js';

// Mount routes with exact paths from server.js
// Credentials (POST /webhook/meta-credentials already in webhook.js)
app.use('/api/credentials', credentialsRoutes);

// NVIDIA credentials (protected)
app.use('/api/nvidia/credentials', nvidiaRoutes);

// Accounts
app.use('/api/accounts', accountsRoutes);

// Campaigns
app.use('/api/campaigns', campaignsRoutes);

// Ads
app.use('/api/ads', metricsRoutes);

// AI Routes - mount at /api/ai
app.use('/api/ai', aiAnalysisRoutes);
app.use('/api/ai/report', aiReportsRoutes);
app.use('/api/ai/chat', chatRoutes);

// ============================================
// 404 + Error handlers
// ============================================
app.use(notFoundHandler);
app.use(errorHandler);

export default app;