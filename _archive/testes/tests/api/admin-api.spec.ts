import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';

/**
 * Painel de administração (criar/excluir usuário) pelo modo API. A conta de admin é real,
 * criada pela própria API e promovida a ADM pela rota de desenvolvimento /dev/promote-admin
 * (só existe na API em memória, não na API de produção).
 */
const API = 'http://127.0.0.1:3198';

const test = base.extend({
  page: async ({ page }, use) => {
    await page.context().route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
      return route.abort('blockedbyclient');
    });
    await use(page);
  },
});

async function loginAsAdmin(page: import('@playwright/test').Page, request: import('@playwright/test').APIRequestContext) {
  const email = `admin-${randomUUID()}@example.com`;
  const password = 'senha-forte-123';
  const reg = await (await request.post(`${API}/api/auth/register`, { data: { email, password, nome: 'Admin E2E' } })).json();
  const promote = await request.post(`${API}/dev/promote-admin`, { data: { userId: reg.user.id } });
  expect(promote.status()).toBe(204);
  // o token antigo não carrega a role (ela é lida do banco a cada chamada), então não precisa logar de novo
  await page.addInitScript(
    (s) => localStorage.setItem('api_session', JSON.stringify(s)),
    { accessToken: reg.accessToken, refreshToken: reg.refreshToken, expiresAt: Date.now() + 10 * 60_000, user: reg.user },
  );
}

test('admin cria um usuário pela tela e a conta nova consegue entrar', async ({ page, request }) => {
  await loginAsAdmin(page, request);
  await page.goto('/admin', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('button-create-user')).toBeVisible({ timeout: 30_000 });

  const email = `criado-${randomUUID()}@example.com`;
  await page.getByTestId('button-create-user').click();
  await page.getByTestId('input-nome').fill('Usuário Criado');
  await page.getByTestId('input-email').fill(email);
  await page.getByTestId('input-senha').fill('senha-forte-123');
  await page.getByTestId('button-confirm-create').click();

  await expect(page.getByText(email)).toBeVisible({ timeout: 15_000 });

  const login = await request.post(`${API}/api/auth/login`, { data: { email, password: 'senha-forte-123' } });
  expect(login.status()).toBe(200);
});

test('não-admin não acessa o painel', async ({ page, request }) => {
  const email = `comum-${randomUUID()}@example.com`;
  const reg = await (await request.post(`${API}/api/auth/register`, { data: { email, password: 'senha-forte-123', nome: 'Comum' } })).json();
  await page.addInitScript(
    (s) => localStorage.setItem('api_session', JSON.stringify(s)),
    { accessToken: reg.accessToken, refreshToken: reg.refreshToken, expiresAt: Date.now() + 10 * 60_000, user: reg.user },
  );
  await page.goto('/admin', { waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(/\/admin$/, { timeout: 15_000 });
});

test('admin exclui um usuário pela tela; a conta excluída não entra mais', async ({ page, request }) => {
  await loginAsAdmin(page, request);
  const email = `apagar-${randomUUID()}@example.com`;
  const created = await (await request.post(`${API}/api/auth/register`, { data: { email, password: 'senha-forte-123', nome: 'Apagar' } })).json();

  await page.goto('/admin', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(email)).toBeVisible({ timeout: 30_000 });

  await page.getByTestId(`button-delete-${created.user.id}`).click();
  await page.getByTestId('button-confirm-delete').click();
  await expect(page.getByText(email)).toHaveCount(0, { timeout: 15_000 });

  const after = await request.post(`${API}/api/auth/login`, { data: { email, password: 'senha-forte-123' } });
  expect(after.status()).toBe(401);
});
