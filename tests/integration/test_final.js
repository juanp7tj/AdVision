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
    console.log('=== TESTE FINAL: Vendas 0909 com date_preset=maximum ===\n');
    
    // Get campaigns for Juan Trajano account
    const r5 = await request('GET', '/api/campaigns?account_id=act_1887720661812445');
    const campaigns = r5.data.campaigns || [];
    console.log(`Campanhas na conta Juan Trajano: ${campaigns.length}`);
    
    for (const campaign of campaigns) {
        console.log(`\n--- ${campaign.name} (${campaign.id}) ---`);
        
        // Test with maximum preset
        const r = await request('GET', `/api/campaigns/${campaign.id}/metrics?date_preset=maximum`);
        if (r.status === 200 && r.data.metrics) {
            const m = r.data.metrics;
            console.log(`   ✅ MÉTRICAS ENCONTRADAS:`);
            console.log(`      Spend: R$ ${m.spend.toFixed(2)}`);
            console.log(`      Impressões: ${m.impressions.toLocaleString()}`);
            console.log(`      Cliques: ${m.clicks.toLocaleString()}`);
            console.log(`      CTR: ${m.ctr}%`);
            console.log(`      CPC: R$ ${m.cpc.toFixed(2)}`);
            console.log(`      CPM: R$ ${m.cpm.toFixed(2)}`);
            console.log(`      Alcance: ${m.reach.toLocaleString()}`);
            console.log(`      Conversões: ${m.conversions}`);
            console.log(`      CPA: R$ ${m.cpa.toFixed(2)}`);
        } else {
            console.log(`   ❌ ${r.data.error || 'Sem dados'}`);
        }
    }
    
    // Also test account select
    console.log('\n=== Testando seleção de conta ===');
    const rSelect = await request('POST', '/api/account/select', { account_id: 'act_1887720661812445' });
    console.log('Status:', rSelect.status);
    console.log('Response:', JSON.stringify(rSelect.data, null, 2));
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});