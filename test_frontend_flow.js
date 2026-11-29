const http = require('http');

function request(method, path, data = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000',
                ...headers
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(body), headers: res.headers });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body, headers: res.headers });
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

async function test() {
    console.log('=== SIMULANDO FLUXO EXATO DO FRONTEND ===\n');
    
    // 1. initializeApp() -> loadSavedCredentials() -> GET /api/credentials
    console.log('1. GET /api/credentials (loadSavedCredentials)');
    const r1 = await request('GET', '/api/credentials');
    console.log('   Status:', r1.status);
    console.log('   Response:', JSON.stringify(r1.data, null, 2));
    
    // 2. initializeApp() -> checkConnectionStatus() - no API call, just checks state.credentials
    
    // 3. initializeApp() -> loadDashboardData() -> loadAccounts() -> GET /api/accounts
    console.log('\n2. GET /api/accounts (loadAccounts)');
    const r2 = await request('GET', '/api/accounts');
    console.log('   Status:', r2.status);
    console.log('   Response:', JSON.stringify(r2.data, null, 2));
    
    // If 401, frontend shows "Nenhuma credencial válida" and returns early
    // Let's check what happens after
    
    // 4. Test POST /webhook/meta-credentials (saveSettings flow)
    console.log('\n3. POST /webhook/meta-credentials (saveSettings - formato exato do frontend)');
    const creds = {
        access_token: 'EAAG_TEST_TOKEN_123456789',  // Token no formato esperado
        app_id: '1813101319961279',
        account_id: 'act_933790098538114',
        name: 'Conta Principal'
    };
    const r3 = await request('POST', '/webhook/meta-credentials', creds);
    console.log('   Status:', r3.status);
    console.log('   Response:', JSON.stringify(r3.data, null, 2));
    
    // 5. After save, frontend calls loadSavedCredentials() again
    console.log('\n4. GET /api/credentials (após save)');
    const r4 = await request('GET', '/api/credentials');
    console.log('   Status:', r4.status);
    console.log('   Response:', JSON.stringify(r4.data, null, 2));
    
    // 6. Then checkConnectionStatus() - no API call
    
    // 7. Then loadAccounts() again
    console.log('\n5. GET /api/accounts (após save com token válido simulado)');
    const r5 = await request('GET', '/api/accounts');
    console.log('   Status:', r5.status);
    console.log('   Response:', JSON.stringify(r5.data, null, 2));
    
    // 8. If accounts loaded, loadCampaigns with account_id
    if (r5.data.accounts && r5.data.accounts.length > 0) {
        const accountId = r5.data.accounts[0].id;
        console.log('\n6. GET /api/campaigns?account_id=' + accountId);
        const r6 = await request('GET', '/api/campaigns?account_id=' + accountId);
        console.log('   Status:', r6.status);
        console.log('   Response:', JSON.stringify(r6.data, null, 2));
        
        // 9. Then loadCampaignMetrics
        if (r6.data.campaigns && r6.data.campaigns.length > 0) {
            const campaignId = r6.data.campaigns[0].id;
            console.log('\n7. GET /api/campaigns/' + campaignId + '/metrics?date_preset=last_30d');
            const r7 = await request('GET', '/api/campaigns/' + campaignId + '/metrics?date_preset=last_30d');
            console.log('   Status:', r7.status);
            console.log('   Response:', JSON.stringify(r7.data, null, 2));
        }
    }
    
    // 10. Test selectAccount endpoint
    console.log('\n8. POST /api/account/select');
    const r8 = await request('POST', '/api/account/select', { account_id: 'act_933790098538114' });
    console.log('   Status:', r8.status);
    console.log('   Response:', JSON.stringify(r8.data, null, 2));
    
    // 11. Test activateCredential endpoint
    if (r4.data.credentials && r4.data.credentials.length > 0) {
        const credId = r4.data.credentials[0].id;
        console.log('\n9. POST /api/credentials/' + credId + '/activate');
        const r9 = await request('POST', '/api/credentials/' + credId + '/activate');
        console.log('   Status:', r9.status);
        console.log('   Response:', JSON.stringify(r9.data, null, 2));
    }
    
    // 12. Test OPTIONS preflight for CORS
    console.log('\n10. OPTIONS /webhook/meta-credentials (preflight CORS)');
    const r10 = await request('OPTIONS', '/webhook/meta-credentials');
    console.log('   Status:', r10.status);
    console.log('   CORS headers:', {
        'access-control-allow-origin': r10.headers['access-control-allow-origin'],
        'access-control-allow-methods': r10.headers['access-control-allow-methods'],
        'access-control-allow-headers': r10.headers['access-control-allow-headers']
    });
}

test().catch(e => {
    console.error('ERRO NO TESTE:', e.message);
    console.error(e.stack);
});