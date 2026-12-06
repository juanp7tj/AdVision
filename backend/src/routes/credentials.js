/**
 * Credentials routes - Meta credentials CRUD + activate + validate
 * Extraído fielmente de server.js original (linhas 703-876)
 * Relative paths - mounted at /api/credentials
 * Handlers públicos exportados: handleWebhookMetaCredentials (/webhook/meta-credentials),
 * handleValidateMetaCredentials (/api/validate-meta-credentials),
 * handleAccountSelect (/api/account/select)
 */

import express from 'express';
import {
    getCredentials,
    addCredential,
    deleteCredential,
    getCredentialById,
    getValidCredentials,
    updateCredential,
    setActiveCredential,
    getActiveCredential,
} from '../database/connection.js';
import { validateMetaToken, fetchAdAccounts } from '../utils/metaApi.js';

const router = express.Router();

// POST /webhook/meta-credentials - Receive Meta credentials from frontend OAuth
// PUBLIC endpoint (a Meta/front envia sem JWT) - mounted separately in app.js
export async function handleWebhookMetaCredentials(req, res) {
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
}

// GET /api/credentials - List credentials (never expose tokens)
router.get('/', (req, res) => {
    const credentials = getCredentials(req.user ? req.user.id : null);
    res.json({
        count: credentials.length,
        credentials: credentials.map(cred => ({
            id: cred.id.toString(),
            name: cred.name,
            app_id: cred.app_id,
            campaign_id: cred.campaign_id,
            account_id: cred.account_id,
            is_valid: cred.is_valid === 1,
            received_at: cred.received_at
            // access_token nunca é exposto pela API
        }))
    });
});

// DELETE /api/credentials/:id - Delete a credential
router.delete('/:id', (req, res) => {
    const id = req.params.id;
    const deleted = deleteCredential(id);

    if (deleted) {
        res.json({ success: true, message: 'Credencial removida' });
    } else {
        res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
});

// POST /api/credentials/:id/activate - Set a credential as active
router.post('/:id/activate', async (req, res) => {
    const id = req.params.id;
    const cred = getCredentialById(id);

    if (!cred) {
        return res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }

    // Validate the token is still valid
    const validation = await validateMetaToken(cred.access_token);
    if (!validation.valid) {
        updateCredential(id, { is_valid: 0 });
        return res.status(401).json({
            success: false,
            error: 'Token inválido ou expirado',
            details: validation.details,
            requires_reauth: true
        });
    }

    setActiveCredential(id);

    res.json({
        success: true,
        message: 'Credencial ativada com sucesso',
        credential: { id: cred.id, name: cred.name, accounts_count: validation.accounts_count }
    });
});

// POST /api/account/select - Select active ad account for current credential
// Protected endpoint - mounted separately in app.js (after requireAuth)
export async function handleAccountSelect(req, res) {
    const { account_id } = req.body;
    const activeCred = getActiveCredential();

    if (!activeCred) {
        return res.status(401).json({ success: false, error: 'Nenhuma credencial ativa' });
    }

    if (!account_id) {
        return res.status(400).json({ success: false, error: 'account_id é obrigatório' });
    }

    // Verify the account belongs to this credential
    let accounts;
    try {
        accounts = await fetchAdAccounts(activeCred.access_token);
        const account = accounts.find(a => a.id === account_id);
        if (!account) {
            return res.status(400).json({ success: false, error: 'Conta não pertence a esta credencial' });
        }
    } catch (error) {
        return res.status(500).json({ success: false, error: 'Erro ao verificar conta', details: error.message });
    }

    // Update the active credential with selected account_id
    updateCredential(activeCred.id, { account_id });

    res.json({
        success: true,
        message: 'Conta selecionada com sucesso',
        account_id,
        account_name: accounts.find(a => a.id === account_id)?.name
    });
}

// POST /api/validate-meta-credentials - Validate Meta token (debug_token)
// Protected endpoint (original fica abaixo do requireAuth) - mounted in app.js
export async function handleValidateMetaCredentials(req, res) {
    const { access_token } = req.body;

    if (!access_token) {
        return res.status(400).json({ error: 'Access token é obrigatório' });
    }

    try {
        const validateUrl = `https://graph.facebook.com/debug_token?input_token=${access_token}&access_token=${access_token}`;
        const response = await fetch(validateUrl);
        const data = await response.json();

        res.json({
            valid: data.data?.is_valid || false,
            app_id: data.data?.app_id,
            expires_at: data.data?.expires_at
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao validar credenciais', details: error.message });
    }
}

export default router;
