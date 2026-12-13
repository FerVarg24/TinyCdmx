// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos
import { createAskHandler, buildSystemPrompt, MAX_QUESTION } from './ask-proxy.mjs';

const LM = [
  {
    id: 'templo-mayor',
    name: 'Templo Mayor',
    years: '1325–1521',
    blurb: 'Centro ceremonial.',
    era: 'Mexica',
    summary: 'Centro ceremonial de México-Tenochtitlan.',
    facts: ['Aquí se fundó Tenochtitlan en 1325.'],
  },
];

const okResponse = (text: string) =>
  ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text }] }) }) as unknown as Response;

describe('ask-proxy', () => {
  it('proxy_reads_key_from_env_not_vite_prefix', async () => {
    const fetch = vi.fn(async () => okResponse('Hola'));
    const good = createAskHandler({ env: { ANTHROPIC_API_KEY: 'sk-real', VITE_ANTHROPIC_API_KEY: 'sk-leak' }, fetch, landmarks: LM });
    const res = await good({ landmarkId: 'templo-mayor', question: '¿Quién lo construyó?' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ answer: 'Hola' });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers['x-api-key']).toBe('sk-real');

    const bad = createAskHandler({ env: { VITE_ANTHROPIC_API_KEY: 'sk-leak' }, fetch, landmarks: LM });
    fetch.mockClear();
    const res2 = await bad({ landmarkId: 'templo-mayor', question: 'hola' });
    expect(res2.status).toBe(500);
    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.stringify(res2.body)).not.toContain('sk-');
  });

  it('proxy_builds_prompt_with_landmark_context', async () => {
    const fetch = vi.fn(async () => okResponse('ok'));
    const h = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: 'otro-modelo' }, fetch, landmarks: LM });
    await h({ landmarkId: 'templo-mayor', question: '¿Cuándo se fundó?' });
    const init = (fetch.mock.calls[0] as unknown as [string, { body: string }])[1];
    const body = JSON.parse(init.body);
    expect(body.model).toBe('otro-modelo');
    expect(body.max_tokens).toBe(300);
    expect(body.messages).toEqual([{ role: 'user', content: '¿Cuándo se fundó?' }]);
    expect(body.system).toContain('Templo Mayor');
    expect(body.system).toContain('Aquí se fundó Tenochtitlan en 1325.');
    expect(body.system).toMatch(/2.?3 frases/);
    expect(buildSystemPrompt(LM[0])).toContain('Mexica');

    const h2 = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch, landmarks: LM });
    await h2({ landmarkId: 'templo-mayor', question: 'x' });
    expect(JSON.parse((fetch.mock.calls[1] as unknown as [string, { body: string }])[1].body).model).toBe('claude-haiku-5-5');
  });

  it('proxy_haiku_model_uses_1024_tokens_without_tools', async () => {
    const fetch = vi.fn(async () => okResponse('ok'));
    const h = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: 'claude-haiku-5-5' }, fetch, landmarks: LM });
    await h({ landmarkId: 'templo-mayor', question: 'hola' });
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.max_tokens).toBe(1024);
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.output_config).toEqual({ effort: 'low' });
    expect(body.tools).toBeUndefined();
  });

  it('proxy_rejects_long_or_empty_question', async () => {
    const fetch = vi.fn(async () => okResponse('ok'));
    const h = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch, landmarks: LM });
    expect((await h({ landmarkId: 'templo-mayor', question: '   ' })).status).toBe(400);
    expect((await h({ landmarkId: 'templo-mayor', question: 'a'.repeat(MAX_QUESTION + 1) })).status).toBe(400);
    expect((await h({ landmarkId: 'templo-mayor', question: 42 })).status).toBe(400);
    expect((await h({ landmarkId: 'no-existe', question: 'hola' })).status).toBe(400);
    expect((await h(null)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
    expect((await h({ landmarkId: 'templo-mayor', question: 'a'.repeat(MAX_QUESTION) })).status).toBe(200);
  });

  it('proxy_times_out_gracefully', async () => {
    const fetch = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))),
    );
    const h = createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch, landmarks: LM, timeoutMs: 20 });
    const res = await h({ landmarkId: 'templo-mayor', question: 'hola' });
    expect(res.status).toBe(504);
    expect(res.body.error).toMatch(/tard/i);
  });
});

describe('ask-proxy · Haiku 5.5 sin pensar', () => {
  const ask = (fetch: unknown) =>
    createAskHandler({ env: { ANTHROPIC_API_KEY: 'k' }, fetch, landmarks: LM }) as (i: unknown) => Promise<{ status: number; body: { answer?: string; error?: string } }>;
  const json = (data: unknown) => ({ ok: true, status: 200, json: async () => data }) as unknown as Response;

  it('proxy_disables_thinking_effort_low_and_1024_tokens', async () => {
    const fetch = vi.fn(async () => okResponse('ok'));
    await ask(fetch)({ landmarkId: 'templo-mayor', question: 'hola' });
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.max_tokens).toBe(1024);
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.output_config).toEqual({ effort: 'low' });
  });

  it('proxy_only_thinking_block_gives_clear_error_and_warns_without_key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi.fn(async () => json({ stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: 'hmm' }] }));
    const res = await ask(fetch)({ landmarkId: 'templo-mayor', question: 'hola' });
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/respuesta|corta|intenta/i);
    const logged = warn.mock.calls.flat().join(' ');
    expect(logged).toContain('max_tokens');
    expect(logged).toContain('thinking');
    expect(logged).not.toContain('sk-');
    expect(logged).not.toMatch(/\bk\b/);
    warn.mockRestore();
  });

  it('proxy_refusal_gives_clear_message', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi.fn(async () => json({ stop_reason: 'refusal', content: [] }));
    const res = await ask(fetch)({ landmarkId: 'templo-mayor', question: 'hola' });
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/reformul|no puedo|otra pregunta/i);
    warn.mockRestore();
  });
});
