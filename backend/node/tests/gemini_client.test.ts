import axios from 'axios';
import { callGeminiContent, resetGeminiClientState } from '../src/gemini_client';
import { getTelemetrySnapshot, sanitizeSecretError } from '../src/oracle_utils';

function assert(cond: boolean, message: string): void {
  if (!cond) throw new Error(message);
}

async function runGeminiClientTests(): Promise<void> {
  const originalGet = axios.get;
  const originalPost = axios.post;
  const prevKey = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_SEARCH_MODEL;

  try {
    // 1. Secret sanitization removes Google & Tavily keys and Bearer headers
    const scrubbed = sanitizeSecretError(
      'Request failed with key=AIzaSyDemoSecret123456789012345 and Authorization: Bearer tvly-secret-token-999999?api_key=AIzaSyQueryKey123456',
    );
    assert(!scrubbed.includes('AIzaSy'), 'Scrubber must redact Google API keys');
    assert(!scrubbed.includes('tvly-secret'), 'Scrubber must redact Tavily tokens');
    assert(scrubbed.includes('[REDACTED_API_KEY]'), 'Scrubber must include redaction marker');

    // 2. Auto-discovery selects newest active Flash model and records non-secret telemetry
    delete process.env.GEMINI_SEARCH_MODEL;
    process.env.GEMINI_API_KEY = 'AIzaSyFakeTestDiscoveryKey999999999';
    resetGeminiClientState();

    const postUrls: string[] = [];
    (axios as any).get = async (url: string) => {
      assert(url.includes('/v1beta/models'), `Expected discovery call to /v1beta/models, got ${url}`);
      return {
        data: {
          models: [
            { name: 'models/gemini-2.5-flash-tts', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        },
      };
    };

    (axios as any).post = async (url: string) => {
      postUrls.push(url);
      if (url.includes('gemini-3.8-flash')) {
        throw {
          response: { status: 404, data: { error: { message: 'Model models/gemini-3.8-flash not found for this project' } } },
        };
      }
      return {
        data: {
          candidates: [{
            content: { parts: [{ text: 'Verified live answer from Gemini 3.5 Flash-Lite.' }] },
            groundingMetadata: {
              groundingChunks: [{ web: { title: 'Ethereum Foundation', uri: 'https://ethereum.org' } }],
              groundingSupports: [{ groundingChunkIndices: [0] }],
            },
          }],
        },
      };
    };

    const res = await callGeminiContent({ prompt: 'What is Ethereum?', useSearchGrounding: true, timeoutMs: 3000 });
    assert(Boolean(res), 'Gemini client must fall back from 404 model to next discovered Flash model');
    assert(res!.model === 'gemini-3.5-flash-lite', `Expected fallback model gemini-3.5-flash-lite, got ${res!.model}`);
    assert(postUrls.length === 2, `Expected 2 POST attempts (3.8 404 -> 3.5 ok), got ${postUrls.length}`);
    assert(res!.sources.length === 1 && res!.sources[0].url === 'https://ethereum.org', 'Grounding source URI expected');

    const snap = getTelemetrySnapshot();
    const gemSnap = snap.providers.gemini;
    assert(gemSnap.configured === true, 'Telemetry must reflect configured gemini key');
    assert(gemSnap.active_model === 'gemini-3.5-flash-lite', 'Telemetry must record active model');
    assert(gemSnap.grounding_status === 'ok', 'Telemetry must record ok grounding status');
    assert(gemSnap.available_flash_models.includes('gemini-3.8-flash'), 'Telemetry must record discovered models');
    assert(!JSON.stringify(snap).includes('AIzaSyFakeTest'), 'Telemetry snapshot must never leak raw API keys');

    // 3. Subsequent call uses cached working model directly (no wasted 404 retry)
    postUrls.length = 0;
    const cachedModelRes = await callGeminiContent({ prompt: 'Second query', useSearchGrounding: true, timeoutMs: 3000 });
    assert(cachedModelRes?.model === 'gemini-3.5-flash-lite' && postUrls.length === 1, 'Pinned working model must be reused directly');

    // 4. Grounding 403 activates temporary grounding cooldown while plain generation stays available
    process.env.GEMINI_API_KEY = 'AIzaSyFakeGroundingBlockedKey888888';
    resetGeminiClientState();
    (axios as any).post = async (_url: string, body: any) => {
      if (body?.tools) {
        throw {
          response: { status: 403, data: { error: { message: 'Google Search grounding requires billing account' } } },
        };
      }
      return {
        data: {
          candidates: [{ content: { parts: [{ text: 'Plain generation succeeded cleanly.' }] } }],
        },
      };
    };

    const groundedDenied = await callGeminiContent({ prompt: 'Live query', useSearchGrounding: true, timeoutMs: 3000 });
    assert(groundedDenied === null, 'Grounded call should return null when grounding is denied');
    const plainOk = await callGeminiContent({ prompt: 'Static reasoning query', useSearchGrounding: false, timeoutMs: 3000 });
    assert(plainOk?.text === 'Plain generation succeeded cleanly.', 'Plain generateContent should still work when grounding is blocked');

    console.log('✓ Gemini client auto-discovery, model fallback, cooldown, and telemetry tests passed.');
  } finally {
    (axios as any).get = originalGet;
    (axios as any).post = originalPost;
    resetGeminiClientState();
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevModel === undefined) delete process.env.GEMINI_SEARCH_MODEL;
    else process.env.GEMINI_SEARCH_MODEL = prevModel;
  }
}

runGeminiClientTests().catch((err) => {
  console.error('✗ Gemini client test failed:', err.message);
  process.exit(1);
});
