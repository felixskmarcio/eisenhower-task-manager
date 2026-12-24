import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';

/**
 * Login próprio pela interface. A única sessão possível é a da API (não há mais
 * fallback para fingir outra). A rede externa continua bloqueada.
 */
const API = 'http://127.0.0.1:3198';
const PASSWORD = 'senha-forte-123';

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

async function newAccount(request: import('@playwright/test').APIRequestContext) {
  const email = `e2e-${randomUUID()}@example.com`;
  const r = await request.post(`${API}/api/auth/register`, { data: { email, password: PASSWORD, nome: 'Fulano E2E' } });
  expect(r.status()).toBe(201);
  return email;
}

async function fillLogin(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('USUARIO@DOMINIO.COM').first().fill(email);
  await page.getByPlaceholder('••••••••').first().fill(password);
  await page.locator('form button[type="submit"]').first().click();
}

test('sem sessão, a Matrix manda para o login', async ({ page }) => {
  await page.goto('/matrix', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
});

test('entra com e-mail e senha, a sessão sobrevive ao recarregar e o logout encerra', async ({ page, request }) => {
  const email = await newAccount(request);
  await fillLogin(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto('/matrix', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.quadrant-card').first()).toBeVisible({ timeout: 30_000 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.quadrant-card').first()).toBeVisible({ timeout: 30_000 });
  expect(page.url()).toContain('/matrix');

  const refresh = await page.evaluate(() => JSON.parse(localStorage.getItem('api_session') || '{}').refreshToken as string);
  expect(refresh).toBeTruthy();

  await page.getByRole('button', { name: /SAIR/i }).first().dispatchEvent('click');
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
  expect(await page.evaluate(() => localStorage.getItem('api_session'))).toBeNull();
  // o servidor também invalidou o refresh token
  const again = await request.post(`${API}/api/auth/refresh`, { data: { refreshToken: refresh } });
  expect(again.status()).toBe(401);
});

test('senha errada mostra erro e não entra', async ({ page, request }) => {
  const email = await newAccount(request);
  await fillLogin(page, email, 'senha-errada-999');
  await page.waitForTimeout(1500);
  expect(page.url()).toContain('/login');
  expect(await page.evaluate(() => localStorage.getItem('api_session'))).toBeNull();
});

test('token de acesso vencido é renovado sozinho', async ({ page, request }) => {
  const email = await newAccount(request);
  await fillLogin(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('api_session')!).refreshToken as string);
  // finge que o access token venceu
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('api_session')!);
    s.expiresAt = Date.now() - 1000;
    localStorage.setItem('api_session', JSON.stringify(s));
  });
  await page.goto('/matrix', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.quadrant-card').first()).toBeVisible({ timeout: 30_000 });
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('api_session')!).refreshToken as string);
  expect(after).not.toBe(before); // houve rotação
});
