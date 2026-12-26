import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Instância ISOLADA para testar a Matrix sem tocar em produção.
 *
 * - O Vite sobe em 127.0.0.1:5199 (porta própria) e é encerrado pelo Playwright ao final.
 * - O isolamento é feito no navegador: tests/isolated/isolation.ts aborta toda requisição
 *   que não seja para 127.0.0.1/localhost e injeta uma sessão FALSA da API própria.
 * - Só Chromium. Rodar: npx playwright test -c playwright.isolated.config.ts
 */
const PORT = 5199;

const fallbackChrome = process.env.LOCALAPPDATA
  ? `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1254\\chrome-win64\\chrome.exe`
  : undefined;
const PLAYWRIGHT_CHROME =
  process.env.PW_CHROME_PATH || (fallbackChrome && existsSync(fallbackChrome) ? fallbackChrome : undefined);

export default defineConfig({
  testDir: './tests/isolated',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: './test-results/isolated',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // O @playwright/test do projeto espera o Chromium 1208; se ele não estiver
        // instalado, usa o 1254 que já existe na máquina (do MCP do Playwright).
        // Para usar o do projeto: npx playwright install chromium
        launchOptions: { executablePath: PLAYWRIGHT_CHROME },
      },
    },
  ],
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
