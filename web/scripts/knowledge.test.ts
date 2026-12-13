// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos
import { createAskHandler } from './ask-proxy.mjs';

const LM = [
  { id: 'templo-mayor', name: 'Templo Mayor', years: '1325–1521', blurb: 'Centro ceremonial.', facts: ['Dato de la ficha.'] },
  { id: 'sin-archivo', name: 'Sin Archivo', years: '2000', blurb: 'Hito sin ficha de conocimiento.' },
];

const okResponse = () =>
  ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'ok' }] }) }) as unknown as Response;

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'knowledge-'));
  writeFileSync(join(dir, 'templo-mayor.md'), '# Templo Mayor\nTEXTO-DEL-TEMPLO');
  writeFileSync(join(dir, 'cdmx.md'), '# CDMX\nTEXTO-GENERAL-CDMX');
  const fetch = vi.fn(async () => okResponse());
  const handler = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch, landmarks: LM, knowledgeDir: dir });
  const bodyOf = (i = 0) => JSON.parse((fetch.mock.calls[i] as unknown as [string, { body: string }])[1].body);
  return { dir, fetch, handler, bodyOf };
}

const systemText = (system: unknown) =>
  typeof system === 'string' ? system : (system as { text: string }[]).map((b) => b.text).join('\n');

describe('knowledge', () => {
  it('system_prompt_includes_landmark_knowledge', async () => {
    const { handler, bodyOf } = setup();
    expect((await handler({ landmarkId: 'templo-mayor', question: 'hola' })).status).toBe(200);
    const text = systemText(bodyOf().system);
    expect(text).toContain('TEXTO-DEL-TEMPLO');
    expect(text).toContain('TEXTO-GENERAL-CDMX');
    expect(text).toContain('Dato de la ficha.');
    expect(text).toMatch(/nunca digas/i);
    expect(bodyOf().messages).toEqual([{ role: 'user', content: 'hola' }]);
  });

  it('knowledge_block_is_cached', async () => {
    const { handler, bodyOf } = setup();
    await handler({ landmarkId: 'templo-mayor', question: 'hola' });
    const system = bodyOf().system as { type: string; text: string; cache_control?: unknown }[];
    expect(Array.isArray(system)).toBe(true);
    const block = system.find((b) => b.text.includes('TEXTO-DEL-TEMPLO'));
    expect(block?.cache_control).toEqual({ type: 'ephemeral' });
  });

  it('missing_knowledge_falls_back_to_card', async () => {
    const { handler, bodyOf } = setup();
    const res = await handler({ landmarkId: 'sin-archivo', question: 'hola' });
    expect(res.status).toBe(200);
    const text = systemText(bodyOf().system);
    expect(text).toContain('Sin Archivo');
    expect(text).not.toContain('TEXTO-DEL-TEMPLO');

    const noDir = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch: vi.fn(async () => okResponse()), landmarks: LM, knowledgeDir: '/no/existe' });
    expect((await noDir({ landmarkId: 'templo-mayor', question: 'hola' })).status).toBe(200);
  });
});
