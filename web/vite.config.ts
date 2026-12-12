import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    css: true, // los tests leen index.css con ?raw
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
