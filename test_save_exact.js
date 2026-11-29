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
    console.log('=== TESTE EXATO DO FLUXO saveSettings() ===\n');
    
    // This is exactly what saveSettings() in script.js sends (Settings page form)
    const payload1 = {
        access_token: 'EAAG_TEST_TOKEN_FROM_USER',  // User's token
        app_id: '1813101319961279',                 // User's App ID
        account_id: 'act_933790098538114',          // User's Account ID (optional)
        name: 'Conta Principal'                      // User's credential name
    };
    
    console.log('Payload saveSettings():', JSON.stringify(payload1, null, 2));
    const r1 = await request('POST', '/webhook/meta-credentials', payload1);
    console.log('\nStatus:', r1.status);
    console.log('Response:', JSON.stringify(r1.data, null, 2));
    console.log('CORS:', r1.headers['access-control-allow-origin']);
    
    console.log('\n=== TESTE EXATO DO FLUXO submitCredentials() ===\n');
    
    // This is exactly what submitCredentials() in script.js sends (Modal form)
    const payload2 = {
        access_token: 'EAAG_TEST_TOKEN_FROM_USER',
        app_id: '1813101319961279',
        account_id: 'act_933790098538114',
        name: 'Minha Conta Principal'
    };
    
    console.log('Payload submitCredentials():', JSON.stringify(payload2, null, 2));
    const r2 = await request('POST', '/webhook/meta-credentials', payload2);
    console.log('\nStatus:', r2.status);
    console.log('Response:', JSON.stringify(r2.data, null, 2));
    console.log('CORS:', r2.headers['access-control-allow-origin']);
    
    // Test with empty account_id (optional field)
    console.log('\n=== TESTE COM account_id VAZIO ===\n');
    const payload3 = {
        access_token: 'EAAG_TEST_TOKEN_FROM_USER',
        app_id: '1813101319961279',
        account_id: '',
        name: 'Conta Principal'
    };
    
    console.log('Payload com account_id vazio:', JSON.stringify(payload3, null, 2));
    const r3 = await request('POST', '/webhook/meta-credentials', payload3);
    console.log('\nStatus:', r3.status);
    console.log('Response:', JSON.stringify(r3.data, null, 2));
    
    // Test what happens with a token that passes format but fails Meta validation
    console.log('\n=== TESTE COM TOKEN FORMATO EAAG ===\n');
    const payload4 = {
        access_token: 'EAAG_LONG_TOKEN_THAT_LOOKS_REAL_BUT_ISNT_VALID_12345678901234567890',
        app_id: '1813101319961279',
        account_id: 'act_933790098538114',
        name: 'Teste Token Formato EAAG'
    };
    
    console.log('Payload token formato EAAG:', JSON.stringify(payload4, null, 2));
    const r4 = await request('POST', '/webhook/meta-credentials', payload4);
    console.log('\nStatus:', r4.status);
    console.log('Response:', JSON.stringify(r4.data, null, 2));
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});