// Mide tiempo de cuadro (media y p95) en 3 recorridos fijos con Chromium + GPU.
// Uso: node scripts/bench.mjs [--url http://localhost:4173] [--shots DIR] [--label antes] [--reps N] [--only TEXTO] [--nostats]
// Requiere la app sirviéndose (npm run build && npx vite preview) y el paquete `playwright`
// (resuelto desde node_modules, o desde PW_MODULE_DIR, p. ej. un directorio con playwright instalado).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('url', 'http://localhost:4173');
const shots = arg('shots', '');
const label = arg('label', '');
const reps = Number(arg('reps', '3'));
const only = arg('only', '');
const noStats = process.argv.includes('--nostats'); // línea base sin medidor: solo capturas (con --reps 0)

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const dir = process.env.PW_MODULE_DIR || '/private/tmp';
    return createRequire(`${dir}/`)('playwright');
  }
}

const { chromium } = await loadPlaywright();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARGS = ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-frame-rate-limit', '--disable-gpu-vsync'];

async function open(browser, query = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await page.goto(`${base}/?stats=1${query}`, { waitUntil: 'load' });
  if (!noStats) await page.waitForFunction(() => window.__tcxStats && window.__tcxStats.stats().count > 30, null, { timeout: 60000 });
  await sleep(4000); // la ciudad real llega por fetch y reemplaza al fixture
  return page;
}

async function measure(page, ms) {
  await page.evaluate(() => window.__tcxStats.reset());
  await sleep(ms);
  return page.evaluate(() => window.__tcxStats.stats());
}

const tours = {
  'isla completa': async (page) => measure(page, 8000),
  'hito enfocado': async (page) => {
    await page.keyboard.press('1');
    await sleep(500);
    await page.keyboard.press('Enter');
    await sleep(5000);
    return measure(page, 6000);
  },
  'giro con teclado': async (page) => {
    await page.evaluate(() => window.__tcxStats.reset());
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('ArrowRight');
      await sleep(500);
    }
    return page.evaluate(() => window.__tcxStats.stats());
  },
};

const browser = await chromium.launch({ headless: true, args: ARGS });
const rows = [];
// La máquina puede estar cargada: cada recorrido se repite `reps` veces y se reporta la repetición más rápida.
for (const [name, run] of Object.entries(tours)) {
  if (only && !name.includes(only)) continue;
  let best;
  for (let i = 0; i < reps; i++) {
    const page = await open(browser);
    const s = await run(page);
    await page.close();
    if (!best || s.mean < best.mean) best = s;
  }
  rows.push({ name, ...best });
}

if (shots) {
  mkdirSync(shots, { recursive: true });
  const themes = ['atardecer', 'neon', 'holo'];
  const pre = label ? `${label}-` : '';
  for (const theme of themes) {
    // Página nueva por tema: la isla se captura antes de enfocar, sin arrastrar estado del hito anterior.
    const page = await open(browser);
    // El tema inicial puede no ser Atardecer: se alterna con M hasta llegar al pedido.
    for (let k = 0; k < 3 && (await page.evaluate(() => document.documentElement.dataset.theme)) !== theme; k++) {
      await page.keyboard.press('m');
      await sleep(300);
    }
    await sleep(3000);
    const got = await page.evaluate(() => document.documentElement.dataset.theme);
    if (got !== theme) throw new Error(`tema esperado ${theme}, hay ${got}`);
    await page.screenshot({ path: `${shots}/${pre}${theme}-isla.png` });
    await page.keyboard.press('1');
    await sleep(500);
    await page.keyboard.press('Enter');
    await sleep(5000);
    await page.screenshot({ path: `${shots}/${pre}${theme}-hito.png` });
    await page.close();
  }
}
await browser.close();

console.log(`| recorrido${label ? ` (${label})` : ''} | media ms | p95 ms | FPS |\n|---|---|---|---|`);
for (const r of rows) console.log(`| ${r.name} | ${r.mean.toFixed(2)} | ${r.p95.toFixed(2)} | ${r.fps.toFixed(1)} |`);
