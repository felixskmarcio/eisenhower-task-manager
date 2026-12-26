import { test, expect } from './isolation';

/**
 * Verificação de F1 (árvores duplicadas) e F2 (componentes dentro do render) da Matrix.
 * Roda só contra dados locais; ver isolation.ts.
 */

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'celular', width: 390, height: 844 },
];

async function openMatrix(page: import('@playwright/test').Page) {
  await page.goto('/matrix', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.quadrant-card').first()).toBeVisible({ timeout: 30_000 });
}

test('isolamento: a sessão é falsa e nada sai para a internet', async ({ page, blocked }) => {
  await openMatrix(page);
  expect(page.url()).toContain('/matrix'); // não foi redirecionado para /login
  const externos = new Set(blocked);
  console.log(`[isolamento] hosts externos bloqueados: ${[...externos].join(', ') || '(nenhum)'}`);
});

for (const vp of VIEWPORTS) {
  test(`F1 @${vp.name}: cada quadrante e cada tarefa existe uma só vez`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openMatrix(page);

    // 4 quadrantes, não 8.
    await expect(page.locator('.quadrant-card')).toHaveCount(4);

    // Nenhum id repetido no DOM (os cards usam id="task-<id>").
    const duplicados = await page.evaluate(() => {
      const seen = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => seen.set(el.id, (seen.get(el.id) || 0) + 1));
      return [...seen].filter(([, n]) => n > 1).map(([id, n]) => `${id} x${n}`);
    });
    expect(duplicados, `ids duplicados: ${duplicados.join(', ')}`).toEqual([]);

    // Cada tarefa semeada aparece uma vez.
    for (const titulo of ['Fechar proposta do cliente', 'Planejar o trimestre', 'Responder e-mails', 'Organizar a mesa']) {
      await expect(page.getByText(titulo, { exact: true })).toHaveCount(1);
    }

    // Seletor de tags ("Projeto:") uma só vez.
    await expect(page.getByText('Projeto:', { exact: true })).toHaveCount(1);
  });

  test(`F1 @${vp.name}: layout responsivo sem rolagem horizontal`, async ({ page }, info) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openMatrix(page);

    const boxes = await page.locator('.quadrant-card').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) };
      }),
    );
    const colunas = new Set(boxes.map((b) => b.x)).size;
    expect(colunas, JSON.stringify(boxes)).toBe(vp.width >= 768 ? 2 : 1);

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflowX).toBe(false);

    await page.screenshot({ path: `test-results/isolated/matrix-${vp.name}.png`, fullPage: true });
    info.annotations.push({ type: 'captura', description: `test-results/isolated/matrix-${vp.name}.png` });
  });
}

test('F1: concluir uma tarefa pelo celular mexe só em uma cópia', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMatrix(page);
  const card = page.locator('[id="task-iso-6"]');
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: 'Marcar como concluída' }).click();
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('tasks') || '[]'));
  expect(salvo.find((t: { id: string }) => t.id === 'iso-6')?.completed).toBe(true);
});

test('F2: a edição inline mantém o mesmo input enquanto o estado da Matrix muda', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMatrix(page);

  await page.getByText('Organizar a mesa', { exact: true }).dblclick();
  const input = page.locator('input[type="text"]').filter({ hasNot: page.locator('[role=combobox]') }).first();
  await expect(input).toBeFocused();

  // Marca o nó do DOM. Se o componente remontar, o nó muda e a marca some.
  await input.evaluate((el) => ((el as HTMLInputElement & { __marca?: number }).__marca = 42));

  // Cada tecla altera o estado da Matrix (inlineEditTitle) e re-renderiza o componente pai.
  await input.press('End');
  await page.keyboard.type('agora', { delay: 40 });

  const mesmoNo = await input.evaluate((el) => (el as HTMLInputElement & { __marca?: number }).__marca === 42);
  expect(mesmoNo, 'o input foi remontado: perdeu a marca do DOM').toBe(true);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('Organizar a mesaagora');
});

// BUG CONHECIDO (anterior ao F2): a tecla Espaço é engolida dentro do card. O dnd-kit
// registra os listeners de teclado no card inteiro e, sem activatorNode definido, chama
// preventDefault no Espaço digitado dentro do input de edição inline. Hoje este teste
// FALHA de propósito (test.fail); quando o bug for corrigido ele passa e o Playwright
// avisa para remover o test.fail.
test.fail('conhecido: dá para digitar espaço na edição inline', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMatrix(page);
  await page.getByText('Organizar a mesa', { exact: true }).dblclick();
  const input = page.locator('input[type="text"]').first();
  await expect(input).toBeFocused();
  await input.press('End');
  await page.keyboard.type(' agora', { delay: 40 });
  await expect(input).toHaveValue('Organizar a mesa agora', { timeout: 1500 });
});

test('F2: o card não remonta quando o estado do timer muda', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMatrix(page);

  const card = page.locator('[id="task-iso-1"]');
  await card.evaluate((el) => ((el as HTMLElement & { __marca?: number }).__marca = 7));

  // Selecionar a tarefa para o timer altera estado da Matrix (selectedTimerTask).
  await card.getByRole('button', { name: /Iniciar Timer|Selecionar para timer/ }).click();
  await page.waitForTimeout(300);

  const mesmoNo = await card.evaluate((el) => (el as HTMLElement & { __marca?: number }).__marca === 7);
  expect(mesmoNo, 'o card foi remontado ao mudar o estado da Matrix').toBe(true);
});

test('F2: console sem erros novos ao abrir a Matrix', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(`console: ${m.text()}`);
  });
  await openMatrix(page);
  await page.waitForTimeout(1000);
  // Requisições bloqueadas de propósito geram "Failed to load resource"/"Failed to fetch": não contam.
  // Também ignora o aviso <a> dentro de <a> do TrueFocus/NavigationLink no Layout: já existia
  // e não é da Matrix.
  const relevantes = erros.filter(
    (e) =>
      !/Failed to load resource|Failed to fetch|net::ERR|blockedbyclient|NetworkError|auth\/network-request-failed|ERR_BLOCKED/i.test(e) &&
      !(/validateDOMNesting/.test(e) && /TrueFocus/.test(e)),
  );
  expect(relevantes, relevantes.join('\n')).toEqual([]);
});
