/**
 * Accounts routes - GET /api/accounts (real Meta Ads data)
 * Extraído fielmente de server.js original (linhas 1013-1068)
 * Relative paths - mounted at /api/accounts
 */

import express from 'express';
import {
    getActiveAccessToken,
    getActiveCredential,
    updateCredential,
} from '../database/connection.js';
import { fetchAdAccounts } from '../utils/metaApi.js';

const router = express.Router();

// GET /api/accounts - List ad accounts from Meta
router.get('/', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();

    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }

    try {
        const accounts = await fetchAdAccounts(accessToken);
        res.json({
            success: true,
            count: accounts.length,
            accounts: accounts.map(acc => ({
                id: acc.id,
                name: acc.name,
                status: acc.account_status,
                currency: acc.currency,
                timezone: acc.timezone_name,
                business_name: acc.business_name,
                amount_spent: parseFloat(acc.amount_spent || 0)
            })),
            source: 'meta_api',
            active_credential: { id: activeCred.id, name: activeCred.name }
        });
    } catch (error) {
        console.error('Erro ao buscar contas:', error.message);

        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') ||
                            error.message.includes('expired') ||
                            error.message.includes('invalid_token');

        if (isTokenError) {
            // Mark credential as invalid
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }

        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar contas',
            details: error.message
        });
    }
});

export default router;
