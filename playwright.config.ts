// Smoke and install tests against the built site (run the build first), served by
// scripts/serve-dist.mjs under the base path (site.config.mjs; LANDING_BASE must match the build).
// Environment: LANDING_PORT picks the port (default 5294). Playwright itself reads
// PLAYWRIGHT_BROWSERS_PATH for its browsers; FONTCONFIG_FILE can point at a fonts setup. Keep CPU
// use low on shared machines: --project=chromium --workers=2 (README, "Checks").
//
// Projects: chromium and webkit-desktop run every spec except the phone one (tests that need
// Chromium-only tooling skip themselves on WebKit, with the reason); webkit runs only
// tests/phone-webkit.spec.ts, as an iPhone 12 (touch, DPR 3, mobile Safari user agent).
import { defineConfig, devices } from '@playwright/test';
import { base } from './site.config.mjs';

const port = Number(process.env.LANDING_PORT ?? 5294);
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: true,
  reporter: [['list']],
  // Tests open relative URLs ('./', './#install'), so they land under the base.
  use: { baseURL: `${origin}${base}` },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' }, testIgnore: /phone-webkit\.spec\.ts/ },
    { name: 'webkit-desktop', use: { browserName: 'webkit' }, testIgnore: /phone-webkit\.spec\.ts/ },
    { name: 'webkit', use: { ...devices['iPhone 12'] }, testMatch: /phone-webkit\.spec\.ts/ },
  ],
  webServer: {
    command: `node scripts/serve-dist.mjs ${port}`,
    url: `${origin}${base}`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
