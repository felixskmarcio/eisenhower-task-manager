import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';

/**
 * Upload de foto de perfil (fase 4), pela tela de Configurações. Modo API: o arquivo vai de
 * verdade para o servidor, que devolve um caminho em /uploads e serve o arquivo processado.
 */
const API = 'http://127.0.0.1:3198';
const TINY_PNG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'tiny.png');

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

async function loginNewUser(page: import('@playwright/test').Page, request: import('@playwright/test').APIRequestContext) {
  const email = `foto-${randomUUID()}@example.com`;
  const reg = await (await request.post(`${API}/api/auth/register`, { data: { email, password: 'senha-forte-123', nome: 'Foto' } })).json();
  await page.addInitScript(
    (s) => localStorage.setItem('api_session', JSON.stringify(s)),
    { accessToken: reg.accessToken, refreshToken: reg.refreshToken, expiresAt: Date.now() + 10 * 60_000, user: reg.user },
  );
  return reg;
}

test('envia uma foto pela tela, ela aparece e é servida pelo servidor; trocar apaga a antiga', async ({ page, request }) => {
  await loginNewUser(page, request);
  await page.goto('/config', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#profile-photo-input')).toBeAttached({ timeout: 30_000 });

  await page.locator('#profile-photo-input').setInputFiles(TINY_PNG);
  const img = page.getByTestId('profile-avatar-img');
  await expect(img).toBeVisible({ timeout: 15_000 });

  const firstSrc = await img.getAttribute('src');
  expect(firstSrc).toMatch(new RegExp(`^${API}/uploads/photos/[a-f0-9-]{36}\\.webp$`));

  const served = await request.get(firstSrc!);
  expect(served.status()).toBe(200);
  expect(served.headers()['content-type']).toContain('image/webp');

  // troca a foto: a antiga some do servidor
  await page.locator('#profile-photo-input').setInputFiles(TINY_PNG);
  await expect.poll(async () => img.getAttribute('src'), { timeout: 15_000 }).not.toBe(firstSrc);
  expect((await request.get(firstSrc!)).status()).toBe(404);
});

test('remover a foto limpa o avatar e apaga o arquivo do servidor', async ({ page, request }) => {
  await loginNewUser(page, request);
  await page.goto('/config', { waitUntil: 'domcontentloaded' });
  await page.locator('#profile-photo-input').setInputFiles(TINY_PNG);
  const img = page.getByTestId('profile-avatar-img');
  await expect(img).toBeVisible({ timeout: 15_000 });
  const src = await img.getAttribute('src');

  await page.getByTestId('profile-remove-photo-btn').click();
  await expect(img).toHaveCount(0, { timeout: 15_000 });
  expect((await request.get(src!)).status()).toBe(404);
});

test('arquivo que não é imagem mostra erro e não altera o avatar', async ({ page, request }) => {
  await loginNewUser(page, request);
  await page.goto('/config', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#profile-photo-input')).toBeAttached({ timeout: 30_000 });

  await page.locator('#profile-photo-input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('nao e imagem') });
  await expect(page.getByText(/Erro na imagem|Erro ao salvar foto/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('profile-avatar-img')).toHaveCount(0);
});
