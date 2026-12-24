/**
 * Cliente HTTP da API própria (pasta server/). É o único backend do app desde o cutover
 * do Supabase/Firebase: VITE_API_URL é obrigatório.
 */

const rawUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export const API_URL = rawUrl.trim().replace(/\/+$/, '');
export const USE_API = API_URL.length > 0;

const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type TokenProvider = () => string | null | Promise<string | null>;

let tokenProvider: TokenProvider = () => {
  try {
    return localStorage.getItem('api_token');
  } catch {
    return null;
  }
};

/** A fase 3 (login próprio) troca o provedor para entregar o token da sessão. */
export const setApiTokenProvider = (provider: TokenProvider): void => {
  tokenProvider = provider;
};

/** Avisa o app para conferir a sessão (o AuthContext decide se volta ao login). */
export const UNAUTHORIZED_EVENT = 'api:unauthorized';
const notifyUnauthorized = (): void => {
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
};

export async function apiRequest<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const token = await tokenProvider();
  if (!token) notifyUnauthorized();
  if (!token) throw new ApiError(401, 'unauthenticated', 'Sessão da API ausente. Faça login novamente.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'network', 'Sem conexão com o servidor.');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // corpo vazio ou não-JSON: segue com o status
  }

  if (!res.ok) {
    if (res.status === 401) notifyUnauthorized();
    const d = (data ?? {}) as { error?: string; message?: string };
    throw new ApiError(res.status, d.error ?? 'error', d.message ?? `Erro ${res.status} do servidor`);
  }
  return data as T;
}

/**
 * POST multipart (upload de arquivo). Sem Content-Type manual: o navegador define o
 * boundary do multipart sozinho ao ver um FormData no body.
 */
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const token = await tokenProvider();
  if (!token) notifyUnauthorized();
  if (!token) throw new ApiError(401, 'unauthenticated', 'Sessão da API ausente. Faça login novamente.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: formData,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'network', 'Sem conexão com o servidor.');
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // corpo vazio ou não-JSON
  }

  if (!res.ok) {
    if (res.status === 401) notifyUnauthorized();
    const d = (data ?? {}) as { error?: string; message?: string };
    throw new ApiError(res.status, d.error ?? 'error', d.message ?? `Erro ${res.status} do servidor`);
  }
  return data as T;
}

/** Caminhos vindos do servidor (ex.: foto de perfil) são relativos à API, não ao front-end. */
export const resolveApiUrl = (p: string): string => (/^(https?:)?\/\//.test(p) || p.startsWith('data:') ? p : `${API_URL}${p}`);
