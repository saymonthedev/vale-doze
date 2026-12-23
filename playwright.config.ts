import { defineConfig, devices } from '@playwright/test'

const PORT = 3100

/**
 * Testes de ponta a ponta, com o aplicativo compilado e o Supabase local no ar:
 *   npm run db:start
 *   npm run test:e2e
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Pixel 7'],
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}` },
    reuseExistingServer: true,
    timeout: 180_000,
  },
})
