import { defineConfig } from 'vitest/config';
import { LANDMARKS } from './src/data/landmarks';
// @ts-expect-error módulo .mjs sin tipos
import { askProxy } from './scripts/ask-proxy.mjs';
// @ts-expect-error módulo .mjs sin tipos
import { ttsProxy } from './scripts/tts-proxy.mjs';

export default defineConfig({
  plugins: [askProxy({ landmarks: LANDMARKS }), ttsProxy()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
