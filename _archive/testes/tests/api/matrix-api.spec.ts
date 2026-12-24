import { randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { isolate } from '../isolated/isolation';

const API = 'http://127.0.0.1:3198';

type ApiTask = { id: string; title: string; completed: boolean; quadrant: number; time_spent?: number };

const test = base.extend<{ api: { token: string; get: (p: string) => ReturnType<APIRequestContext['get']>; post: (p: string, data: unknown) => ReturnType<APIRequestContext['post']> } }>({
  api: async ({ page, request }, use) => {
    // Sessão fictícia + rede isolada (nada sai da máquina). As tarefas locais NÃO devem aparecer.
    await isolate(page);
    // Conta real na API em memória; a sessão é injetada como se o login tivesse acontecido.
    const email = `e2e-${randomUUID()}@example.com`;
    const reg = await request.post(`${API}/api/auth/register`, { data: { email, password: 'senha-forte-123', nome: 'E2E' } });
    const body = await reg.json();
    const token = body.accessToken as string;
    const headers = { Authorization: `Bearer ${token}` };
    await page.addInitScript(
      (s) => localStorage.setItem('api_session', JSON.stringify(s)),
      { accessToken: token, refreshToken: body.refreshToken, expiresAt: Date.now() + 10 * 60_000, user: body.user },
    );
    await use({
      token,
      get: (p) => request.get(`${API}${p}`, { headers }),
      post: (p, data) => request.post(`${API}${p}`, { headers, data }),
    });
  },
});

async function openMatrix(page: import('@playwright/test').Page) {
  await page.goto('/matrix', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.quadrant-card').first()).toBeVisible({ timeout: 30_000 });
}

test('hidratação: mostra as tarefas do servidor, não as do localStorage', async ({ page, api }) => {
  const r = await api.post('/api/tasks', { title: 'Tarefa do servidor', importance: 9, urgency: 9, quadrant: 0 });
  expect(r.status()).toBe(201);
  await openMatrix(page);
  await expect(page.getByText('Tarefa do servidor')).toBeVisible();
  await expect(page.getByText('Fechar proposta do cliente')).toHaveCount(0); // seed local
});

test('concluir uma tarefa grava no servidor', async ({ page, api }) => {
  const created = await (await api.post('/api/tasks', { title: 'Concluir via UI', importance: 9, urgency: 9, quadrant: 0 })).json();
  await openMatrix(page);
  const card = page.locator(`#task-${created.id}`).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Marcar como concluída' }).click();
  await expect
    .poll(async () => ((await (await api.get(`/api/tasks/${created.id}`)).json()) as ApiTask).completed, { timeout: 10_000 })
    .toBe(true);
});

test('excluir uma tarefa remove no servidor', async ({ page, api }) => {
  const created = await (await api.post('/api/tasks', { title: 'Excluir via UI', importance: 9, urgency: 9, quadrant: 0 })).json();
  await openMatrix(page);
  const card = page.locator(`#task-${created.id}`).first();
  await card.getByTitle('Excluir', { exact: true }).dispatchEvent('click'); // o cabeçalho fixo cobre o botão
  await expect(page.getByRole('heading', { name: 'Confirmar exclusão' })).toBeVisible();
  await page.getByRole('button', { name: 'Excluir', exact: true }).last().dispatchEvent('click'); // o do diálogo vem por último no DOM
  await expect
    .poll(async () => (await api.get(`/api/tasks/${created.id}`)).status(), { timeout: 10_000 })
    .toBe(404);
});

test('criar uma tarefa na UI grava no servidor com o mesmo id do card', async ({ page, api }) => {
  await openMatrix(page);
  await page.getByRole('button', { name: /Nova Tarefa/ }).first().dispatchEvent('click'); // cabeçalho/timer fixos cobrem o botão
  await page.getByPlaceholder(/PROTOCOLO DE SEGURANÇA/i).fill('Criada pela interface');
  await page.getByRole('button', { name: 'ADICIONAR TAREFA' }).click();
  await expect(page.getByText('Criada pela interface').first()).toBeVisible();

  const list = (await (await api.get('/api/tasks')).json()) as { items: ApiTask[] };
  const tasks = (list as { items: ApiTask[] }).items;
  const found = tasks.filter((t) => t.title === 'Criada pela interface');
  expect(found).toHaveLength(1);
  // O id do servidor é o mesmo do card na tela: sem isso, concluir/excluir nunca acharia a linha.
  await expect(page.locator(`#task-${found[0].id}`).first()).toBeVisible();
});
