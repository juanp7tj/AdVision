/**
 * Meta Graph API helpers
 * Extraído fielmente de server.js original (linhas 365-431)
 * Assinaturas e corpos idênticos ao original; apenas ESM.
 */

import config from '../config/index.js';

export const GRAPH_API_BASE = config.graphApiBase;

// Validate token with Meta and check ad accounts access
export async function validateMetaToken(accessToken) {
    try {
        // First validate token format and get info
        const debugUrl = `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${accessToken}`;
        const debugResponse = await fetch(debugUrl);
        const debugData = await debugResponse.json();

        if (!debugData.data?.is_valid) {
            return {
                valid: false,
                error: 'Token inválido ou expirado',
                details: debugData.data?.error || 'Token não válido'
            };
        }

        const tokenInfo = {
            valid: true,
            app_id: debugData.data?.app_id,
            expires_at: debugData.data?.expires_at,
            scopes: debugData.data?.scopes || [],
            token_type: debugData.data?.type || 'unknown'
        };

        // Check if token has ads permissions
        const requiredScopes = ['ads_read', 'ads_management'];
        const hasAdsPermission = requiredScopes.some(scope =>
            tokenInfo.scopes.some(s => s.toLowerCase().includes(scope))
        );

        if (!hasAdsPermission) {
            return {
                valid: false,
                error: 'Permissões insuficientes',
                details: `Token precisa das permissões: ${requiredScopes.join(', ')}. Escopos atuais: ${tokenInfo.scopes.join(', ')}`
            };
        }

        // Try to fetch ad accounts to verify access
        try {
            const accounts = await fetchAdAccounts(accessToken);
            return {
                ...tokenInfo,
                accounts_count: accounts.length,
                accounts: accounts.map(a => ({ id: a.id, name: a.name }))
            };
        } catch (accountError) {
            return {
                valid: false,
                error: 'Sem acesso a contas de anúncios',
                details: accountError.message
            };
        }

    } catch (error) {
        return {
            valid: false,
            error: 'Erro ao validar token',
            details: error.message
        };
    }
}

// Generic Graph API request
export async function graphApiRequest(endpoint, accessToken, params = {}) {
    const url = new URL(`${GRAPH_API_BASE}${endpoint}`);
    url.searchParams.append('access_token', accessToken);

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            url.searchParams.append(key, value);
        }
    });

    const response = await fetch(url.toString());
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error?.message || `Graph API error: ${response.status}`);
    }

    return data;
}

// Get all ad accounts accessible by the token
export async function fetchAdAccounts(accessToken) {
    const data = await graphApiRequest('/me/adaccounts', accessToken, {
        fields: 'id,name,account_status,currency,timezone_name,business_name,amount_spent',
        limit: 50
    });
    return data.data || [];
}

// Get campaigns for an account
export async function fetchCampaigns(accessToken, accountId) {
    const data = await graphApiRequest(`/${accountId}/campaigns`, accessToken, {
        fields: 'id,name,objective,status,buying_type,budget_remaining,daily_budget,lifetime_budget,start_time,stop_time,created_time,updated_time',
        limit: 100
    });
    return data.data || [];
}

// Get campaign insights/metrics
export async function fetchCampaignMetrics(accessToken, campaignId, datePreset = 'last_30d') {
    const data = await graphApiRequest(`/${campaignId}/insights`, accessToken, {
        fields: 'impressions,clicks,spend,ctr,cpc,cpm,reach,conversions,cost_per_conversion,frequency,actions',
        date_preset: datePreset,
        limit: 100
    });
    return data.data?.[0] || null;
}

// Get ads for a campaign
export async function fetchAds(accessToken, campaignId) {
    const data = await graphApiRequest(`/${campaignId}/ads`, accessToken, {
        fields: 'id,name,status,creative{id,name,thumbnail_url},adset{id,name}',
        limit: 100
    });
    return data.data || [];
}

// Get ad insights
export async function fetchAdInsights(accessToken, adId, datePreset = 'last_30d') {
    const data = await graphApiRequest(`/${adId}/insights`, accessToken, {
        fields: 'impressions,clicks,spend,ctr,cpc,cpm,reach,conversions,cost_per_conversion',
        date_preset: datePreset,
        limit: 100
    });
    return data.data?.[0] || null;
}
