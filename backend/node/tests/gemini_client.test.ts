import axios from 'axios';
import { callGeminiContent, resetGeminiClientState } from '../src/gemini_client';
import { handleMinerChatCompletion, handleMinerResearchQuery } from '../src/new_intents';
import { getTelemetrySnapshot, sanitizeSecretError } from '../src/oracle_utils';

function assert(cond: boolean, message: string): void {
  if (!cond) throw new Error(message);
}

async function runGeminiClientTests(): Promise<void> {
  const originalGet = axios.get;
  const originalPost = axios.post;
  const prevKey = process.env.GEMINI_API_KEY;
  const prevTavilyKey = process.env.TAVILY_API_KEY;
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
      if (url.includes('gemini-3.5-flash-lite')) {
        throw {
          response: { status: 404, data: { error: { message: 'Model models/gemini-3.5-flash-lite not found for this project' } } },
        };
      }
      return {
        data: {
          candidates: [{
            content: { parts: [{ text: 'Verified live answer from Gemini 3.8 Flash.' }] },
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
    assert(res!.model === 'gemini-3.8-flash', `Expected fallback model gemini-3.8-flash, got ${res!.model}`);
    assert(postUrls.length === 2, `Expected 2 POST attempts (3.5-lite 404 -> 3.8 ok), got ${postUrls.length}`);
    assert(res!.sources.length === 1 && res!.sources[0].url === 'https://ethereum.org', 'Grounding source URI expected');

    const snap = getTelemetrySnapshot();
    const gemSnap = snap.providers.gemini;
    assert(gemSnap.configured === true, 'Telemetry must reflect configured gemini key');
    assert(gemSnap.active_model === 'gemini-3.8-flash', 'Telemetry must record active model');
    assert(gemSnap.grounding_status === 'ok', 'Telemetry must record ok grounding status');
    assert(gemSnap.available_flash_models.includes('gemini-3.5-flash-lite'), 'Telemetry must record discovered models');
    assert(!JSON.stringify(snap).includes('AIzaSyFakeTest'), 'Telemetry snapshot must never leak raw API keys');

    // 3. Subsequent call uses cached working model directly (no wasted 404 retry)
    postUrls.length = 0;
    const cachedModelRes = await callGeminiContent({ prompt: 'Second query', useSearchGrounding: true, timeoutMs: 3000 });
    assert(cachedModelRes?.model === 'gemini-3.8-flash' && postUrls.length === 1, 'Pinned working model must be reused directly');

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

    // 5. Chat completion prompt must never force closed-book RAG refusal when Wikipedia snippet is tangential
    let capturedChatPrompt = '';
    (axios as any).get = async (url: string) => {
      if (url.includes('generativelanguage.googleapis.com')) {
        return {
          data: { models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] },
        };
      }
      if (url.includes('wikipedia.org')) {
        return {
          data: {
            query: {
              pages: {
                1: { title: 'Ethereum', index: 1, fullurl: 'https://en.wikipedia.org/wiki/Ethereum', extract: 'Ethereum is a decentralized blockchain with smart contract functionality.' },
              },
            },
          },
        };
      }
      throw new Error('unexpected GET');
    };
    (axios as any).post = async (_url: string, body: any) => {
      if (body?.tools) {
        throw { response: { status: 429, data: { error: { message: 'Quota exceeded for search grounding' } } } };
      }
      capturedChatPrompt = String(body?.contents?.[0]?.parts?.[0]?.text || '');
      return {
        data: { candidates: [{ content: { parts: [{ text: 'EIP-4844 introduces blob-carrying transactions to slash L2 data availability fees.' }] } }] },
      };
    };
    const chatRes = {
      statusCode: 200,
      body: undefined as any,
      status(code: number) { this.statusCode = code; return this; },
      json(body: any) { this.body = body; return this; },
    };
    await handleMinerChatCompletion({ body: { prompt: 'Explain EIP-4844 proto-danksharding benefits' } } as any, chatRes as any);
    assert(chatRes.statusCode === 200 && chatRes.body?.source === 'gemini+wikipedia', 'Chat completion must synthesize with Gemini over Wikipedia fallback');
    assert(
      capturedChatPrompt.includes('established factual and technical knowledge') && !capturedChatPrompt.includes('not present in the context'),
      'Chat synthesis prompt must allow established technical knowledge instead of closed-book context refusal',
    );

    // 6. Ungrounded HTTP 429 fails over to next Flash model with separate quota
    process.env.GEMINI_API_KEY = 'AIzaSyFakeRateLimitKey777777777';
    resetGeminiClientState();
    (axios as any).get = async () => ({
      data: {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      },
    });
    (axios as any).post = async (url: string) => {
      if (url.includes('gemini-3.5-flash-lite')) {
        throw { response: { status: 429, data: { error: { message: 'Model quota exhausted' } } } };
      }
      return {
        data: { candidates: [{ content: { parts: [{ text: 'Fallback Flash model succeeded after 429.' }] } }] },
      };
    };
    const rateFailover = await callGeminiContent({ prompt: 'Rate limit failover check', useSearchGrounding: false, timeoutMs: 3000 });
    assert(rateFailover?.model === 'gemini-2.5-flash', `Expected 429 failover to gemini-2.5-flash, got ${rateFailover?.model}`);

    // 7. RESEARCH_QUERY_GENERAL falls back to Tavily + ungrounded Gemini when Wikipedia/DDG/OpenAlex/HN return empty
    process.env.GEMINI_API_KEY = 'AIzaSyFakeResearchKey666666666';
    process.env.TAVILY_API_KEY = 'tvly-fake-research-key';
    resetGeminiClientState();
    (axios as any).get = async (url: string) => {
      if (url.includes('generativelanguage.googleapis.com')) {
        return { data: { models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] } };
      }
      if (url.includes('wikipedia.org')) return { data: { query: { pages: {} } } };
      if (url.includes('duckduckgo.com')) return { data: {} };
      if (url.includes('hn.algolia.com')) return { data: { hits: [] } };
      if (url.includes('api.openalex.org')) return { data: { results: [] } };
      throw new Error(`unexpected GET ${url}`);
    };
    (axios as any).post = async (url: string, body: any) => {
      if (url.includes('api.tavily.com/search')) {
        return {
          data: {
            answer: 'In Node.js 22, pass --max-old-space-size=128 to cap the V8 old-space heap at 128 MiB.',
            results: [{
              title: 'Command-line API | Node.js v22 Documentation',
              url: 'https://nodejs.org/api/cli.html#--max-old-space-sizesize-in-mib',
              content: '--max-old-space-size=SIZE Sets the max memory size of V8 old memory section in MiB.',
              score: 0.96,
            }],
          },
        };
      }
      if (body?.tools) {
        throw { response: { status: 429, data: { error: { message: 'Search grounding quota exceeded' } } } };
      }
      return {
        data: { candidates: [{ content: { parts: [{ text: 'The exact Node.js 22 CLI argument is `--max-old-space-size=128`.' }] } }] },
      };
    };

    const researchRes = {
      statusCode: 200,
      body: undefined as any,
      status(code: number) { this.statusCode = code; return this; },
      json(body: any) { this.body = body; return this; },
    };
    await handleMinerResearchQuery(
      {
        body: {
          question: "Which exact CLI argument for Node.js 22 sets V8's maximum old-space size to 128 MiB: --max-old-space-size=128, --max-semi-space-size=16, or --max-old-space=128?",
        },
      } as any,
      researchRes as any,
    );
    assert(researchRes.statusCode === 200 && researchRes.body?.status === 'ok', `Expected 200 ok for research query, got ${researchRes.statusCode}`);
    assert(researchRes.body?.answer?.includes('--max-old-space-size=128'), 'Research answer must identify --max-old-space-size=128');
    assert(researchRes.body?.citations?.includes('https://nodejs.org/api/cli.html#--max-old-space-sizesize-in-mib'), 'Research response must include Tavily citation');
    assert(researchRes.body?.source === 'gemini+tavily', `Expected source gemini+tavily, got ${researchRes.body?.source}`);

    // 8. RESEARCH_QUERY_GENERAL handles empty validator ping cleanly with HTTP 200
    const researchPingRes = {
      statusCode: 0,
      body: undefined as any,
      status(code: number) { this.statusCode = code; return this; },
      json(body: any) { this.body = body; return this; },
    };
    await handleMinerResearchQuery({ body: {} } as any, researchPingRes as any);
    assert(researchPingRes.statusCode === 200 && researchPingRes.body?.status === 'ok', 'Empty research-query ping must return 200 ok');

    console.log('✓ Gemini client auto-discovery, model fallback, cooldown, and telemetry tests passed.');
  } finally {
    (axios as any).get = originalGet;
    (axios as any).post = originalPost;
    resetGeminiClientState();
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevTavilyKey === undefined) delete process.env.TAVILY_API_KEY;
    else process.env.TAVILY_API_KEY = prevTavilyKey;
    if (prevModel === undefined) delete process.env.GEMINI_SEARCH_MODEL;
    else process.env.GEMINI_SEARCH_MODEL = prevModel;
  }
}

runGeminiClientTests().catch((err) => {
  console.error('✗ Gemini client test failed:', err.message);
  process.exit(1);
});
