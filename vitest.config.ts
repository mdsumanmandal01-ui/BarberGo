import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    globals: true,
    testTimeout: 15000,
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
