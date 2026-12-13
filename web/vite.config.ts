import { defineConfig } from 'vitest/config';
import { LANDMARKS } from './src/data/landmarks';
// @ts-expect-error módulo .mjs sin tipos
import { askProxy } from './scripts/ask-proxy.mjs';

export default defineConfig({
  plugins: [askProxy({ landmarks: LANDMARKS })],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
