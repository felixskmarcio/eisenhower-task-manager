import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './helpers.js';

let app: Awaited<ReturnType<typeof createTestApp>>['app'];
let db: Awaited<ReturnType<typeof createTestApp>>['db'];
beforeAll(async () => {
  ({ app, db } = await createTestApp());
}, 30_000);

const creds = { email: 'ana@example.com', password: 'senha-forte-123', nome: 'Ana' };
const reg = (body: object = creds) => request(app).post('/api/auth/register').send(body);
const login = (email: string, password: string) => request(app).post('/api/auth/login').send({ email, password });

describe('cadastro e login', () => {
  it('cria conta, devolve tokens e o token abre a API', async () => {
    const r = await reg();
    expect(r.status).toBe(201);
    expect(r.body.user).toMatchObject({ email: creds.email, nome: 'Ana', role: 'USER' });
    expect(JSON.stringify(r.body)).not.toContain('password');
    const me = await request(app).get('/api/profile').set('Authorization', `Bearer ${r.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(creds.email);
  }, 30_000);

  it('e-mail repetido (em outra caixa) dá 409', async () => {
    expect((await reg({ ...creds, email: 'ANA@Example.com' })).status).toBe(409);
  });

  it('não grava a senha em texto puro e usa scrypt', async () => {
    const { rows } = await db.query<{ password_hash: string }>('SELECT password_hash FROM credentials WHERE lower(email) = $1', [creds.email]);
    expect(rows[0]!.password_hash.startsWith('scrypt$')).toBe(true);
    expect(rows[0]!.password_hash).not.toContain(creds.password);
  });

  it('cliente não consegue definir role nem active no cadastro', async () => {
    expect((await reg({ email: 'x@example.com', password: 'senha-forte-123', role: 'ADM' })).status).toBe(400);
    expect((await reg({ email: 'y@example.com', password: 'senha-forte-123', active: false })).status).toBe(400);
  });

  it('rejeita senha curta e e-mail inválido', async () => {
    expect((await reg({ email: 'z@example.com', password: 'curta' })).status).toBe(400);
    expect((await reg({ email: 'nao-e-email', password: 'senha-forte-123' })).status).toBe(400);
  });

  it('login correto funciona (e-mail sem diferenciar caixa)', async () => {
    const r = await login('ANA@example.com', creds.password);
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
  }, 30_000);

  it('senha errada e e-mail inexistente dão a mesma resposta', async () => {
    const a = await login(creds.email, 'senha-errada-999');
    const b = await login('ninguem@example.com', 'senha-errada-999');
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  }, 30_000);

  it('usuário desativado não entra, nem com senha certa', async () => {
    await reg({ email: 'off@example.com', password: 'senha-forte-123' });
    await db.query(`UPDATE profiles SET active = false WHERE email = 'off@example.com'`);
    expect((await login('off@example.com', 'senha-forte-123')).status).toBe(403);
  }, 30_000);
});

describe('hash bcrypt importado do Supabase', () => {
  it('entra com o hash antigo e troca para scrypt', async () => {
    const hash = await bcrypt.hash('senha-antiga-123', 10);
    await db.query(`INSERT INTO profiles (id, nome, email, role, active) VALUES ('legacy-1', 'Leg', 'leg@example.com', 'USER', true)`);
    await db.query(`INSERT INTO credentials (user_id, email, password_hash) VALUES ('legacy-1', 'leg@example.com', $1)`, [hash]);
    expect((await login('leg@example.com', 'errada-errada')).status).toBe(401);
    expect((await login('leg@example.com', 'senha-antiga-123')).status).toBe(200);
    const { rows } = await db.query<{ password_hash: string }>(`SELECT password_hash FROM credentials WHERE user_id = 'legacy-1'`);
    expect(rows[0]!.password_hash.startsWith('scrypt$')).toBe(true);
    expect((await login('leg@example.com', 'senha-antiga-123')).status).toBe(200);
  }, 30_000);
});

describe('refresh token', () => {
  it('rotaciona; o antigo deixa de valer e reuso derruba todas as sessões', async () => {
    const first = (await login(creds.email, creds.password)).body;
    const second = await request(app).post('/api/auth/refresh').send({ refreshToken: first.refreshToken });
    expect(second.status).toBe(200);
    expect(second.body.refreshToken).not.toBe(first.refreshToken);

    // reuso do token já consumido: recusa e revoga a sessão nova também
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: first.refreshToken });
    expect(reuse.status).toBe(401);
    const after = await request(app).post('/api/auth/refresh').send({ refreshToken: second.body.refreshToken });
    expect(after.status).toBe(401);
  }, 30_000);

  it('logout invalida o refresh token', async () => {
    const s = (await login(creds.email, creds.password)).body;
    expect((await request(app).post('/api/auth/logout').send({ refreshToken: s.refreshToken })).status).toBe(204);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken })).status).toBe(401);
  }, 30_000);

  it('token inventado é recusado', async () => {
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: 'x'.repeat(43) })).status).toBe(401);
  });

  it('usuário desativado não renova', async () => {
    await reg({ email: 'off2@example.com', password: 'senha-forte-123' });
    const s = (await login('off2@example.com', 'senha-forte-123')).body;
    await db.query(`UPDATE profiles SET active = false WHERE email = 'off2@example.com'`);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken })).status).toBe(403);
  }, 30_000);
});

describe('troca de senha', () => {
  it('exige login, confere a senha atual, encerra sessões e a nova passa a valer', async () => {
    await reg({ email: 'pw@example.com', password: 'senha-forte-123' });
    const s = (await login('pw@example.com', 'senha-forte-123')).body;
    const auth = { Authorization: `Bearer ${s.accessToken}` };

    expect((await request(app).post('/api/auth/password').send({ currentPassword: 'a', newPassword: 'nova-senha-456' })).status).toBe(401);
    expect((await request(app).post('/api/auth/password').set(auth).send({ currentPassword: 'errada', newPassword: 'nova-senha-456' })).status).toBe(401);
    expect((await request(app).post('/api/auth/password').set(auth).send({ currentPassword: 'senha-forte-123', newPassword: 'curta' })).status).toBe(400);
    expect((await request(app).post('/api/auth/password').set(auth).send({ currentPassword: 'senha-forte-123', newPassword: 'nova-senha-456' })).status).toBe(204);

    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken })).status).toBe(401);
    expect((await login('pw@example.com', 'senha-forte-123')).status).toBe(401);
    expect((await login('pw@example.com', 'nova-senha-456')).status).toBe(200);
  }, 60_000);
});

describe('segurança', () => {
  it('cadastro pode ser desligado por configuração', async () => {
    const { createApp } = await import('../src/app.js');
    const { testConfig } = await import('./helpers.js');
    const closed = createApp({ db, config: { ...testConfig, ALLOW_REGISTRATION: false }, rateLimit: false });
    expect((await request(closed).post('/api/auth/register').send(creds)).status).toBe(403);
  });

  it('limita tentativas de login por IP', async () => {
    const { createApp } = await import('../src/app.js');
    const { testConfig } = await import('./helpers.js');
    const limited = createApp({ db, config: testConfig, rateLimit: true });
    let last = 0;
    for (let i = 0; i < 35; i++) last = (await request(limited).post('/api/auth/login').send({ email: 'q@example.com', password: 'x' })).status;
    expect(last).toBe(429);
  }, 120_000);
});
