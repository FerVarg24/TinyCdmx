// Graba demo/plan-b.mp4: flujo de 5 pasos por teclado en Chromium headless.
// Uso: PLAYWRIGHT_DIR=<ruta a node_modules/playwright> node demo/record.mjs (con `vite preview` en :4173)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_DIR);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'demo/raw', size: { width: 1280, height: 720 } }, reducedMotion: 'no-preference' });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4173');
await wait(6000);                       // 1 reposo
for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight']) { await page.keyboard.press(k); await wait(3500); } // 3 swipe
await page.keyboard.press('Enter'); await wait(5000);   // 4 ficha
await page.keyboard.press('m'); await wait(5000);       // 5 neón
await page.keyboard.press('m'); await wait(3000);
await page.keyboard.press('ArrowLeft'); await wait(3500);
await ctx.close(); await browser.close();
