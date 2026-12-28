import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/{unit,integration}/**/*.test.mjs'],
    setupFiles: ['tests/fixtures/gm.mjs'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
