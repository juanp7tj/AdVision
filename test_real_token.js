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
    console.log('=== TESTE COM TOKEN REAL DO USUÁRIO ===');
    console.log('Cole o token no script e rode novamente, ou me diga o que o console do navegador mostra.\n');
    
    console.log('Para testar, edite este arquivo e substitua EAAG_REAL_TOKEN_HERE pelo seu token.');
    console.log('Ou rode no console do navegador (F12):\n');
    console.log(`
fetch('http://localhost:3000/webhook/meta-credentials', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    access_token: 'SEU_TOKEN_EAAG_AQUI',
    app_id: '1813101319961279',
    name: 'Teste'
  })
}).then(r => r.json()).then(console.log).catch(console.error);
`);
}

// Test with a realistic but fake token to see what validation returns
const fakeButFormattedToken = 'EAAG_LONG_TOKEN_SIMULATING_REAL_FORMAT_1234567890123456789012345678901234567890';

async function testWithFormattedToken() {
    console.log('\n=== TESTE COM TOKEN FORMATO EAAG (simulado) ===');
    const r = await request('POST', '/webhook/meta-credentials', {
        access_token: fakeButFormattedToken,
        app_id: '1813101319961279',
        name: 'Teste Formato'
    });
    console.log('Status:', r.status);
    console.log('Response:', JSON.stringify(r.data, null, 2));
}

test().then(testWithFormattedToken).catch(console.error);