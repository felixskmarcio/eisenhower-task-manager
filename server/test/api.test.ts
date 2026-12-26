import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type { Db } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { ADMIN, bearer, createTestApp, signWith, testConfig, unsignedToken, USER_A, USER_B } from './helpers.js';

let app: Express;
let db: Db;

beforeAll(async () => {
  ({ app, db } = await createTestApp());
});

const as = (userId: string) => ({ Authorization: bearer(userId) });

describe('saúde e rotas', () => {
  it('GET /health responde ok sem autenticação e consulta o banco', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('rota inexistente devolve 404 em JSON', async () => {
    const res = await request(app).get('/nada');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('not_found');
  });

  it('não revela a tecnologia no cabeçalho e envia cabeçalhos de segurança', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('migrações', () => {
  it('rodar de novo não faz nada', async () => {
    expect(await migrate(db)).toEqual([]);
  });
});

describe('autenticação', () => {
  it.each([
    ['sem cabeçalho', undefined],
    ['esquema errado', 'Basic abc'],
    ['token lixo', 'Bearer isto-nao-e-um-jwt'],
    ['algoritmo "none"', `Bearer ${unsignedToken(USER_A)}`],
    ['assinado com outro segredo', `Bearer ${signWith('outro-segredo-qualquer-com-32-caracteres!!', { sub: USER_A, iss: testConfig.JWT_ISSUER, aud: testConfig.JWT_AUDIENCE })}`],
    ['issuer errado', `Bearer ${signWith(testConfig.JWT_SECRET, { sub: USER_A, iss: 'outro', aud: testConfig.JWT_AUDIENCE })}`],
    ['audience errada', `Bearer ${signWith(testConfig.JWT_SECRET, { sub: USER_A, iss: testConfig.JWT_ISSUER, aud: 'outra' })}`],
    ['sem sub', `Bearer ${signWith(testConfig.JWT_SECRET, { iss: testConfig.JWT_ISSUER, aud: testConfig.JWT_AUDIENCE })}`],
  ])('recusa token inválido: %s', async (_nome, header) => {
    const req = request(app).get('/api/tasks');
    const res = await (header ? req.set('Authorization', header) : req);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('unauthenticated');
  });

  it('recusa token expirado', async () => {
    const res = await request(app).get('/api/tasks').set('Authorization', bearer(USER_A, -10));
    expect(res.status).toBe(401);
  });

  it('aceita token válido', async () => {
    const res = await request(app).get('/api/tasks').set(as(USER_A));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
  });
});

describe('tarefas: CRUD', () => {
  it('cria, lê, atualiza e apaga', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .set(as(USER_A))
      .send({ title: '  Fechar proposta  ', urgency: 9, importance: 8, quadrant: 0, tags: ['trabalho'] });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: 'Fechar proposta', urgency: 9, importance: 8, quadrant: 0, completed: false, completed_at: null, tags: ['trabalho'], time_spent: 0, user_id: USER_A });
    const id = created.body.id as string;

    const got = await request(app).get(`/api/tasks/${id}`).set(as(USER_A));
    expect(got.status).toBe(200);
    expect(got.body.id).toBe(id);

    const list = await request(app).get('/api/tasks').set(as(USER_A));
    expect(list.body.items.map((t: { id: string }) => t.id)).toContain(id);

    const patched = await request(app).patch(`/api/tasks/${id}`).set(as(USER_A)).send({ title: 'Fechar proposta v2', time_spent: 600 });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ title: 'Fechar proposta v2', time_spent: 600, urgency: 9 });

    const del = await request(app).delete(`/api/tasks/${id}`).set(as(USER_A));
    expect(del.status).toBe(204);
    expect((await request(app).get(`/api/tasks/${id}`).set(as(USER_A))).status).toBe(404);
  });

  it('concluir preenche completed_at e reabrir limpa', async () => {
    const { body } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Concluir' });
    const done = await request(app).patch(`/api/tasks/${body.id}`).set(as(USER_A)).send({ completed: true });
    expect(done.body.completed).toBe(true);
    expect(done.body.completed_at).toBeTruthy();
    const firstStamp = done.body.completed_at;

    // concluir de novo não reescreve a data original
    const again = await request(app).patch(`/api/tasks/${body.id}`).set(as(USER_A)).send({ completed: true });
    expect(again.body.completed_at).toBe(firstStamp);

    const reopened = await request(app).patch(`/api/tasks/${body.id}`).set(as(USER_A)).send({ completed: false });
    expect(reopened.body.completed).toBe(false);
    expect(reopened.body.completed_at).toBeNull();
  });

  it('criar já concluída preenche completed_at', async () => {
    const { body } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Já feita', completed: true });
    expect(body.completed).toBe(true);
    expect(body.completed_at).toBeTruthy();
  });

  it('guarda texto com aspas e SQL como texto, sem executar', async () => {
    const evil = `x'); DROP TABLE tasks; --`;
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: evil, description: `' OR '1'='1` });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe(evil);
    const still = await request(app).get('/api/tasks').set(as(USER_A));
    expect(still.status).toBe(200); // a tabela continua existindo
  });
});

describe('tarefas: isolamento entre usuários', () => {
  it('B não enxerga, altera nem apaga a tarefa de A (sempre 404)', async () => {
    const { body: task } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Segredo de A' });

    expect((await request(app).get(`/api/tasks/${task.id}`).set(as(USER_B))).status).toBe(404);
    expect((await request(app).patch(`/api/tasks/${task.id}`).set(as(USER_B)).send({ title: 'Invadida' })).status).toBe(404);
    expect((await request(app).delete(`/api/tasks/${task.id}`).set(as(USER_B))).status).toBe(404);

    const listB = await request(app).get('/api/tasks').set(as(USER_B));
    expect(listB.body.items.find((t: { id: string }) => t.id === task.id)).toBeUndefined();

    // continua intacta para A
    const stillA = await request(app).get(`/api/tasks/${task.id}`).set(as(USER_A));
    expect(stillA.body.title).toBe('Segredo de A');
  });

  it('tentativas de acesso indevido ficam registradas na auditoria', async () => {
    const { body: task } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Auditada' });
    await request(app).delete(`/api/tasks/${task.id}`).set(as(USER_B));
    const { rows } = await db.query<{ action: string }>(`SELECT action FROM audit_logs WHERE user_id = $1 AND record_id = $2`, [USER_B, task.id]);
    expect(rows.map((r) => r.action)).toContain('ACCESS_DENIED');
  });

  it('o dono nunca vem do corpo: user_id enviado é rejeitado', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Forjada', user_id: USER_B });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation');
  });
});

describe('tarefas: validação', () => {
  it.each([
    ['sem título', {}],
    ['título vazio', { title: '   ' }],
    ['urgência fora de 1-10', { title: 'x', urgency: 11 }],
    ['urgência não inteira', { title: 'x', urgency: 5.5 }],
    ['tipo errado', { title: 'x', completed: 'sim' }],
    ['campo desconhecido', { title: 'x', foo: 1 }],
    ['id que não é UUID', { title: 'x', id: 'abc' }],
    ['data inexistente', { title: 'x', start_date: '2026-02-31' }],
    ['data inválida', { title: 'x', start_date: 'amanhã' }],
    ['tags demais', { title: 'x', tags: Array.from({ length: 51 }, (_, i) => `t${i}`) }],
  ])('POST recusa: %s', async (_nome, body) => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send(body);
    expect(res.status).toBe(400);
  });

  it('PATCH sem nenhum campo é recusado', async () => {
    const { body } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'x' });
    const res = await request(app).patch(`/api/tasks/${body.id}`).set(as(USER_A)).send({});
    expect(res.status).toBe(400);
  });

  it('id que não é UUID vira 400, não erro de banco', async () => {
    const res = await request(app).get('/api/tasks/nao-e-uuid').set(as(USER_A));
    expect(res.status).toBe(400);
  });

  it('JSON malformado vira 400 limpo', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).set('Content-Type', 'application/json').send('{"title":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('bad_json');
  });

  it('corpo acima de 1 MB vira 413', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'x', description: 'a'.repeat(1_100_000) });
    expect(res.status).toBe(413);
  });

  it('aceita datas ISO e devolve ISO', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Com data', start_date: '2026-12-13T10:00:00-03:00' });
    expect(res.status).toBe(201);
    expect(new Date(res.body.start_date).toISOString()).toBe('2026-12-13T13:00:00.000Z');
  });
});

describe('tarefas: id gerado pelo cliente e datas', () => {
  const ID = '11111111-2222-4333-8444-555555555555';

  it('usa o id enviado, para o cliente achar a tarefa depois', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ id: ID, title: 'Com id do cliente' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe(ID);
    expect((await request(app).get(`/api/tasks/${ID}`).set(as(USER_A))).status).toBe(200);
    expect((await request(app).patch(`/api/tasks/${ID}`).set(as(USER_A)).send({ completed: true })).status).toBe(200);
  });

  it('id repetido dá 409 (inclusive se for de outro usuário) e não altera a tarefa original', async () => {
    expect((await request(app).post('/api/tasks').set(as(USER_A)).send({ id: ID, title: 'Duplicada' })).status).toBe(409);
    const other = await request(app).post('/api/tasks').set(as(USER_B)).send({ id: ID, title: 'Roubo de id' });
    expect(other.status).toBe(409);
    const original = await request(app).get(`/api/tasks/${ID}`).set(as(USER_A));
    expect(original.body.title).toBe('Com id do cliente');
    expect(original.body.user_id).toBe(USER_A);
  });

  it('não dá para trocar o id por PATCH', async () => {
    const res = await request(app).patch(`/api/tasks/${ID}`).set(as(USER_A)).send({ id: '99999999-2222-4333-8444-555555555555' });
    expect(res.status).toBe(400);
  });

  it('aceita data só com o dia (AAAA-MM-DD) e guarda como meia-noite UTC', async () => {
    const res = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Só dia', start_date: '2026-12-13' });
    expect(res.status).toBe(201);
    expect(res.body.start_date).toBe('2026-12-13T00:00:00.000Z');
  });

  it('start_date null limpa a data', async () => {
    const { body } = await request(app).post('/api/tasks').set(as(USER_A)).send({ title: 'Limpar', start_date: '2026-12-13' });
    const res = await request(app).patch(`/api/tasks/${body.id}`).set(as(USER_A)).send({ start_date: null });
    expect(res.body.start_date).toBeNull();
  });
});

describe('perfil', () => {
  it('404 antes de existir, cria no primeiro PUT e atualiza nos seguintes', async () => {
    expect((await request(app).get('/api/profile').set(as(USER_A))).status).toBe(404);

    const created = await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Ana' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ id: USER_A, nome: 'Ana', email: null, role: 'USER', active: true });

    const updated = await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Ana Maria' });
    expect(updated.status).toBe(200);
    // campo ausente mantém o valor
    expect(updated.body).toMatchObject({ nome: 'Ana Maria', email: null });
  });

  it('foto_url só aceita null (string é recusada; o upload é feito por /photo)', async () => {
    expect((await request(app).put('/api/profile').set(as(USER_A)).send({ foto_url: 'data:image/png;base64,AAAA' })).status).toBe(400);
    const res = await request(app).put('/api/profile').set(as(USER_A)).send({ foto_url: null });
    expect(res.body.foto_url).toBeNull();
  });

  it('ninguém se promove a administrador pela API de perfil', async () => {
    for (const body of [{ role: 'ADM' }, { active: true }, { id: ADMIN }]) {
      const res = await request(app).put('/api/profile').set(as(USER_B)).send(body);
      expect(res.status).toBe(400);
    }
    const { rows } = await db.query<{ role: string }>('SELECT role FROM profiles WHERE id = $1', [USER_B]);
    expect(rows[0]?.role ?? 'USER').toBe('USER');
  });

  it('e-mail não se troca pela API de perfil', async () => {
    expect((await request(app).put('/api/profile').set(as(USER_A)).send({ email: 'outra@exemplo.com' })).status).toBe(400);
  });

});

describe('upload de foto de perfil', () => {
  // PNG 1x1 válido (menor arquivo real que o sharp decodifica), para testar o caminho feliz.
  const TINY_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );

  it('aceita uma imagem, reprocessa (webp) e serve em /uploads; apaga a antiga ao trocar', async () => {
    const { app, uploadsDir } = await createTestApp();
    await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Foto' });

    const first = await request(app).post('/api/profile/photo').set(as(USER_A)).attach('photo', TINY_PNG, 'a.png');
    expect(first.status).toBe(200);
    expect(first.body.foto_url).toMatch(/^\/uploads\/photos\/[a-f0-9-]{36}\.webp$/);
    const firstPath = first.body.foto_url as string;

    const served = await request(app).get(firstPath);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/webp');

    const second = await request(app).post('/api/profile/photo').set(as(USER_A)).attach('photo', TINY_PNG, 'b.png');
    expect(second.status).toBe(200);
    expect(second.body.foto_url).not.toBe(firstPath);

    // o arquivo antigo some do disco; o novo continua servido
    expect((await request(app).get(firstPath)).status).toBe(404);
    expect((await request(app).get(second.body.foto_url)).status).toBe(200);
    void uploadsDir;
  }, 30_000);

  it('recusa um arquivo que não é imagem de verdade, mesmo com mimetype de imagem', async () => {
    const { app } = await createTestApp();
    await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Foto' });
    const res = await request(app)
      .post('/api/profile/photo')
      .set(as(USER_A))
      .attach('photo', Buffer.from('isto nao e uma imagem'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(415);
  });

  it('recusa um arquivo que não declara ser imagem', async () => {
    const { app } = await createTestApp();
    await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Foto' });
    const res = await request(app)
      .post('/api/profile/photo')
      .set(as(USER_A))
      .attach('photo', Buffer.from('conteudo'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(415);
  });

  it('recusa arquivo grande demais', async () => {
    const { app } = await createTestApp();
    await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Foto' });
    const big = Buffer.alloc(6 * 1024 * 1024, 1);
    const res = await request(app).post('/api/profile/photo').set(as(USER_A)).attach('photo', big, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
  }, 30_000);

  it('exige autenticação e exige que o perfil já exista', async () => {
    const { app } = await createTestApp();
    expect((await request(app).post('/api/profile/photo').attach('photo', TINY_PNG, 'a.png')).status).toBe(401);
    expect((await request(app).post('/api/profile/photo').set(as('sem-perfil')).attach('photo', TINY_PNG, 'a.png')).status).toBe(404);
  });

  it('a trilha de auditoria não guarda bytes da foto', async () => {
    const { app, db } = await createTestApp();
    await request(app).put('/api/profile').set(as(USER_A)).send({ nome: 'Foto' });
    await request(app).post('/api/profile/photo').set(as(USER_A)).attach('photo', TINY_PNG, 'a.png');
    const { rows } = await db.query<{ new_data: Record<string, unknown> }>(
      `SELECT new_data FROM audit_logs WHERE table_name = 'profiles' AND user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [USER_A],
    );
    expect(JSON.stringify(rows[0]?.new_data)).toContain('[foto]');
  }, 30_000);
});

describe('administração', () => {
  beforeAll(async () => {
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM') ON CONFLICT (id) DO UPDATE SET role = 'ADM'`, [ADMIN]);
    await request(app).put('/api/profile').set(as(USER_B)).send({ nome: 'Beto' });
  });

  it('admin redefine a senha; a antiga deixa de valer e usuário comum não pode', async () => {
    const created = await request(app).post('/api/admin/users').set(as(ADMIN)).send({ email: 'esqueci@exemplo.com', password: 'senha-antiga-123', nome: 'Esqueci' });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    expect((await request(app).post(`/api/admin/users/${id}/password`).set(as(USER_A)).send({ password: 'senha-nova-12345' })).status).toBe(403);
    expect((await request(app).post(`/api/admin/users/${id}/password`).set(as(ADMIN)).send({ password: 'curta' })).status).toBe(400);
    expect((await request(app).post(`/api/admin/users/${id}/password`).set(as(ADMIN)).send({ password: 'senha-nova-12345' })).status).toBe(204);
    expect((await request(app).post('/api/auth/login').send({ email: 'esqueci@exemplo.com', password: 'senha-antiga-123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'esqueci@exemplo.com', password: 'senha-nova-12345' })).status).toBe(200);
  }, 30_000);

  it('usuário comum recebe 403; sem perfil também', async () => {
    expect((await request(app).get('/api/admin/users').set(as(USER_A))).status).toBe(403);
    expect((await request(app).get('/api/admin/users').set(as('sem-perfil-0000000001'))).status).toBe(403);
    expect((await request(app).patch(`/api/admin/users/${USER_B}`).set(as(USER_A)).send({ role: 'ADM' })).status).toBe(403);
  });

  it('administrador lista, filtra e busca com paginação', async () => {
    const all = await request(app).get('/api/admin/users').set(as(ADMIN));
    expect(all.status).toBe(200);
    expect(all.body.total).toBeGreaterThanOrEqual(3);

    const onlyAdm = await request(app).get('/api/admin/users?role=ADM').set(as(ADMIN));
    expect(onlyAdm.body.items.every((u: { role: string }) => u.role === 'ADM')).toBe(true);

    const search = await request(app).get('/api/admin/users?q=beto').set(as(ADMIN));
    expect(search.body.items.map((u: { id: string }) => u.id)).toEqual([USER_B]);

    const page = await request(app).get('/api/admin/users?limit=1&offset=1').set(as(ADMIN));
    expect(page.body.items).toHaveLength(1);
  });

  it('busca trata % e _ como texto, não como curinga', async () => {
    const res = await request(app).get('/api/admin/users?q=%25').set(as(ADMIN));
    expect(res.body.items).toEqual([]);
  });

  it('parâmetros inválidos viram 400', async () => {
    expect((await request(app).get('/api/admin/users?role=ROOT').set(as(ADMIN))).status).toBe(400);
    expect((await request(app).get('/api/admin/users?limit=9999').set(as(ADMIN))).status).toBe(400);
  });

  it('administrador promove e desativa outro usuário', async () => {
    const res = await request(app).patch(`/api/admin/users/${USER_B}`).set(as(ADMIN)).send({ role: 'ADM' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('ADM');
    await request(app).patch(`/api/admin/users/${USER_B}`).set(as(ADMIN)).send({ role: 'USER' });
  });

  it('administrador não consegue se rebaixar nem se desativar', async () => {
    expect((await request(app).patch(`/api/admin/users/${ADMIN}`).set(as(ADMIN)).send({ role: 'USER' })).status).toBe(409);
    expect((await request(app).patch(`/api/admin/users/${ADMIN}`).set(as(ADMIN)).send({ active: false })).status).toBe(409);
  });

  it('usuário inexistente dá 404', async () => {
    expect((await request(app).patch('/api/admin/users/ninguem').set(as(ADMIN)).send({ active: false })).status).toBe(404);
  });

  it('usuário desativado perde o acesso mesmo com token válido', async () => {
    await request(app).patch(`/api/admin/users/${USER_B}`).set(as(ADMIN)).send({ active: false });
    const res = await request(app).get('/api/tasks').set(as(USER_B));
    expect(res.status).toBe(403);
    await request(app).patch(`/api/admin/users/${USER_B}`).set(as(ADMIN)).send({ active: true });
    expect((await request(app).get('/api/tasks').set(as(USER_B))).status).toBe(200);
  });
});

describe('CORS', () => {
  it('libera só a origem configurada', async () => {
    const ok = await request(app).get('/health').set('Origin', 'http://localhost:5000');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5000');
    const bad = await request(app).get('/health').set('Origin', 'https://site-malicioso.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('limite de requisições', () => {
  it('bloqueia o excesso de escritas de um mesmo usuário', async () => {
    const { app: limited } = await createTestApp({ rateLimit: true });
    let last = 0;
    for (let i = 0; i < 125; i++) {
      last = (await request(limited).post('/api/tasks').set(as('limitado-000000001')).send({ title: `t${i}` })).status;
    }
    expect(last).toBe(429);
    // outro usuário não é afetado
    expect((await request(limited).post('/api/tasks').set(as('outro-0000000000001')).send({ title: 'ok' })).status).toBe(201);
  }, 60_000);
});

describe('admin: criar e excluir usuário', () => {
  it('admin cria usuário com credencial; a nova conta consegue entrar', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    const r = await request(app)
      .post('/api/admin/users')
      .set('Authorization', bearer(ADMIN))
      .send({ email: 'novo@example.com', password: 'senha-forte-123', nome: 'Novo', role: 'USER' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ email: 'novo@example.com', nome: 'Novo', role: 'USER', active: true });

    const login = await request(app).post('/api/auth/login').send({ email: 'novo@example.com', password: 'senha-forte-123' });
    expect(login.status).toBe(200);
  }, 30_000);

  it('não-admin não consegue criar usuário', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    const r = await request(app)
      .post('/api/admin/users')
      .set('Authorization', bearer(USER_A))
      .send({ email: 'x@example.com', password: 'senha-forte-123', nome: 'X' });
    expect(r.status).toBe(403);
  });

  it('e-mail repetido ao criar dá 409', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    await request(app).post('/api/admin/users').set('Authorization', bearer(ADMIN)).send({ email: 'dup@example.com', password: 'senha-forte-123', nome: 'A' });
    const r = await request(app).post('/api/admin/users').set('Authorization', bearer(ADMIN)).send({ email: 'DUP@example.com', password: 'senha-forte-123', nome: 'B' });
    expect(r.status).toBe(409);
  }, 30_000);

  it('cliente não cadastra role inválida nem campo a mais', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    expect((await request(app).post('/api/admin/users').set('Authorization', bearer(ADMIN)).send({ email: 'y@example.com', password: 'senha-forte-123', nome: 'Y', role: 'SUPER' })).status).toBe(400);
    expect((await request(app).post('/api/admin/users').set('Authorization', bearer(ADMIN)).send({ email: 'z@example.com', password: 'senha-forte-123', nome: 'Z', active: false })).status).toBe(400);
  });

  it('admin exclui usuário: perfil, credencial e sessões somem; tarefas do usuário ficam', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    const created = (
      await request(app).post('/api/admin/users').set('Authorization', bearer(ADMIN)).send({ email: 'apagar@example.com', password: 'senha-forte-123', nome: 'Apagar' })
    ).body;
    await request(app).post('/api/tasks').set('Authorization', bearer(created.id)).send({ title: 'Tarefa órfã', importance: 5, urgency: 5, quadrant: 0 });

    await db.query('INSERT INTO google_identities (user_id, google_sub, email) VALUES ($1, $2, $3)', [created.id, 'sub-apagar', 'apagar@example.com']);

    const del = await request(app).delete(`/api/admin/users/${created.id}`).set('Authorization', bearer(ADMIN));
    expect(del.status).toBe(204);

    expect((await db.query('SELECT 1 FROM profiles WHERE id = $1', [created.id])).rows).toHaveLength(0);
    expect((await db.query('SELECT 1 FROM credentials WHERE user_id = $1', [created.id])).rows).toHaveLength(0);
    expect((await request(app).post('/api/auth/login').send({ email: 'apagar@example.com', password: 'senha-forte-123' })).status).toBe(401);
    expect((await db.query('SELECT 1 FROM google_identities WHERE user_id = $1', [created.id])).rows).toHaveLength(0);
    // a tarefa continua no banco (sem FK), só não tem mais dono com perfil
    const tasks = await request(app).get('/api/tasks').set('Authorization', bearer(created.id));
    expect(tasks.status).toBe(200);
  }, 30_000);

  it('admin não consegue excluir a própria conta', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    expect((await request(app).delete(`/api/admin/users/${ADMIN}`).set('Authorization', bearer(ADMIN))).status).toBe(409);
  });

  it('excluir usuário inexistente dá 404', async () => {
    const { app, db } = await createTestApp();
    await db.query(`INSERT INTO profiles (id, nome, email, role) VALUES ($1, 'Admin', 'admin@exemplo.com', 'ADM')`, [ADMIN]);
    expect((await request(app).delete('/api/admin/users/nao-existe').set('Authorization', bearer(ADMIN))).status).toBe(404);
  });
});
