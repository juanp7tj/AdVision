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
    console.log('=== 1. GET /api/credentials ===');
    const r1 = await request('GET', '/api/credentials');
    console.log('Status:', r1.status);
    console.log('CORS:', r1.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r1.data, null, 2));

    console.log('\n=== 2. GET /api/accounts (no valid credential) ===');
    const r2 = await request('GET', '/api/accounts');
    console.log('Status:', r2.status);
    console.log('CORS:', r2.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r2.data, null, 2));

    console.log('\n=== 3. POST /webhook/meta-credentials (invalid token) ===');
    const r3 = await request('POST', '/webhook/meta-credentials', {
        access_token: 'invalid_token',
        app_id: '1234567890',
        name: 'Test Invalid'
    });
    console.log('Status:', r3.status);
    console.log('CORS:', r3.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r3.data, null, 2));

    console.log('\n=== 4. GET /api/campaigns (no valid credential) ===');
    const r4 = await request('GET', '/api/campaigns');
    console.log('Status:', r4.status);
    console.log('CORS:', r4.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r4.data, null, 2));

    console.log('\n=== 5. GET /api/campaigns?account_id=act_123 (no valid credential) ===');
    const r5 = await request('GET', '/api/campaigns?account_id=act_123');
    console.log('Status:', r5.status);
    console.log('CORS:', r5.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r5.data, null, 2));

    console.log('\n=== 6. POST /api/account/select (no valid credential) ===');
    const r6 = await request('POST', '/api/account/select', { account_id: 'act_123' });
    console.log('Status:', r6.status);
    console.log('CORS:', r6.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r6.data, null, 2));

    console.log('\n=== 7. POST /api/credentials/1/activate (non-existent) ===');
    const r7 = await request('POST', '/api/credentials/1/activate');
    console.log('Status:', r7.status);
    console.log('CORS:', r7.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r7.data, null, 2));

    console.log('\n=== 8. OPTIONS preflight for /webhook/meta-credentials ===');
    const r8 = await request('OPTIONS', '/webhook/meta-credentials');
    console.log('Status:', r8.status);
    console.log('CORS headers:', {
        'access-control-allow-origin': r8.headers['access-control-allow-origin'],
        'access-control-allow-methods': r8.headers['access-control-allow-methods'],
        'access-control-allow-headers': r8.headers['access-control-allow-headers']
    });
}

test().catch(console.error);