function resolveApiConfig() {
  const rawEnv = (import.meta.env.VITE_API_BASE_URL || '').trim();
  const isProd = Boolean(import.meta.env.PROD);

  if (!rawEnv) {
    if (isProd) {
      return {
        baseUrl: '',
        configError:
          'VITE_API_BASE_URL is not configured for this production build. Set it to your deployed FastAPI URL.',
        errorCode: 'MISSING_API_URL',
      };
    }
    return {
      baseUrl: 'http://127.0.0.1:8000',
      configError: null,
      errorCode: null,
    };
  }

  const normalized = rawEnv.replace(/\/+$/, '');
  // Support same-origin relative API paths (e.g., "/api" when deployed via Vercel Services).
  if (normalized.startsWith('/')) {
    if (normalized.startsWith('//')) {
      return {
        baseUrl: normalized,
        configError: `VITE_API_BASE_URL ("${rawEnv}") cannot be a protocol-relative URL.`,
        errorCode: 'INVALID_API_URL',
      };
    }
    return {
      baseUrl: normalized,
      configError: null,
      errorCode: null,
    };
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      baseUrl: normalized,
      configError: `VITE_API_BASE_URL ("${rawEnv}") is not a valid URL.`,
      errorCode: 'INVALID_API_URL',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      baseUrl: normalized,
      configError: `VITE_API_BASE_URL must use http:// or https:// (received "${parsed.protocol}").`,
      errorCode: 'INVALID_API_URL',
    };
  }

  if (isProd && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
    return {
      baseUrl: normalized,
      configError:
        'Production build is configured to use localhost. Set VITE_API_BASE_URL to your deployed backend URL.',
      errorCode: 'INVALID_PROD_API_URL',
    };
  }

  return {
    baseUrl: normalized,
    configError: null,
    errorCode: null,
  };
}

const API_CONFIG = resolveApiConfig();
export const API_BASE_URL = API_CONFIG.baseUrl;
export const API_CONFIG_ERROR = API_CONFIG.configError;
export const API_CONFIG_ERROR_CODE = API_CONFIG.errorCode;

export class ApiError extends Error {
  constructor(message, { status = 0, errorCode = 'NETWORK_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function createLinkedController(timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const cleanup = () => {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  return { signal: controller.signal, didTimeout: () => timedOut, cleanup };
}

/**
 * Check FastAPI backend liveness via GET ${API_BASE_URL}/health.
 * Returns status='online' ONLY when HTTP 200 and JSON payload contains `{ status: "ok" }`.
 * Completely independent of Gemini AI availability.
 */
export async function checkBackendHealth({ timeoutMs = 5000, signal: externalSignal } = {}) {
  if (API_CONFIG.configError) {
    return {
      status: 'offline',
      error: API_CONFIG.configError,
      errorCode: API_CONFIG.errorCode,
    };
  }

  const linked = createLinkedController(timeoutMs, externalSignal);
  try {
    const res = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: linked.signal,
    });

    if (!res.ok) {
      return {
        status: 'offline',
        error: `Backend health check returned HTTP ${res.status} from ${API_BASE_URL}/health.`,
        errorCode: 'HTTP_ERROR',
      };
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      return {
        status: 'offline',
        error: `Backend at ${API_BASE_URL}/health returned non-JSON content.`,
        errorCode: 'INVALID_HEALTH_RESPONSE',
      };
    }

    if (!data || data.status !== 'ok') {
      return {
        status: 'offline',
        error: `Unexpected response from ${API_BASE_URL}/health (expected {"status":"ok"}).`,
        errorCode: 'INVALID_HEALTH_RESPONSE',
      };
    }

    return {
      status: 'online',
      error: null,
      errorCode: null,
    };
  } catch (err) {
    if (externalSignal?.aborted && !linked.didTimeout()) {
      return { status: 'aborted', error: null, errorCode: 'ABORTED' };
    }
    if (linked.didTimeout()) {
      return {
        status: 'offline',
        error: `Backend health check timed out after ${Math.round(timeoutMs / 1000)}s (${API_BASE_URL}/health).`,
        errorCode: 'TIMEOUT',
      };
    }
    return {
      status: 'offline',
      error: `Cannot reach backend at ${API_BASE_URL}. Confirm FastAPI is running and CORS allows ${window.location.origin}.`,
      errorCode: 'UNREACHABLE_OR_CORS',
    };
  } finally {
    linked.cleanup();
  }
}

/**
 * Check Gemini AI readiness separately via GET ${API_BASE_URL}/health/ai.
 * Defaults to verify=false (zero external API call). Pass verify=true only on explicit user action.
 */
export async function checkAiHealth({ verify = false, timeoutMs = 10000, signal: externalSignal } = {}) {
  if (API_CONFIG.configError) {
    return {
      status: 'unknown',
      configured: false,
      verified: false,
      model: null,
      errorCode: API_CONFIG.errorCode,
      message: API_CONFIG.configError,
    };
  }

  const endpoint = verify ? `${API_BASE_URL}/health/ai?verify=true` : `${API_BASE_URL}/health/ai`;
  const linked = createLinkedController(timeoutMs, externalSignal);

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: linked.signal,
    });

    if (!res.ok) {
      return {
        status: 'error',
        configured: false,
        verified: false,
        model: null,
        errorCode: `HTTP_${res.status}`,
        message: `AI readiness endpoint returned HTTP ${res.status}.`,
      };
    }

    const data = await res.json();
    const allowed = new Set(['configured', 'not_configured', 'unavailable', 'error']);
    if (!data || !allowed.has(data.status)) {
      return {
        status: 'error',
        configured: false,
        verified: false,
        model: null,
        errorCode: 'INVALID_AI_HEALTH',
        message: 'Unexpected response format from /health/ai.',
      };
    }

    return {
      status: data.status,
      configured: Boolean(data.configured),
      verified: Boolean(data.verified),
      model: data.model || null,
      errorCode: data.error_code || null,
      message: data.message || '',
    };
  } catch (err) {
    if (externalSignal?.aborted && !linked.didTimeout()) {
      return { status: 'aborted', configured: false, verified: false, model: null, errorCode: 'ABORTED', message: '' };
    }
    return {
      status: 'unavailable',
      configured: false,
      verified: false,
      model: null,
      errorCode: linked.didTimeout() ? 'AI_HEALTH_TIMEOUT' : 'AI_HEALTH_UNREACHABLE',
      message: linked.didTimeout()
        ? 'AI readiness check timed out.'
        : 'Could not query AI readiness from backend.',
    };
  } finally {
    linked.cleanup();
  }
}

export async function analyzeRequirements(requestText, timeoutMs = 60000) {
  if (API_CONFIG.configError) {
    throw new ApiError(API_CONFIG.configError, {
      status: 0,
      errorCode: API_CONFIG.errorCode,
    });
  }

  const linked = createLinkedController(timeoutMs);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ request_text: requestText }),
      signal: linked.signal,
    });
  } catch (err) {
    if (linked.didTimeout()) {
      throw new ApiError(
        'The analysis request timed out while waiting for the server. Your original request has been preserved; please try again.',
        { status: 504, errorCode: 'CLIENT_TIMEOUT' }
      );
    }
    throw new ApiError(
      `Could not reach the BriefReady backend at ${API_BASE_URL}. Confirm the FastAPI server is running and CORS allows ${window.location.origin}.`,
      { status: 0, errorCode: 'BACKEND_UNAVAILABLE' }
    );
  } finally {
    linked.cleanup();
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.detail ||
      (response.status === 422
        ? 'Please check your input length (10 to 5,000 characters).'
        : `Request failed with status ${response.status}. Please retry.`);
    throw new ApiError(message, {
      status: response.status,
      errorCode: data?.error_code || `HTTP_${response.status}`,
    });
  }

  if (!data || !data.project_brief || !Array.isArray(data.confirmed_requirements)) {
    throw new ApiError(
      'The backend returned an incomplete or unexpected response payload. No partial analysis was displayed.',
      { status: 502, errorCode: 'INVALID_RESPONSE_SHAPE' }
    );
  }

  return data;
}
