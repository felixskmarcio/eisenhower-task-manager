import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp } from './helpers.js';

// google-auth-library faz uma chamada de rede real para buscar as chaves públicas do
// Google; nos testes, trocamos verifyIdToken por um mock controlado por payload.mockResolvedValue.
const payload = vi.hoisted(() => ({ mockResolvedValue: undefined as unknown, mockRejectedValue: undefined as unknown }));
vi.mock('google-auth-library', () => ({
  OAuth2Client: vi.fn().mockImplementation(() => ({
    verifyIdToken: vi.fn().mockImplementation(async () => {
      if (payload.mockRejectedValue) throw payload.mockRejectedValue;
      return { getPayload: () => payload.mockResolvedValue };
    }),
  })),
}));

function mockGoogleToken(p: { sub: string; email: string; email_verified?: boolean; name?: string } | null) {
  payload.mockResolvedValue = p;
  payload.mockRejectedValue = undefined;
}
function mockGoogleTokenInvalid() {
  payload.mockRejectedValue = new Error('token inválido');
}

let app: Awaited<ReturnType<typeof createTestApp>>['app'];
let db: Awaited<ReturnType<typeof createTestApp>>['db'];
beforeAll(async () => {
  ({ app, db } = await createTestApp({ googleClientId: 'test-client-id' }));
}, 30_000);

beforeEach(() => {
  payload.mockResolvedValue = undefined;
  payload.mockRejectedValue = undefined;
});

const google = (idToken = 'qualquer-token-no-formato-certo') => request(app).post('/api/auth/google').send({ idToken });

describe('login com Google', () => {
  it('cria perfil e google_identities no primeiro login, e devolve sessão', async () => {
    mockGoogleToken({ sub: 'sub-1', email: 'bia@example.com', email_verified: true, name: 'Bia' });
    const r = await google();
    expect(r.status).toBe(200);
    expect(r.body.user).toMatchObject({ email: 'bia@example.com', nome: 'Bia', role: 'USER' });

    const link = (await db.query<{ user_id: string }>('SELECT user_id FROM google_identities WHERE google_sub = $1', ['sub-1'])).rows[0];
    expect(link?.user_id).toBe(r.body.user.id);

    const me = await request(app).get('/api/profile').set('Authorization', `Bearer ${r.body.accessToken}`);
    expect(me.status).toBe(200);
  });

  it('logar de novo com o mesmo sub reaproveita o mesmo perfil, sem duplicar', async () => {
    mockGoogleToken({ sub: 'sub-2', email: 'carlos@example.com', email_verified: true, name: 'Carlos' });
    const first = await google();
    mockGoogleToken({ sub: 'sub-2', email: 'carlos@example.com', email_verified: true, name: 'Carlos' });
    const second = await google();
    expect(second.body.user.id).toBe(first.body.user.id);
    const { rows } = await db.query('SELECT 1 FROM google_identities WHERE google_sub = $1', ['sub-2']);
    expect(rows.length).toBe(1);
  });

  it('e-mail de conta com senha: não vincula (quem cadastrou pode não ser o dono do e-mail)', async () => {
    await request(app).post('/api/auth/register').send({ email: 'duda@example.com', password: 'senha-forte-123', nome: 'Duda' });
    mockGoogleToken({ sub: 'sub-duda', email: 'duda@example.com', email_verified: true, name: 'Duda' });
    const r = await google();
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('password_account_exists');
    expect((await db.query('SELECT 1 FROM google_identities WHERE google_sub = $1', ['sub-duda'])).rows).toHaveLength(0);
  });

  it('perfil sem senha (importado) com o mesmo e-mail é vinculado, sem duplicar', async () => {
    await db.query(`INSERT INTO profiles (id, nome, email, role, active) VALUES ('importado-1', 'Gil', 'gil@example.com', 'USER', true)`);
    mockGoogleToken({ sub: 'sub-gil', email: 'gil@example.com', email_verified: true, name: 'Gil' });
    const r = await google();
    expect(r.status).toBe(200);
    expect(r.body.user.id).toBe('importado-1');
  });

  it('e-mail de conta existente mas NÃO verificado pelo Google: não vincula, cria perfil novo', async () => {
    const reg = await request(app).post('/api/auth/register').send({ email: 'erik@example.com', password: 'senha-forte-123', nome: 'Erik' });
    mockGoogleToken({ sub: 'sub-erik', email: 'erik@example.com', email_verified: false, name: 'Erik' });
    const r = await google();
    expect(r.status).toBe(200);
    expect(r.body.user.id).not.toBe(reg.body.user.id);
  });

  it('token do Google inválido dá 401', async () => {
    mockGoogleTokenInvalid();
    expect((await google()).status).toBe(401);
  });

  it('perfil desativado pelo administrador não consegue logar com Google', async () => {
    mockGoogleToken({ sub: 'sub-fe', email: 'fe@example.com', email_verified: true, name: 'Fe' });
    const r = await google();
    await db.query('UPDATE profiles SET active = false WHERE id = $1', [r.body.user.id]);
    mockGoogleToken({ sub: 'sub-fe', email: 'fe@example.com', email_verified: true, name: 'Fe' });
    expect((await google()).status).toBe(403);
  });

  it('sem GOOGLE_CLIENT_ID configurado no servidor, a rota recusa com 501', async () => {
    const { app: appSemGoogle } = await createTestApp();
    mockGoogleToken({ sub: 'sub-x', email: 'x@example.com', email_verified: true });
    expect((await request(appSemGoogle).post('/api/auth/google').send({ idToken: 'abc' })).status).toBe(501);
  });
});
