import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { bearer, createTestApp, USER_A, USER_B } from './helpers.js';

let app: Express;
beforeAll(async () => {
  ({ app } = await createTestApp());
});

const as = (userId: string) => ({ Authorization: bearer(userId) });
const tag = (name: string) => ({ name, color: '#ff79c6', type: 'project' });
const list = async (userId: string) => (await request(app).get('/api/tags').set(as(userId))).body;

describe('tags', () => {
  it('exige login', async () => {
    expect((await request(app).get('/api/tags')).status).toBe(401);
  });

  it('começa vazia, inicia uma única vez e mantém a ordem', async () => {
    expect(await list(USER_A)).toEqual({ initialized: false, items: [] });
    const items = [{ id: '2', ...tag('Segunda') }, { id: '1', ...tag('Primeira') }];
    expect((await request(app).post('/api/tags/init').set(as(USER_A)).send({ items })).body).toEqual({ initialized: true, items });
    await request(app).post('/api/tags/init').set(as(USER_A)).send({ items: [{ id: '9', ...tag('Outra') }] });
    expect((await list(USER_A)).items).toEqual(items);
  });

  it('cria, altera e apaga; apagar tudo não traz a lista inicial de volta', async () => {
    await request(app).put('/api/tags/3').set(as(USER_A)).send(tag('Nova')).expect(200);
    await request(app).put('/api/tags/3').set(as(USER_A)).send(tag('Renomeada')).expect(200);
    expect((await list(USER_A)).items.map((t: { name: string }) => t.name)).toEqual(['Segunda', 'Primeira', 'Renomeada']);
    for (const id of ['1', '2', '3']) await request(app).delete(`/api/tags/${id}`).set(as(USER_A)).expect(204);
    await request(app).post('/api/tags/init').set(as(USER_A)).send({ items: [{ id: '1', ...tag('Volta?') }] });
    expect(await list(USER_A)).toEqual({ initialized: true, items: [] });
  });

  it('um usuário não vê nem apaga as tags de outro', async () => {
    await request(app).put('/api/tags/x').set(as(USER_A)).send(tag('Só de A')).expect(200);
    expect((await list(USER_B)).items).toEqual([]);
    await request(app).delete('/api/tags/x').set(as(USER_B)).expect(204);
    expect((await list(USER_A)).items).toHaveLength(1);
  });

  it.each([
    ['nome vazio', { ...tag('x'), name: '  ' }],
    ['nome longo', tag('a'.repeat(41))],
    ['cor inválida', { ...tag('x'), color: 'red; }' }],
    ['tipo inválido', { ...tag('x'), type: 'outro' }],
    ['campo a mais', { ...tag('x'), user_id: USER_B }],
  ])('recusa %s', async (_nome, body) => {
    expect((await request(app).put('/api/tags/z').set(as(USER_A)).send(body)).status).toBe(400);
  });

  it('limita a 200 tags por usuário, mas ainda deixa editar', async () => {
    const items = Array.from({ length: 200 }, (_, i) => ({ id: `t${i}`, ...tag(`T${i}`) }));
    await request(app).post('/api/tags/init').set(as(USER_B)).send({ items }).expect(200);
    await request(app).put('/api/tags/extra').set(as(USER_B)).send(tag('Extra')).expect(409);
    await request(app).put('/api/tags/t0').set(as(USER_B)).send(tag('Editada')).expect(200);
  });
});
