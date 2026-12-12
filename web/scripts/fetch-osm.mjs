// Una sola consulta a Overpass; el JSON resultante se commitea y la app nunca vuelve a la red.
// Uso: node web/scripts/fetch-osm.mjs   (o: ... --from-file respuesta.json)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpassQuery, toOsmData } from './osm-lib.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data/cdmx-osm.json');
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

async function fetchOverpass() {
  let last;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(overpassQuery()),
        headers: { 'content-type': 'application/x-www-form-urlencoded' } });
      const body = res.ok ? await res.json().catch(() => null) : null;
      if (!body?.remark && !body?.error && body?.elements?.some(el => el.tags?.building)) return body;
      last = new Error(`${url} → HTTP ${res.status} ${body?.error ?? body?.remark ?? 'sin elementos'}`);
      console.error(String(last.message).slice(0, 200));
    } catch (e) {
      last = e;
      console.error(`${url} → ${e.cause?.message ?? e.message}`);
    }
  }
  throw last;
}

const fromFile = process.argv.indexOf('--from-file');
const raw = fromFile > 0 ? JSON.parse(await readFile(process.argv[fromFile + 1], 'utf8')) : await fetchOverpass();
const data = toOsmData(raw);
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data));
console.log(`buildings=${data.buildings.length} parks=${data.parks.length} water=${data.water.length} roads=${data.roads.length} → ${OUT}`);
