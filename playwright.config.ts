import { defineConfig, devices } from '@playwright/test';

// Run `npm run build` before `npm run test:e2e` — this serves the built
// dist/ output, it does not build it.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  webServer: {
    command: 'npm run preview -- --port 4173',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  use: {
    // Must match vite.config.ts's `base` — vite preview serves the built app
    // under this subpath, and a leading '/' in page.goto() would otherwise
    // discard it (URL resolution treats a leading slash as origin-relative).
    baseURL: 'http://localhost:4173/matika/',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
