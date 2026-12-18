/**
 * OAuth do Google via Google Identity Services (GIS), sem depender do Firebase.
 *
 * Dois fluxos independentes, porque são coisas diferentes para o Google:
 *  - Login: `initGoogleSignIn` + `renderGoogleButton` pedem um ID token (JWT assinado pelo
 *    Google, confirma quem é a pessoa) e mandam para `apiGoogleLogin`, que valida no servidor.
 *  - Acesso ao Calendar: `requestCalendarAccessToken` pede um access token OAuth com escopo
 *    de Calendar, usado direto no navegador contra a API do Google (como já era com o
 *    Firebase antes) — o servidor nunca vê esse token.
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const CALENDAR_SCOPES = 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (resp: { credential: string }) => void; auto_select?: boolean }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          prompt: (momentListener?: (notification: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean }) => void) => void;
          cancel: () => void;
        };
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

let scriptPromise: Promise<void> | null = null;

/** Injeta o script do GIS uma única vez, mesmo com chamadas concorrentes. */
function loadGis(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const existing = document.getElementById('google-identity-script');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Falha ao carregar o script do Google')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-identity-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Falha ao carregar o script do Google'));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function requireClientId(): string {
  if (!CLIENT_ID) throw new Error('VITE_GOOGLE_CLIENT_ID não configurado');
  return CLIENT_ID;
}

/**
 * Renderiza o botão oficial "Entrar com Google" dentro de `container`. O GIS não permite
 * um popup de ID token disparado por um botão com nosso próprio estilo — só o botão
 * oficial (ou o One Tap) consegue abrir a seleção de conta. `onIdToken` recebe o id_token
 * para mandar a `apiGoogleLogin`.
 */
export async function renderGoogleButton(
  container: HTMLElement,
  onIdToken: (idToken: string) => void,
  options: Record<string, unknown> = {},
): Promise<void> {
  await loadGis();
  const google = window.google;
  if (!google) throw new Error('Google Identity Services não carregou');
  google.accounts.id.initialize({
    client_id: requireClientId(),
    callback: (resp) => onIdToken(resp.credential),
  });
  google.accounts.id.renderButton(container, { theme: 'outline', size: 'large', width: 320, ...options });
}

/**
 * Login com um botão com nosso próprio estilo (o GIS só abre a seleção de conta a partir
 * do botão oficial ou do One Tap — não de um clique num elemento qualquer). Usa o One Tap
 * programático: funciona a partir de um clique, sem exigir o botão oficial do Google.
 */
export function signInWithGooglePrompt(): Promise<string> {
  return loadGis().then(
    () =>
      new Promise<string>((resolve, reject) => {
        const google = window.google;
        if (!google) return reject(new Error('Google Identity Services não carregou'));
        google.accounts.id.initialize({
          client_id: requireClientId(),
          callback: (resp) => resolve(resp.credential),
        });
        google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            reject(new Error('Login com Google cancelado ou bloqueado pelo navegador.'));
          }
        });
      }),
  );
}

const CALENDAR_TOKEN_KEY = 'google_calendar_access_token';

/** Token de acesso ao Calendar já obtido nesta aba, se houver (não sobrevive a reabrir o navegador). */
export function getCalendarAccessToken(): string | null {
  try {
    return sessionStorage.getItem(CALENDAR_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearCalendarAccessToken(): void {
  try {
    sessionStorage.removeItem(CALENDAR_TOKEN_KEY);
  } catch {
    // armazenamento indisponível
  }
}

/**
 * Pede um access token OAuth com escopo de Google Calendar, via popup de consentimento.
 * Precisa de interação do usuário (botão de clique) para o navegador não bloquear o popup.
 * Guarda o token em sessionStorage para `getCalendarAccessToken` encontrar depois.
 */
export function requestCalendarAccessToken(): Promise<string> {
  return loadGis().then(
    () =>
      new Promise<string>((resolve, reject) => {
        const google = window.google;
        if (!google) return reject(new Error('Google Identity Services não carregou'));
        const client = google.accounts.oauth2.initTokenClient({
          client_id: requireClientId(),
          scope: CALENDAR_SCOPES,
          callback: (resp) => {
            if (resp.access_token) {
              try {
                sessionStorage.setItem(CALENDAR_TOKEN_KEY, resp.access_token);
              } catch {
                // armazenamento indisponível: o token ainda é devolvido, só não fica em cache
              }
              resolve(resp.access_token);
            } else {
              reject(new Error(resp.error ?? 'Não foi possível obter acesso ao Google Calendar'));
            }
          },
        });
        client.requestAccessToken();
      }),
  );
}
