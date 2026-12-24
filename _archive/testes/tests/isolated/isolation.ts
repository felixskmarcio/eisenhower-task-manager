import { test as base, expect, type Page } from '@playwright/test';

/**
 * Fixture de isolamento. Garante que NENHUMA requisição saia para a internet
 * (API de produção, Google...) e usa dados 100% locais.
 *
 * - Toda requisição cuja origem não seja 127.0.0.1/localhost é abortada e registrada em `blocked`.
 * - A sessão é FALSA (token fictício) e fica em localStorage na chave que o cliente da API
 *   própria usa (ver src/services/apiAuth.ts); o front-end só lê o storage, nunca valida a
 *   assinatura no cliente. Uma chamada real a /api/profile ou /api/tasks pode sair para
 *   127.0.0.1 (VITE_API_URL): se nada estiver escutando lá, o front-end trata como erro de
 *   rede e mantém o cache local (ver Matrix.tsx), então o teste não depende de um servidor
 *   de verdade no ar.
 * - As tarefas vêm do localStorage ('tasks'), como a Matrix já faz.
 */

// Mesma chave de src/services/apiAuth.ts.
const SESSION_KEY = 'api_session';

export interface SeedTask {
  id: string;
  title: string;
  description?: string;
  urgency: number;
  importance: number;
  quadrant: 0 | 1 | 2 | 3; // a Matrix usa 0-based: 0 Fazer, 1 Agendar, 2 Delegar, 3 Eliminar
  completed?: boolean;
}

export const SEED_TASKS: SeedTask[] = [
  { id: 'iso-1', title: 'Fechar proposta do cliente', urgency: 9, importance: 9, quadrant: 0 },
  { id: 'iso-2', title: 'Enviar relatório semanal', description: 'Antes das 18h', urgency: 8, importance: 8, quadrant: 0 },
  { id: 'iso-3', title: 'Planejar o trimestre', urgency: 3, importance: 9, quadrant: 1 },
  { id: 'iso-4', title: 'Estudar testes automatizados', urgency: 2, importance: 7, quadrant: 1 },
  { id: 'iso-5', title: 'Responder e-mails', urgency: 8, importance: 3, quadrant: 2 },
  { id: 'iso-6', title: 'Organizar a mesa', urgency: 2, importance: 2, quadrant: 3 },
];

export async function isolate(page: Page, tasks: SeedTask[] = SEED_TASKS) {
  const blocked: string[] = [];

  await page.context().route('**/*', (route) => {
    const url = new URL(route.request().url());
    const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
    if (local || url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();

    blocked.push(`${url.protocol}//${url.host}`);
    return route.abort('blockedbyclient');
  });

  await page.addInitScript(
    ({ key, tasks }) => {
      const now = Date.now();
      localStorage.setItem(
        key,
        JSON.stringify({
          accessToken: 'isolated-test-token',
          refreshToken: 'isolated-test-refresh',
          expiresAt: now + 1000 * 60 * 60 * 24 * 365, // longe no futuro: não tenta renovar via rede
          user: {
            id: '00000000-0000-4000-8000-000000000001',
            email: 'teste-isolado@example.invalid',
            nome: 'Teste Isolado',
            role: 'USER',
          },
        }),
      );
      localStorage.setItem(
        'tasks',
        JSON.stringify(
          tasks.map((t) => ({
            ...t,
            completed: !!t.completed,
            tags: [],
            start_date: null,
            createdAt: new Date().toISOString(),
            completedAt: null,
          })),
        ),
      );
    },
    { key: SESSION_KEY, tasks },
  );

  return blocked;
}

export const test = base.extend<{ blocked: string[] }>({
  // auto: true => roda em TODO teste, mesmo que ele não peça `blocked`.
  // Sem isso, um teste que esquece o fixture abriria a página sem isolamento.
  blocked: [
    async ({ page }, use) => {
      const blocked = await isolate(page);
      await use(blocked);
    },
    { auto: true },
  ],
});

export { expect };
