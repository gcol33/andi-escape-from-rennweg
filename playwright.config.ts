import { player } from './player.ts';
import { defineConfig } from '@playwright/test';

/** Port of the preview server; set SW_E2E_PORT to run beside another test run. */
process.env.SCENEWEAVER_PASSWORD = player.gate?.password;
const base = '/andi-escape-from-rennweg/';
const output = process.env.ANDI_BUILD_DIR ?? 'dist';
const port = Number(process.env.SW_E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 4,
  timeout: 600_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}${base}`,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --outDir "${output}" --port ${port} --strictPort --base ${base}`,
    url: `http://localhost:${port}${base}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
