import crypto from 'crypto';
import axios from 'axios';
import {
  httpConfig,
  recordProviderTelemetry,
  sanitizeSecretError,
  SWRMapCache,
} from './oracle_utils';

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const PREFERRED_FLASH_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-3-flash',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

const FALLBACK_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash',
];

const EXCLUDED_MODEL_SUFFIX = /(tts|image|audio|live|embedding|robotics|imagen|veo|aqa)/i;

interface DiscoveredModelsEntry {
  models: string[];
  verifiedByApi: boolean;
  authFailure: boolean;
}

const discoveryCache = new SWRMapCache<DiscoveredModelsEntry>(16);
const workingModelByKeyHash = new Map<string, string>();
const groundingCooldownByKeyHash = new Map<string, number>();
const quotaCooldownByKeyHash = new Map<string, number>();

export interface GeminiGroundingSource {
  title: string;
  url: string;
  score: number;
}

export interface GeminiCallOptions {
  prompt: string;
  useSearchGrounding?: boolean;
  timeoutMs?: number;
  maxSources?: number;
  temperature?: number;
  onFailure?: (diag: { model: string; status: number | null; providerMessage: string }) => void;
}

export interface GeminiCallResult {
  text: string;
  model: string;
  grounded: boolean;
  sources: GeminiGroundingSource[];
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key || null;
}

export function getExplicitGeminiModel(): string | null {
  const model = process.env.GEMINI_SEARCH_MODEL?.trim();
  if (!model || model.toLowerCase() === 'auto') return null;
  return model;
}

function hashKey(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

export function resetGeminiClientState(): void {
  workingModelByKeyHash.clear();
  groundingCooldownByKeyHash.clear();
  quotaCooldownByKeyHash.clear();
}

export function isGroundingTemporarilyBlocked(apiKey: string): boolean {
  const until = groundingCooldownByKeyHash.get(hashKey(apiKey)) ?? 0;
  return Date.now() < until;
}

export function isQuotaTemporarilyBlocked(apiKey: string): boolean {
  const until = quotaCooldownByKeyHash.get(hashKey(apiKey)) ?? 0;
  return Date.now() < until;
}

export function rankGeminiFlashModels(rawModels: any[]): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const entry of Array.isArray(rawModels) ? rawModels : []) {
    const methods: string[] = Array.isArray(entry?.supportedGenerationMethods)
      ? entry.supportedGenerationMethods
      : [];
    if (methods.length > 0 && !methods.includes('generateContent')) continue;

    const shortId = String(entry?.name || entry?.baseModelId || '')
      .replace(/^models\//, '')
      .trim();
    if (!shortId || seen.has(shortId)) continue;
    if (!shortId.toLowerCase().includes('flash')) continue;
    if (EXCLUDED_MODEL_SUFFIX.test(shortId)) continue;

    seen.add(shortId);
    candidates.push(shortId);
  }

  candidates.sort((a, b) => {
    const idxA = PREFERRED_FLASH_MODELS.indexOf(a);
    const idxB = PREFERRED_FLASH_MODELS.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    // Prefer newer semantic version numbers if unlisted
    return b.localeCompare(a, undefined, { numeric: true });
  });

  return candidates;
}

async function resolveCandidateModels(apiKey: string): Promise<{ models: string[]; authFailure: boolean }> {
  const explicit = getExplicitGeminiModel();
  if (explicit) {
    return { models: [explicit], authFailure: false };
  }

  const keyId = hashKey(apiKey);
  const pinned = workingModelByKeyHash.get(keyId);

  const { value } = await discoveryCache.getOrLoad(
    keyId,
    1_800_000,
    7_200_000,
    async (): Promise<DiscoveredModelsEntry> => {
      try {
        const resp = await axios.get(
          `${GEMINI_API_BASE}?pageSize=100`,
          httpConfig(3500, { headers: { 'x-goog-api-key': apiKey } }),
        );
        const ranked = rankGeminiFlashModels(resp.data?.models);
        recordProviderTelemetry('gemini', {
          available_flash_models: ranked.slice(0, 10),
        });
        if (ranked.length > 0) {
          return { models: ranked, verifiedByApi: true, authFailure: false };
        }
        return { models: FALLBACK_CANDIDATES, verifiedByApi: false, authFailure: false };
      } catch (err: any) {
        const status = Number.isFinite(err?.response?.status) ? Number(err.response.status) : null;
        const msg = extractProviderErrorMessage(err);
        const isAuth = status === 400 || status === 401 || status === 403;
        if (isAuth) {
          recordProviderTelemetry('gemini', {
            last_status: 'error',
            last_http_status: status,
            last_error: `Model list check failed: ${msg}`,
          });
        }
        return { models: FALLBACK_CANDIDATES, verifiedByApi: false, authFailure: isAuth };
      }
    },
    (res) => res.verifiedByApi,
  );

  if (pinned && value.models.includes(pinned)) {
    return {
      models: [pinned, ...value.models.filter((m) => m !== pinned)],
      authFailure: value.authFailure,
    };
  }
  return { models: value.models, authFailure: value.authFailure };
}

function extractProviderErrorMessage(error: any): string {
  const raw = error?.response?.data?.error?.message
    ?? error?.response?.data?.message
    ?? error?.message
    ?? 'Gemini request failed';
  return sanitizeSecretError(raw);
}

function extractGeminiText(data: any): string {
  const parts = Array.isArray(data?.candidates?.[0]?.content?.parts)
    ? data.candidates[0].content.parts
    : [];
  return parts
    .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join(' ')
    .trim();
}

function extractGeminiSources(data: any, maxSources: number): GeminiGroundingSource[] {
  const metadata = data?.candidates?.[0]?.groundingMetadata;
  const chunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];
  const supports = Array.isArray(metadata?.groundingSupports) ? metadata.groundingSupports : [];
  const supportedChunkIndexes = new Set<number>();

  for (const support of supports) {
    for (const index of Array.isArray(support?.groundingChunkIndices) ? support.groundingChunkIndices : []) {
      if (Number.isInteger(index)) supportedChunkIndexes.add(index);
    }
  }

  const seen = new Set<string>();
  const results: GeminiGroundingSource[] = [];

  chunks.forEach((chunk: any, index: number) => {
    const web = chunk?.web;
    const url = typeof web?.uri === 'string' ? web.uri : '';
    if (!url || seen.has(url)) return;
    seen.add(url);
    results.push({
      title: String(web?.title || url).slice(0, 300),
      url,
      score: supportedChunkIndexes.has(index) ? 1 : 0.75,
    });
  });

  return results.slice(0, maxSources);
}

/**
 * Shared Gemini generateContent client supporting explicit GEMINI_SEARCH_MODEL overrides
 * or automatic active-model discovery via GET /v1beta/models.
 */
export async function callGeminiContent(options: GeminiCallOptions): Promise<GeminiCallResult | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const useGrounding = options.useSearchGrounding !== false;
  const keyId = hashKey(apiKey);
  if (isQuotaTemporarilyBlocked(apiKey)) {
    return null;
  }
  if (useGrounding && isGroundingTemporarilyBlocked(apiKey)) {
    return null;
  }

  const timeoutMs = options.timeoutMs ?? 6000;
  const maxSources = options.maxSources ?? 5;
  const { models, authFailure } = await resolveCandidateModels(apiKey);

  // If GET /v1beta/models already rejected the API key (400/401/403), skip redundant calls
  if (authFailure && !getExplicitGeminiModel()) {
    return null;
  }

  // Respect single-model behavior when GEMINI_SEARCH_MODEL is explicitly set; otherwise try up to 3 active models
  const attempts = getExplicitGeminiModel() ? models.slice(0, 1) : models.slice(0, 3);
  let sawAll429 = attempts.length > 0;

  for (const model of attempts) {
    const generationConfig: Record<string, any> = {
      temperature: options.temperature ?? 0.1,
    };
    if (/^gemini-3\.[68]|^gemini-3-flash/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
    }
    const payload: any = {
      contents: [{
        role: 'user',
        parts: [{ text: options.prompt }],
      }],
      generationConfig,
    };
    if (useGrounding) {
      payload.tools = [{ google_search: {} }];
    }

    try {
      const response = await axios.post(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
        payload,
        httpConfig(timeoutMs, {
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
          },
        }),
      );

      const data = response.data || {};
      const text = extractGeminiText(data);
      if (!text) continue;

      if (!getExplicitGeminiModel()) {
        workingModelByKeyHash.set(keyId, model);
      }

      const sources = useGrounding ? extractGeminiSources(data, maxSources) : [];
      recordProviderTelemetry('gemini', {
        active_model: model,
        last_status: 'ok',
        last_http_status: 200,
        last_error: null,
        ...(useGrounding ? { grounding_status: 'ok', grounding_error: null } : {}),
      });

      return {
        text,
        model,
        grounded: useGrounding && sources.length > 0,
        sources,
      };
    } catch (error: any) {
      const status = Number.isFinite(error?.response?.status) ? Number(error.response.status) : null;
      const providerMessage = extractProviderErrorMessage(error);
      const isModelNotFound = status === 404 || /not found|not supported for generateContent|deprecated/i.test(providerMessage);
      const isBadKey = /api key not valid|invalid api key|key expired|api_key_invalid/i.test(providerMessage);
      const isTimeout = status === null && /timeout|econnaborted|etimedout/i.test(providerMessage);
      const isRateLimited = !useGrounding && status === 429;
      if (status !== 429) sawAll429 = false;
      const isGroundingDenied = useGrounding && (status === 400 || status === 403 || status === 429) && !isModelNotFound && !isBadKey;

      if (isGroundingDenied) {
        groundingCooldownByKeyHash.set(keyId, Date.now() + 180_000);
        if (status === 429 && /exceeded your current quota|plan and billing/i.test(providerMessage)) {
          quotaCooldownByKeyHash.set(keyId, Date.now() + 180_000);
        }
        recordProviderTelemetry('gemini', {
          active_model: workingModelByKeyHash.get(keyId) ?? model,
          grounding_status: 'unavailable_or_restricted',
          grounding_error: `HTTP ${status}: ${providerMessage}`,
          last_status: 'error',
          last_http_status: status,
          last_error: providerMessage,
        });
        options.onFailure?.({ model, status, providerMessage });
        return null;
      }

      recordProviderTelemetry('gemini', {
        last_status: 'error',
        last_http_status: status,
        last_error: `${model}: ${providerMessage}`,
      });
      options.onFailure?.({ model, status, providerMessage });

      // Continue to next discovered model when rejected/retired, timed out, or per-model rate-limited
      if ((!isModelNotFound && !isTimeout && !isRateLimited) || isBadKey) {
        return null;
      }
    }
  }

  if (sawAll429) {
    quotaCooldownByKeyHash.set(keyId, Date.now() + 180_000);
  }

  return null;
}
