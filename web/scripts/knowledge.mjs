// Base de conocimiento por hito: lee web/src/data/knowledge/<id>.md y cdmx.md una vez y los guarda en caché.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SAFE_ID = /^[a-z0-9-]+$/i;

export function createKnowledge(dir) {
  const cache = new Map();
  const read = (name) => {
    if (!cache.has(name)) {
      let text = '';
      try {
        text = readFileSync(join(dir, `${name}.md`), 'utf8').trim();
      } catch {
        // sin archivo: se usa solo la ficha
      }
      cache.set(name, text);
    }
    return cache.get(name);
  };
  return {
    // texto del hito + cdmx.md, o '' si no hay nada
    forLandmark(id) {
      if (!dir || !SAFE_ID.test(String(id))) return '';
      return [read(id), read('cdmx')].filter(Boolean).join('\n\n');
    },
  };
}
