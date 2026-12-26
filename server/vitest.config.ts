import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Sem isto o Vite sobe as pastas e carrega o postcss.config.js do front.
  css: { postcss: {} },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
