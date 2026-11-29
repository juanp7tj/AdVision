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
    console.log('=== Test saveSettings flow (what frontend does) ===');
    
    // This mimics exactly what saveSettings() in script.js sends
    const credentials = {
        access_token: 'EAAG_INVALID_TOKEN_FOR_TEST',  // Invalid but correct format
        app_id: '1813101319961279',
        account_id: '',
        name: 'Test Credential'
    };
    
    const r = await request('POST', '/webhook/meta-credentials', credentials);
    console.log('Status:', r.status);
    console.log('Response:', JSON.stringify(r.data, null, 2));
    
    console.log('\n=== Now test with the exact same fields from the modal form ===');
    // This mimics submitCredentials() in script.js
    const credentials2 = {
        access_token: 'EAAG_INVALID_TOKEN_FOR_TEST_2',
        app_id: '1813101319961279',
        account_id: 'act_123456789',
        name: 'Minha Conta Principal'
    };
    
    const r2 = await request('POST', '/webhook/meta-credentials', credentials2);
    console.log('Status:', r2.status);
    console.log('Response:', JSON.stringify(r2.data, null, 2));
}

test().catch(console.error);