const http = require('http');

function request(method, path, data = null, extraHeaders = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000',
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type',
                ...extraHeaders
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
    console.log('=== TESTE CORS DETALHADO ===\n');
    
    // Test OPTIONS preflight for each endpoint
    const endpoints = [
        '/webhook/meta-credentials',
        '/api/accounts',
        '/api/campaigns',
        '/api/campaigns/123/metrics',
        '/api/account/select',
        '/api/credentials/1/activate'
    ];
    
    for (const ep of endpoints) {
        console.log(`\n--- OPTIONS ${ep} ---`);
        const r = await request('OPTIONS', ep);
        console.log('Status:', r.status);
        console.log('access-control-allow-origin:', r.headers['access-control-allow-origin']);
        console.log('access-control-allow-methods:', r.headers['access-control-allow-methods']);
        console.log('access-control-allow-headers:', r.headers['access-control-allow-headers']);
        console.log('access-control-allow-credentials:', r.headers['access-control-allow-credentials']);
    }
    
    // Test actual POST with Origin header
    console.log('\n\n=== TESTE POST COM ORIGIN ===');
    const r = await request('POST', '/webhook/meta-credentials', {
        access_token: 'EAAG_TEST',
        app_id: '123',
        name: 'Test'
    });
    console.log('Status:', r.status);
    console.log('access-control-allow-origin:', r.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r.data, null, 2));
    
    // Test from different origin (simulating file:// or different port)
    console.log('\n\n=== TESTE COM ORIGIN DIFERENTE (simulando file://) ===');
    const r2 = await request('POST', '/webhook/meta-credentials', {
        access_token: 'EAAG_TEST',
        app_id: '123',
        name: 'Test'
    }, { 'Origin': 'null' });  // file:// protocol sends Origin: null
    console.log('Status:', r2.status);
    console.log('access-control-allow-origin:', r2.headers['access-control-allow-origin']);
    console.log('Response:', JSON.stringify(r2.data, null, 2));
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});