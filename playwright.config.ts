import { defineConfig, devices } from '@playwright/test';

// Roda sobre a versão compilada (vite preview), no mesmo subcaminho
// do GitHub Pages: /sobra/.
const basePath = process.env.VITE_BASE_PATH ?? '/sobra/';

// Permite usar um Chromium já presente no ambiente (ex.: teste local sem
// baixar o navegador do Playwright). No CI, a variável fica vazia e o
// Playwright usa o Chromium instalado pelo workflow.
const chromiumLocal = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:4173${basePath}`,
    trace: 'retain-on-failure',
    ...(chromiumLocal
      ? { launchOptions: { executablePath: chromiumLocal, args: ['--no-sandbox'] } }
      : {}),
  },
  projects: [
    {
      name: 'celular',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } },
    },
    {
      name: 'computador',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: `http://127.0.0.1:4173${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
