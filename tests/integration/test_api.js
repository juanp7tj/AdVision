const http = require('http');

function request(method, path, data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(body) });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body });
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

async function test() {
    console.log('=== Test 1: GET /api/credentials (empty) ===');
    const r1 = await request('GET', '/api/credentials');
    console.log('Status:', r1.status);
    console.log('Response:', JSON.stringify(r1.data, null, 2));

    console.log('\n=== Test 2: POST /webhook/meta-credentials (invalid token) ===');
    const r2 = await request('POST', '/webhook/meta-credentials', {
        access_token: 'invalid_token',
        app_id: '1234567890',
        name: 'Test Invalid'
    });
    console.log('Status:', r2.status);
    console.log('Response:', JSON.stringify(r2.data, null, 2));

    console.log('\n=== Test 3: GET /api/accounts (no valid credential) ===');
    const r3 = await request('GET', '/api/accounts');
    console.log('Status:', r3.status);
    console.log('Response:', JSON.stringify(r3.data, null, 2));

    console.log('\n=== Test 4: GET /api/campaigns (no account selected) ===');
    const r4 = await request('GET', '/api/campaigns');
    console.log('Status:', r4.status);
    console.log('Response:', JSON.stringify(r4.data, null, 2));
}

test().catch(console.error);