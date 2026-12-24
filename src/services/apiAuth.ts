/**
 * Login próprio (fase 3): sessão contra a API em server/. Só é usada quando VITE_API_URL existe.
 *
 * A sessão (access token curto + refresh token) fica em localStorage na chave `api_session`.
 * Trade-off conhecido: localStorage é legível por qualquer script da página (XSS). Cookie
 * httpOnly seria mais forte, mas exige API e front no mesmo site; fica como melhoria futura.
 */
import { API_URL, ApiError, USE_API, setApiTokenProvider } from './apiClient';

export interface ApiUser {
  id: string;
  email: string | null;
  nome: string | null;
  role: string;
}

interface Session {
  accessToken: string;
  refreshToken: string;
  /** epoch ms em que o access token expira */
  expiresAt: number;
  user: ApiUser;
}

interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: ApiUser;
}

const KEY = 'api_session';

function read(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return s && typeof s.accessToken === 'string' && typeof s.refreshToken === 'string' ? s : null;
  } catch {
    return null;
  }
}

function write(s: Session | null): void {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    // armazenamento indisponível: a sessão vale só até recarregar
  }
}

const fromResponse = (r: SessionResponse): Session => ({
  accessToken: r.accessToken,
  refreshToken: r.refreshToken,
  expiresAt: Date.now() + r.expiresIn * 1000,
  user: r.user,
});

/** Chamada sem Bearer às rotas públicas de /api/auth. */
async function authPost<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network', 'Sem conexão com o servidor.');
  }
  if (res.status === 204) return undefined as T;
  let data: { error?: string; message?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    // sem corpo JSON
  }
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? `Erro ${res.status} do servidor`);
  return data as T;
}

// Uma renovação por vez: várias requisições com token vencido compartilham a mesma promessa.
// O refresh token gira a cada uso; duas renovações paralelas derrubariam a sessão.
let refreshing: Promise<Session | null> | null = null;

async function refreshSession(): Promise<Session | null> {
  const current = read();
  if (!current) return null;
  refreshing ??= (async () => {
    try {
      const next = fromResponse(await authPost<SessionResponse>('/refresh', { refreshToken: current.refreshToken }));
      write(next);
      return next;
    } catch (err) {
      // 401/403 = sessão morta de verdade. Erro de rede não apaga a sessão: tenta de novo depois.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) write(null);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Access token válido; renova antes de vencer (margem de 30 s). */
export async function getAccessToken(): Promise<string | null> {
  const s = read();
  if (!s) return null;
  if (s.expiresAt - Date.now() > 30_000) return s.accessToken;
  return (await refreshSession())?.accessToken ?? null;
}

export const hasApiSession = (): boolean => read() !== null;
export const getStoredApiUser = (): ApiUser | null => read()?.user ?? null;

export async function apiLogin(email: string, password: string): Promise<ApiUser> {
  const s = fromResponse(await authPost<SessionResponse>('/login', { email, password }));
  write(s);
  return s.user;
}

export async function apiRegister(email: string, password: string, nome: string): Promise<ApiUser> {
  const s = fromResponse(await authPost<SessionResponse>('/register', { email, password, nome }));
  write(s);
  return s.user;
}

/** Login/cadastro com Google: `idToken` vem do Google Identity Services no navegador. */
export async function apiGoogleLogin(idToken: string): Promise<ApiUser> {
  const s = fromResponse(await authPost<SessionResponse>('/google', { idToken }));
  write(s);
  return s.user;
}

export async function apiLogout(): Promise<void> {
  const s = read();
  write(null);
  if (s) await authPost('/logout', { refreshToken: s.refreshToken }).catch(() => undefined);
}

/** Confere e-mail+senha sem trocar a sessão atual. */
export async function apiVerifyCredentials(email: string, password: string): Promise<boolean> {
  try {
    const r = await authPost<SessionResponse>('/login', { email, password });
    await authPost('/logout', { refreshToken: r.refreshToken }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

/** Troca a senha. O servidor encerra todas as sessões, então entramos de novo com a senha nova. */
export async function apiChangePassword(currentPassword: string, newPassword: string): Promise<void> {
  const s = read();
  const token = await getAccessToken();
  if (!s || !token) throw new ApiError(401, 'unauthenticated', 'Sessão não encontrada. Faça login novamente.');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/auth/password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  } catch {
    throw new ApiError(0, 'network', 'Sem conexão com o servidor.');
  }
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new ApiError(res.status, d.error ?? 'error', d.message ?? `Erro ${res.status} do servidor`);
  }
  if (s.user.email) await apiLogin(s.user.email, newPassword);
  else write(null);
}

if (USE_API) {
  // Sem sessão própria, cai no token manual de desenvolvimento (localStorage.api_token).
  setApiTokenProvider(async () => {
    if (hasApiSession()) {
      const token = await getAccessToken();
      // Sessão ainda guardada mas sem token novo: a renovação falhou por rede, não por login.
      if (!token && hasApiSession()) throw new ApiError(0, 'network', 'Sem conexão com o servidor.');
      return token;
    }
    try {
      return localStorage.getItem('api_token');
    } catch {
      return null;
    }
  });
}
