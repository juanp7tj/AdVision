/**
 * Webhook routes - Meta webhook verification + OAuth callback
 * Extraído fielmente de server.js original (linhas 703-705, 2746-2763)
 * Mounted at /webhook
 */

import express from 'express';
import {
    getCredentials,
    addCredential,
    getValidCredentials,
    setActiveCredential,
} from '../database/connection.js';
import { validateMetaToken, fetchAdAccounts } from '../utils/metaApi.js';

const router = express.Router();

// POST /webhook/meta-credentials - Receive Meta credentials from frontend OAuth
// PUBLIC endpoint (a Meta/front envia sem JWT)
router.post('/meta-credentials', async (req, res) => {
    const { access_token, app_id, app_secret, campaign_id, account_id, name } = req.body;

    console.log('Credenciais recebidas:');
    console.log({
        access_token: access_token ? '***' + access_token.slice(-10) : null,
        app_id,
        campaign_id,
        account_id,
        name
    });

    if (!access_token) {
        return res.status(400).json({ success: false, error: 'access_token é obrigatório' });
    }

    // Validate token with Meta before saving
    const validation = await validateMetaToken(access_token);

    if (!validation.valid) {
        return res.status(400).json({
            success: false,
            error: validation.error,
            details: validation.details
        });
    }

    try {
        const cred = addCredential({
            access_token,
            app_id,
            app_secret,
            campaign_id,
            account_id: account_id || null,
            name: name || `Credential ${getCredentials().length + 1}`,
            expires_at: validation.expires_at || null,
            scopes: validation.scopes ? JSON.stringify(validation.scopes) : null,
            token_type: validation.token_type || null,
            is_valid: 1 // First valid credential becomes active
        }, req.user ? req.user.id : null);

        // If this is the first valid credential, mark as active
        const validCreds = getValidCredentials();
        if (validCreds.length === 1) {
            setActiveCredential(cred.id);
        }

        res.json({
            success: true,
            message: 'Credenciais validadas e salvas com sucesso!',
            credentials_count: getCredentials().length,
            credential: { id: cred.id, name: cred.name, accounts_count: validation.accounts_count }
        });
    } catch (error) {
        console.error('Erro ao salvar credencial:', error);
        res.status(500).json({ success: false, error: 'Erro ao salvar credencial', details: error.message });
    }
});

// GET /webhook - Meta webhook verification (endpoint is /webhook per real contract)
router.get('/', (req, res) => {
    // Token FIXO via env — regenerar em cada restart quebrava a verificação da Meta
    const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN;
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    
    if (mode && token) {
        if (mode === 'subscribe' && VERIFY_TOKEN && token === VERIFY_TOKEN) {
            console.log('Webhook verificado com sucesso!');
            res.status(200).send(challenge);
        } else {
            res.status(403).send('Forbidden');
        }
    } else {
        res.status(200).send('Webhook endpoint ativo');
    }
});

export default router;
