/**
 * Minimal API communication layer.
 *
 * Single base URL (no duplicated endpoints). Attaches a Bearer token when
 * available. Throws a typed {@link ApiError}. No feature calls are wired yet;
 * gameplay is still client-local in P01.
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3030/api').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export interface ApiOptions extends Omit<RequestInit, 'body'> {
  token?: string;
  body?: unknown;
}

let authTokenProvider: (() => Promise<string | null> | string | null) | null = null;

/** Register a provider (e.g. Firebase `getIdToken`) once auth is wired. */
export function setAuthTokenProvider(provider: () => Promise<string | null> | string | null): void {
  authTokenProvider = provider;
}

async function resolveToken(explicit?: string): Promise<string | null> {
  if (explicit) return explicit;
  if (authTokenProvider) return await authTokenProvider();
  return null;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, body, headers, ...init } = options;
  const url = path.startsWith('http') ? path : `${API_BASE}/${path.replace(/^\/+/, '')}`;

  const finalHeaders = new Headers(headers);
  if (body !== undefined && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  const bearer = await resolveToken(token);
  if (bearer && !finalHeaders.has('Authorization')) {
    finalHeaders.set('Authorization', `Bearer ${bearer}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: finalHeaders,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
  } catch (e) {
    throw new ApiError(0, `Network error calling ${url}`, (e as Error).message);
  }

  const text = await response.text();
  const data = text ? safeJson(text) : undefined;

  if (!response.ok) {
    throw new ApiError(response.status, `API ${response.status} ${response.statusText} for ${url}`, data ?? text);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const apiClient = {
  baseUrl: API_BASE,
  get: <T>(path: string, o?: ApiOptions) => api<T>(path, { ...o, method: 'GET' }),
  post: <T>(path: string, body?: unknown, o?: ApiOptions) => api<T>(path, { ...o, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, o?: ApiOptions) => api<T>(path, { ...o, method: 'PUT', body }),
  delete: <T>(path: string, o?: ApiOptions) => api<T>(path, { ...o, method: 'DELETE' }),
  getHealth: () => api<{ status: string; service: string }>('health', { method: 'GET' }),
};

export default apiClient;

