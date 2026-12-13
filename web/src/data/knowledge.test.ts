import { describe, expect, it } from 'vitest';
import { LANDMARKS } from './landmarks';

const files = (
  import.meta as unknown as {
    glob: (p: string, o: object) => Record<string, string>;
  }
).glob('./knowledge/*.md', { query: '?raw', import: 'default', eager: true });
const IDS = [...LANDMARKS.map((l) => l.id), 'cdmx'];
const has = (id: string) => `./knowledge/${id}.md` in files;
const read = (id: string) => files[`./knowledge/${id}.md`] ?? '';
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

describe('knowledge base', () => {
  it('knowledge_file_exists_for_every_landmark', () => {
    for (const id of IDS) expect(has(id), id).toBe(true);
  });

  it('knowledge_files_have_sources', () => {
    for (const id of IDS) {
      const t = read(id);
      const [body, fuentes = ''] = t.split(/^## Fuentes\s*$/m);
            expect((fuentes.match(/https?:\/\/\S+/g) ?? []).length, `${id} URLs`).toBeGreaterThanOrEqual(2);
      const datos = body.split('\n').filter((l: string) => /^\s*[-*]\s+\S/.test(l));
      expect(datos.length, `${id} datos`).toBeGreaterThanOrEqual(8);
    }
  });

  it('knowledge_files_within_size', () => {
    for (const id of IDS) {
      const n = words(read(id));
      expect(n, `${id} palabras`).toBeGreaterThanOrEqual(500);
      expect(n, `${id} palabras`).toBeLessThanOrEqual(1500);
    }
  });
});
