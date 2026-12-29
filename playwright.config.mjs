import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  use: { isMobile: true, hasTouch: true },
  projects: [
    { name: 'WebKit', use: { browserName: 'webkit', viewport: { width: 375, height: 667 } } },
    { name: 'Chromium', use: { browserName: 'chromium', viewport: { width: 393, height: 852 } } },
  ],
})
