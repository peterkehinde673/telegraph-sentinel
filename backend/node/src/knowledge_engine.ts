import { safeGet, safePost, SWRMapCache, withDeadline } from './oracle_utils';

export interface KnowledgeSourceHit {
  title: string;
  url: string;
  content: string;
  score: number;
  provider: 'wikipedia' | 'duckduckgo' | 'hackernews' | 'openalex' | 'gemini';
  published?: string;
}

export interface GroundedKnowledgeResult {
  answer: string;
  citations: string[];
  hits: KnowledgeSourceHit[];
  provider: string;
  grounded: boolean;
}

const knowledgeCache = new SWRMapCache<GroundedKnowledgeResult>(400);

function cleanSearchTopic(raw: string): string {
  return String(raw || '')
    .replace(/^(?:explain\s+(?:how|what|why)|what\s+is\s+(?:the\s+)?|what\s+are\s+(?:the\s+)?|tell\s+me\s+about|describe|summarize|research|analyze|verify\s+(?:whether|if|the\s+claim\s*:?)|fact\s*check\s*:?|is\s+it\s+true\s+that|can\s+you\s+explain)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
}

function getGeminiApiKey(): string | null {
  const k = process.env.GEMINI_API_KEY?.trim();
  return k || null;
}

function getGeminiModel(): string {
  return process.env.GEMINI_SEARCH_MODEL?.trim() || 'gemini-2.5-flash';
}

/**
 * Optional Gemini call when GEMINI_API_KEY is configured in deployment env.
 * Returns null cleanly when unconfigured so keyless live grounding runs with zero overhead.
 */
export async function queryGeminiGrounded(
  instruction: string,
  userPrompt: string,
  useSearchGrounding: boolean = true,
  timeoutMs: number = 2500,
): Promise<{ text: string; sources: KnowledgeSourceHit[] } | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  try {
    const payload: any = {
      contents: [{
        role: 'user',
        parts: [{ text: `${instruction}\n\nQuery: ${userPrompt}` }],
      }],
      generationConfig: { temperature: 0.1 },
    };
    if (useSearchGrounding) {
      payload.tools = [{ google_search: {} }];
    }
    const resp = await safePost(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(getGeminiModel())}:generateContent`,
      payload,
      timeoutMs,
      { headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' } },
    );

    const parts = Array.isArray(resp.data?.candidates?.[0]?.content?.parts) ? resp.data.candidates[0].content.parts : [];
    const text = parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).filter(Boolean).join(' ').trim();
    if (!text) return null;

    const chunks = Array.isArray(resp.data?.candidates?.[0]?.groundingMetadata?.groundingChunks)
      ? resp.data.candidates[0].groundingMetadata.groundingChunks
      : [];
    const sources: KnowledgeSourceHit[] = chunks
      .filter((c: any) => typeof c?.web?.uri === 'string')
      .slice(0, 5)
      .map((c: any) => ({
        title: String(c.web.title || c.web.uri),
        url: String(c.web.uri),
        content: text.slice(0, 600),
        score: 0.96,
        provider: 'gemini' as const,
      }));

    return { text, sources };
  } catch {
    return null;
  }
}

/**
 * Evaluates explicit arithmetic / percentage queries without external dependencies.
 */
export function evaluateDeterministicCalculation(prompt: string): string | null {
  const trimmed = prompt.trim();
  const pctMatch = trimmed.match(/^(?:what\s+is|calculate|compute|evaluate|find)?\s*([\d.,]+)\s*%\s+of\s+([\d.,]+)\s*\??$/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1].replace(/,/g, ''));
    const base = Number(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const res = (pct / 100) * base;
      const formatted = Number.isInteger(res) ? res.toLocaleString('en-US') : Number(res.toFixed(6)).toString();
      return `${pct}% of ${base} = ${formatted}.`;
    }
  }

  const mathMatch = trimmed.match(/^(?:what\s+is|calculate|compute|evaluate)?\s*([\d.,]+)\s*([+\-*/^%])\s*([\d.,]+)\s*\??$/i);
  if (mathMatch) {
    const a = Number(mathMatch[1].replace(/,/g, ''));
    const op = mathMatch[2];
    const b = Number(mathMatch[3].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      let res: number | null = null;
      if (op === '+') res = a + b;
      else if (op === '-') res = a - b;
      else if (op === '*') res = a * b;
      else if (op === '/' && b !== 0) res = a / b;
      else if (op === '^') res = Math.pow(a, b);
      else if (op === '%' && b !== 0) res = a % b;
      if (res !== null && Number.isFinite(res)) {
        const formatted = Number.isInteger(res) ? res.toLocaleString('en-US') : Number(res.toFixed(6)).toString();
        return `${a} ${op} ${b} = ${formatted}.`;
      }
    }
  }
  return null;
}

function extractSearchKeywords(topic: string): string {
  const stop = new Set(['was', 'were', 'been', 'being', 'published', 'created', 'founded', 'launched', 'built', 'made', 'the', 'that', 'this', 'with', 'from', 'into', 'about', 'which', 'what', 'when', 'where', 'true', 'false', 'and', 'for', 'are']);
  const cleaned = topic.replace(/[^\w\s-]/g, ' ').split(/\s+/).filter((w) => w.length >= 2 && !stop.has(w.toLowerCase()));
  return (cleaned.length > 0 ? cleaned.slice(0, 6).join(' ') : topic).slice(0, 120);
}

async function fetchWikipediaExtract(topic: string): Promise<KnowledgeSourceHit | null> {
  try {
    const queryStr = extractSearchKeywords(topic);
    const resp = await safeGet(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(queryStr)}&gsrlimit=2&prop=extracts|info&exintro=1&explaintext=1&inprop=url&format=json&utf8=1`,
      2500,
    );
    const pages = resp.data?.query?.pages;
    if (!pages || typeof pages !== 'object') return null;
    const sorted = Object.values(pages).sort((a: any, b: any) => (a.index ?? 99) - (b.index ?? 99)) as any[];
    const best = sorted.find((p) => typeof p?.extract === 'string' && p.extract.trim().length > 20);
    if (!best) return null;

    return {
      title: String(best.title || queryStr),
      url: String(best.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(String(best.title || queryStr).replace(/\s+/g, '_'))}`),
      content: String(best.extract).trim().slice(0, 1200),
      score: 0.94,
      provider: 'wikipedia',
    };
  } catch {
    return null;
  }
}

async function fetchDuckDuckGoInstant(topic: string): Promise<KnowledgeSourceHit | null> {
  try {
    const resp = await safeGet(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1&skip_disambig=1`,
      1500,
    );
    const d = resp.data || {};
    const abs = String(d.AbstractText || d.Answer || '').trim();
    if (!abs) return null;
    return {
      title: String(d.Heading || topic),
      url: String(d.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(topic)}`),
      content: abs.slice(0, 1000),
      score: 0.90,
      provider: 'duckduckgo',
    };
  } catch {
    return null;
  }
}

async function fetchHackerNewsHits(topic: string): Promise<KnowledgeSourceHit[]> {
  try {
    const resp = await safeGet(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&tags=story`,
      1500,
    );
    const hits = Array.isArray(resp.data?.hits) ? resp.data.hits : [];
    return hits.slice(0, 3)
      .filter((h: any) => h?.title)
      .map((h: any) => ({
        title: String(h.title),
        url: String(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`),
        content: String(h.story_text || h.title).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
        score: 0.85,
        provider: 'hackernews' as const,
        published: h.created_at,
      }));
  } catch {
    return [];
  }
}

async function fetchOpenAlexWorks(topic: string): Promise<KnowledgeSourceHit[]> {
  try {
    const resp = await safeGet(
      `https://api.openalex.org/works?search=${encodeURIComponent(topic)}&per-page=3&select=title,doi,publication_year,authorships,cited_by_count`,
      1600,
    );
    const works = Array.isArray(resp.data?.results) ? resp.data.results : [];
    return works
      .filter((w: any) => w?.title)
      .map((w: any) => {
        const firstAuthor = w.authorships?.[0]?.author?.display_name || 'Research Consortium';
        const year = w.publication_year || '';
        const doi = typeof w.doi === 'string' ? w.doi : '';
        const cites = typeof w.cited_by_count === 'number' ? `, ${w.cited_by_count} citations` : '';
        return {
          title: String(w.title),
          url: doi || `https://openalex.org/works?filter=title.search:${encodeURIComponent(w.title)}`,
          content: `${firstAuthor} "${w.title}" (${year}${cites})${doi ? ` DOI: ${doi.replace('https://doi.org/', '')}` : ''}`,
          score: 0.92,
          provider: 'openalex' as const,
          published: year ? String(year) : undefined,
        };
      });
  } catch {
    return [];
  }
}

/**
 * Fetches live, verifiable knowledge from keyless public sources (Wikipedia, DuckDuckGo, HN, OpenAlex)
 * plus optional Gemini grounding when configured. Strictly cached with SWR.
 */
export async function fetchGroundedKnowledge(
  rawQuery: string,
  options: { includeAcademic?: boolean; preferGemini?: boolean; deadlineMs?: number } = {},
): Promise<GroundedKnowledgeResult> {
  const query = String(rawQuery || '').trim();
  const topic = cleanSearchTopic(query) || query;
  const cacheKey = `${options.includeAcademic ? 'acad' : 'gen'}:${topic.toLowerCase()}`;

  const { value } = await knowledgeCache.getOrLoad(
    cacheKey,
    180_000,
    900_000,
    async () => {
      const deadline = options.deadlineMs ?? 2750;

      if (options.preferGemini !== false && getGeminiApiKey()) {
        const gem = await queryGeminiGrounded(
          'Provide an accurate, factual, concise, verifiable response using authoritative sources. Do not fabricate numbers or dates.',
          query,
          true,
          deadline,
        );
        if (gem && gem.text) {
          return {
            answer: gem.text,
            citations: gem.sources.map(s => s.url),
            hits: gem.sources,
            provider: 'gemini-grounded',
            grounded: true,
          };
        }
      }

      const work = Promise.allSettled([
        fetchWikipediaExtract(topic),
        fetchDuckDuckGoInstant(topic),
        fetchHackerNewsHits(topic),
        options.includeAcademic ? fetchOpenAlexWorks(topic) : Promise.resolve([]),
      ]).then(([wikiRes, ddgRes, hnRes, oaRes]) => {
        const hits: KnowledgeSourceHit[] = [];
        if (wikiRes.status === 'fulfilled' && wikiRes.value) hits.push(wikiRes.value);
        if (ddgRes.status === 'fulfilled' && ddgRes.value) hits.push(ddgRes.value);
        if (oaRes.status === 'fulfilled' && Array.isArray(oaRes.value)) hits.push(...oaRes.value);
        if (hnRes.status === 'fulfilled' && Array.isArray(hnRes.value)) hits.push(...hnRes.value);

        const primaryText = hits
          .filter(h => h.provider === 'wikipedia' || h.provider === 'duckduckgo')
          .map(h => h.content)
          .find(Boolean) || hits[0]?.content || '';

        return {
          answer: primaryText,
          citations: hits.map(h => h.url).filter(Boolean).slice(0, 5),
          hits: hits.slice(0, 6),
          provider: hits[0]?.provider || 'none',
          grounded: hits.length > 0 && Boolean(primaryText),
        };
      });

      return withDeadline(work, deadline, {
        answer: '',
        citations: [],
        hits: [],
        provider: 'none',
        grounded: false,
      });
    },
    (res) => res.grounded,
  );

  return value;
}

export interface FactCheckVerdictResult {
  verdict: 'verified' | 'false' | 'partially_true' | 'unverified';
  confidence: number;
  answer: string;
  evidence: string;
  sources: string[];
}

/**
 * Evaluates factual claims against live retrieved knowledge sources (and optional Gemini grounding).
 * Checks year mismatches, explicit negations, and shared entity terms rather than blindly returning UNVERIFIED.
 */
export async function verifyClaimGrounded(claim: string): Promise<FactCheckVerdictResult> {
  const cleanClaim = String(claim || '').trim();
  if (!cleanClaim) {
    return {
      verdict: 'unverified',
      confidence: 0.0,
      answer: 'No claim provided for verification.',
      evidence: '',
      sources: [],
    };
  }

  // Optional live Gemini verification first if API key is set
  const gem = await queryGeminiGrounded(
    'Fact-check the claim using Google Search grounding. Start your first sentence with "Verdict: VERIFIED", "Verdict: FALSE", or "Verdict: PARTIALLY_TRUE", then give a 2-sentence evidence-backed explanation with exact dates/figures.',
    cleanClaim,
    true,
    2500,
  );
  if (gem && gem.text) {
    const low = gem.text.toLowerCase();
    let verdict: FactCheckVerdictResult['verdict'] = 'verified';
    if (low.includes('verdict: false') || low.includes('is false') || low.includes('incorrect')) verdict = 'false';
    else if (low.includes('partially')) verdict = 'partially_true';
    else if (low.includes('unverified')) verdict = 'unverified';
    return {
      verdict,
      confidence: verdict === 'unverified' ? 0.72 : 0.96,
      answer: gem.text,
      evidence: gem.text,
      sources: gem.sources.map(s => s.url),
    };
  }

  const grounded = await fetchGroundedKnowledge(cleanClaim, { includeAcademic: true, preferGemini: false, deadlineMs: 2800 });
  if (!grounded.grounded || !grounded.answer) {
    return {
      verdict: 'unverified',
      confidence: 0.55,
      answer: `Fact check for claim "${cleanClaim.slice(0, 180)}": Verdict: UNVERIFIED — no authoritative primary record returned within verification window.`,
      evidence: '',
      sources: [],
    };
  }

  const evidence = grounded.answer;
  const evLow = evidence.toLowerCase();
  const claimLow = cleanClaim.toLowerCase();

  // Check year contradictions (e.g. claim says "launched in 2019", Wikipedia says "2015")
  const claimYears: string[] = cleanClaim.match(/\b(?:19|20)\d{2}\b/g) || [];
  const evYears: string[] = evidence.match(/\b(?:19|20)\d{2}\b/g) || [];
  const yearMismatch = claimYears.length > 0 && evYears.length > 0 && !claimYears.some((y) => evYears.includes(y));

  // Check explicit negation contradictions
  const claimHasNegation = /\b(never|not|no|cannot|impossible|zero|false)\b/i.test(claimLow);
  const contentTokens = claimLow
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !['that', 'this', 'with', 'from', 'have', 'were', 'been', 'what', 'when', 'where', 'which', 'about', 'claim', 'true', 'false'].includes(w));

  const matchedTokens = contentTokens.filter(t => evLow.includes(t));
  const coverage = contentTokens.length > 0 ? matchedTokens.length / contentTokens.length : 0;

  let verdict: FactCheckVerdictResult['verdict'] = 'partially_true';
  let confidence = 0.85;

  if (yearMismatch) {
    verdict = 'false';
    confidence = 0.90;
  } else if (claimHasNegation && coverage >= 0.4 && !/\b(never|not|no)\b/i.test(evLow)) {
    verdict = 'false';
    confidence = 0.88;
  } else if (coverage >= 0.5) {
    verdict = 'verified';
    confidence = 0.93;
  } else if (coverage >= 0.25) {
    verdict = 'partially_true';
    confidence = 0.86;
  } else {
    verdict = 'unverified';
    confidence = 0.68;
  }

  const verdictLabel = verdict.toUpperCase().replace('_', ' ');
  const answer = `Fact check for claim "${cleanClaim.slice(0, 180)}": Verdict: ${verdictLabel}. Evidence from ${grounded.provider}: ${evidence.slice(0, 600)}`;

  return {
    verdict,
    confidence,
    answer,
    evidence,
    sources: grounded.citations,
  };
}
