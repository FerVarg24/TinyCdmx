// Consultas a Overpass por cuadrantes (4×4) fusionadas; el JSON resultante se commitea y la app nunca vuelve a la red.
// Uso: node web/scripts/fetch-osm.mjs   (o: ... --from-file respuesta.json)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BBOX, overpassQuery, toOsmData, splitBbox, mergeDedupe, fetchWithRetry } from './osm-lib.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data/cdmx-osm.json');
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const GRID = 4;
const PAUSE_MS = 2500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CACHE = resolve(tmpdir(), 'tcx-osm-cells');

async function fetchCell(cell, i) {
  const file = resolve(CACHE, `${GRID}x${GRID}-${i}.json`);
  const cached = await readFile(file, 'utf8').then(JSON.parse, () => null);
  if (cached) return cached;
  await mkdir(CACHE, { recursive: true });
  let last;
  for (const url of ENDPOINTS) {
    try {
      const body = await fetchWithRetry(url, overpassQuery(cell));
      await writeFile(file, JSON.stringify(body));
      return body;
    } catch (e) {
      last = e;
      console.error(`${url} → ${e.cause?.message ?? e.message}`);
    }
  }
  throw last;
}

async function fetchOverpass() {
  const responses = [];
  const cells = splitBbox(BBOX, GRID);
  for (const [i, cell] of cells.entries()) {
    if (i) await sleep(PAUSE_MS);
    responses.push(await fetchCell(cell, i));
    console.error(`cuadrante ${i + 1}/${cells.length}: ${responses.at(-1).elements.length} elementos`);
  }
  return mergeDedupe(responses);
}

const fromFile = process.argv.indexOf('--from-file');
const raw = fromFile > 0 ? JSON.parse(await readFile(process.argv[fromFile + 1], 'utf8')) : await fetchOverpass();
const data = toOsmData(raw);
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data));
console.log(`buildings=${data.buildings.length} parks=${data.parks.length} water=${data.water.length} roads=${data.roads.length} → ${OUT}`);
