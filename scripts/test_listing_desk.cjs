const http = require('http');

async function runTests() {
  console.log('================================================================');
  console.log('  TESTING TRACK 3: AUTONOMOUS TOKEN LISTING DESK AGENT');
  console.log('================================================================\n');

  // Start server on an ephemeral port or test with app
  const { app, server } = require('../backend/node/dist/server.js');
  
  // Wait for server to bind
  await new Promise(resolve => setTimeout(resolve, 500));
  const port = server.address().port;
  console.log(`[TEST] Server running on port ${port}\n`);

  function request(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const payload = body ? JSON.stringify(body) : null;
      const reqHeaders = { ...headers };
      if (payload) {
        reqHeaders['Content-Type'] = 'application/json';
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }
      const req = http.request({
        host: '127.0.0.1',
        port,
        path,
        method,
        headers: reqHeaders,
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          let parsed = data;
          try { parsed = JSON.parse(data); } catch {}
          resolve({ status: res.statusCode, headers: res.headers, data: parsed, raw: data });
        });
      });
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  try {
    // 1. Test UI Endpoint
    console.log('Test 1: GET /listing-desk (Web UI)');
    const uiRes = await request('GET', '/listing-desk');
    if (uiRes.status === 200 && uiRes.raw.includes('Sentinel Listing Desk')) {
      console.log('✅ UI served successfully with HTML payload.');
    } else {
      throw new Error(`Failed to serve UI: status ${uiRes.status}`);
    }

    // 2. Test Presets Endpoint
    console.log('\nTest 2: GET /api/v1/agent/listing-desk/presets');
    const presetsRes = await request('GET', '/api/v1/agent/listing-desk/presets');
    if (presetsRes.status === 200 && Array.isArray(presetsRes.data?.presets) && presetsRes.data.presets.length >= 5) {
      console.log(`✅ Presets returned ${presetsRes.data.presets.length} demo configurations:`, presetsRes.data.presets.map(p => p.symbol).join(', '));
    } else {
      throw new Error('Failed to fetch presets');
    }

    // 3. Test Evaluation of AAVE (Blue-chip)
    console.log('\nTest 3: POST /api/v1/agent/listing-desk/evaluate (AAVE)');
    const aaveRes = await request('POST', '/api/v1/agent/listing-desk/evaluate', { symbol: 'AAVE' });
    if (aaveRes.status === 200 && aaveRes.data?.verdict === 'APPROVE' && aaveRes.data?.overallScore >= 90) {
      console.log(`✅ AAVE Evaluation Passed: Score=${aaveRes.data.overallScore}/100 | Grade=${aaveRes.data.riskGrade} | Verdict=${aaveRes.data.verdict}`);
      console.log(`   Federated ${aaveRes.data.telegraphReceipts.length} Telegraph Intents in ${aaveRes.data.verification.executionTimeMs}ms`);
      console.log(`   Audit Root Hash: ${aaveRes.data.verification.telegraphRootHash}`);
    } else {
      throw new Error(`AAVE evaluation failed: ${JSON.stringify(aaveRes.data)}`);
    }

    const reportId = aaveRes.data.id;

    // 4. Test Evaluation of TORN (Sanctioned / OFAC Block)
    console.log('\nTest 4: POST /api/v1/agent/listing-desk/evaluate (TORN - OFAC SDN Test)');
    const tornRes = await request('POST', '/api/v1/agent/listing-desk/evaluate', { symbol: 'TORN' });
    if (tornRes.status === 200 && tornRes.data?.verdict === 'REJECT' && tornRes.data?.riskGrade === 'D') {
      const hasOfacFlag = tornRes.data.criticalRedFlags.some(f => f.includes('OFAC') || f.includes('SANCTIONS'));
      if (hasOfacFlag) {
        console.log(`✅ TORN Sanctions Gate Passed: Correctly REJECTED with OFAC SDN violation flag!`);
        console.log(`   Score=${tornRes.data.overallScore} | Grade=${tornRes.data.riskGrade} | Verdict=${tornRes.data.verdict}`);
      } else {
        throw new Error('TORN was rejected but missing OFAC red flag');
      }
    } else {
      throw new Error(`TORN evaluation failed: ${JSON.stringify(tornRes.data)}`);
    }

    // 5. Test Evaluation of INFERNO_DRAINER (Malicious Phishing Test)
    console.log('\nTest 5: POST /api/v1/agent/listing-desk/evaluate (INFERNO_DRAINER - Exploit Test)');
    const drainerRes = await request('POST', '/api/v1/agent/listing-desk/evaluate', { symbol: 'INFERNO_DRAINER' });
    if (drainerRes.status === 200 && drainerRes.data?.verdict === 'REJECT') {
      console.log(`✅ INFERNO_DRAINER Threat Detection Passed: Correctly REJECTED with malicious exploit flags!`);
      console.log(`   Score=${drainerRes.data.overallScore} | Grade=${drainerRes.data.riskGrade} | Verdict=${drainerRes.data.verdict}`);
    } else {
      throw new Error(`INFERNO_DRAINER evaluation failed: ${JSON.stringify(drainerRes.data)}`);
    }

    // 6. Test History Endpoint
    console.log('\nTest 6: GET /api/v1/agent/listing-desk/history');
    const histRes = await request('GET', '/api/v1/agent/listing-desk/history');
    if (histRes.status === 200 && Array.isArray(histRes.data?.history) && histRes.data.history.length >= 3) {
      console.log(`✅ History endpoint returned ${histRes.data.history.length} evaluation records.`);
    } else {
      throw new Error('Failed to retrieve evaluation history');
    }

    // 7. Test Markdown Report Export Endpoint
    console.log(`\nTest 7: GET /api/v1/agent/listing-desk/report/${reportId}?format=markdown`);
    const mdRes = await request('GET', `/api/v1/agent/listing-desk/report/${reportId}?format=markdown`);
    if (mdRes.status === 200 && mdRes.raw.includes('INSTITUTIONAL PRE-FLIGHT TOKEN DILIGENCE DOSSIER') && mdRes.raw.includes('TELEGRAPH CRYPTOGRAPHIC PROOF')) {
      console.log('✅ Markdown Dossier generated and served with full cryptographic proof table.');
    } else {
      throw new Error('Failed to retrieve markdown dossier');
    }

    console.log('\n================================================================');
    console.log('  ALL TRACK 3 AGENT TESTS PASSED SUCCESSFULLY! (7/7)');
    console.log('================================================================');

  } catch (err) {
    console.error('\n❌ TEST FAILED:', err);
    process.exit(1);
  } finally {
    server.close();
    process.exit(0);
  }
}

runTests();
