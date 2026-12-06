const http = require('http');

function request(method, path, data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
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
    console.log('=== TESTE FLUXO COMPLETO COM TOKEN VÁLIDO SIMULADO ===\n');
    
    // 1. Check credentials
    console.log('1. GET /api/credentials');
    const r1 = await request('GET', '/api/credentials');
    console.log('   Status:', r1.status);
    console.log('   Response:', JSON.stringify(r1.data, null, 2));
    
    // 2. Try to activate first credential if exists
    if (r1.data.credentials && r1.data.credentials.length > 0) {
        const credId = r1.data.credentials[0].id;
        console.log(`\n2. POST /api/credentials/${credId}/activate`);
        const r2 = await request('POST', `/api/credentials/${credId}/activate`);
        console.log('   Status:', r2.status);
        console.log('   Response:', JSON.stringify(r2.data, null, 2));
    }
    
    // 3. Get accounts (should work if token valid)
    console.log('\n3. GET /api/accounts');
    const r3 = await request('GET', '/api/accounts');
    console.log('   Status:', r3.status);
    console.log('   Response:', JSON.stringify(r3.data, null, 2));
    
    // 4. If accounts exist, select first one
    if (r3.data.accounts && r3.data.accounts.length > 0) {
        const accountId = r3.data.accounts[0].id;
        console.log(`\n4. POST /api/account/select with ${accountId}`);
        const r4 = await request('POST', '/api/account/select', { account_id: accountId });
        console.log('   Status:', r4.status);
        console.log('   Response:', JSON.stringify(r4.data, null, 2));
        
        // 5. Get campaigns with account_id
        console.log(`\n5. GET /api/campaigns?account_id=${accountId}`);
        const r5 = await request('GET', `/api/campaigns?account_id=${accountId}`);
        console.log('   Status:', r5.status);
        console.log('   Response:', JSON.stringify(r5.data, null, 2));
        
        // 6. If campaigns exist, get metrics for first one
        if (r5.data.campaigns && r5.data.campaigns.length > 0) {
            const campaignId = r5.data.campaigns[0].id;
            console.log(`\n6. GET /api/campaigns/${campaignId}/metrics?date_preset=last_30d`);
            const r6 = await request('GET', `/api/campaigns/${campaignId}/metrics?date_preset=last_30d`);
            console.log('   Status:', r6.status);
            console.log('   Response:', JSON.stringify(r6.data, null, 2));
        } else {
            console.log('\n6. SEM CAMPANHAS - pulando métricas');
        }
    } else {
        console.log('\n4. SEM CONTAS - token pode não ter acesso a contas de anúncios');
    }
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});