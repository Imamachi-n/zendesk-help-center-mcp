import { defineConfig } from 'vitest/config';

// One project for each browser, so that they run at the same time. To run one: --project webkit
export default defineConfig({
  test: {
    globalSetup: 'test/browser/make-samples.ts',
    projects: ['chromium', 'webkit', 'firefox'].map((name) => ({
      test: {
        name,
        env: { BROWSER: name },
        include: ['test/browser/*.browser.ts'],
        testTimeout: 20_000,
        hookTimeout: 30_000,
      },
    })),
  },
});
