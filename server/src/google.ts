import { OAuth2Client } from 'google-auth-library';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  nome: string | null;
}

/**
 * Verifica a assinatura, o emissor e o público (client id) de um id_token do Google
 * Identity Services, sem fazer nenhuma chamada de rede além de buscar as chaves públicas
 * do Google (cacheadas pela própria biblioteca). Lança se o token for inválido, expirado,
 * ou não tiver sido emitido para este client id.
 */
export async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleIdentity> {
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({ idToken, audience: clientId });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email) throw new Error('Token do Google sem sub ou e-mail');
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified ?? false,
    nome: payload.name ?? null,
  };
}
