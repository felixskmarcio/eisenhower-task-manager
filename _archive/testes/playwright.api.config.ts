import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Teste de ponta a ponta do MODO API (fase 2): front-end <-> API Node.
 * Sobe DUAS coisas locais e as encerra ao final:
 *  - a API de desenvolvimento em memória (PGlite) em 127.0.0.1:3198, sem dados persistidos;
 *  - o Vite em 127.0.0.1:5198 com VITE_API_URL apontando para ela.
 * O isolamento de rede é o mesmo de tests/isolated/isolation.ts (nada sai da máquina).
 * Rodar: npx playwright test -c playwright.api.config.ts
 */
const WEB = 5198;
const API = 3198;

const fallbackChrome = process.env.LOCALAPPDATA
  ? `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1254\\chrome-win64\\chrome.exe`
  : undefined;
const PLAYWRIGHT_CHROME =
  process.env.PW_CHROME_PATH || (fallbackChrome && existsSync(fallbackChrome) ? fallbackChrome : undefined);

export default defineConfig({
  testDir: './tests/api',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: './test-results/api',
  use: { baseURL: `http://127.0.0.1:${WEB}`, trace: 'off' },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: PLAYWRIGHT_CHROME } },
    },
  ],
  webServer: [
    {
      command: 'npm --prefix server run dev:memory',
      url: `http://127.0.0.1:${API}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { PORT: String(API), CORS_ORIGINS: `http://127.0.0.1:${WEB}` },
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${WEB} --strictPort`,
      url: `http://127.0.0.1:${WEB}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { VITE_API_URL: `http://127.0.0.1:${API}` },
    },
  ],
});
