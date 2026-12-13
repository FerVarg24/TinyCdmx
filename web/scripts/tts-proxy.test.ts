// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos
import { createTtsHandler, MAX_TEXT } from './tts-proxy.mjs';

const audio = () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }) as unknown as Response;
const env = { ELEVENLABS_API_KEY: 'el-real', ELEVENLABS_VOICE_ID: 'voz1' };

describe('tts-proxy', () => {
  it('tts_proxy_reads_key_from_env_not_vite_prefix', async () => {
    const fetch = vi.fn(async () => audio());
    const good = createTtsHandler({ env: { ...env, VITE_ELEVENLABS_API_KEY: 'leak' }, fetch });
    const res = await good({ text: 'Hola' });
    expect(res.status).toBe(200);
    expect(res.contentType).toBe('audio/mpeg');
    expect(Buffer.from(res.body).length).toBe(3);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    expect(url).toContain('https://api.elevenlabs.io/v1/text-to-speech/voz1');
    expect(url).toContain('output_format=mp3');
    expect(init.headers['xi-api-key']).toBe('el-real');
    expect(JSON.parse(init.body).model_id).toBe('eleven_flash_v2_5');

    fetch.mockClear();
    const bad = createTtsHandler({ env: { VITE_ELEVENLABS_API_KEY: 'leak', ELEVENLABS_VOICE_ID: 'v' }, fetch });
    const res2 = await bad({ text: 'Hola' });
    expect(res2.status).toBe(500);
    expect(fetch).not.toHaveBeenCalled();
    const noVoice = createTtsHandler({ env: { ELEVENLABS_API_KEY: 'k' }, fetch });
    expect((await noVoice({ text: 'Hola' })).status).toBe(500);
    expect(JSON.stringify(res2.body)).not.toContain('leak');
  });

  it('tts_proxy_rejects_long_or_empty_text', async () => {
    const fetch = vi.fn(async () => audio());
    const h = createTtsHandler({ env, fetch });
    expect((await h({ text: '   ' })).status).toBe(400);
    expect((await h({})).status).toBe(400);
    expect((await h({ text: 'a'.repeat(MAX_TEXT + 1) })).status).toBe(400);
    expect(MAX_TEXT).toBe(600);
    expect((await h({ text: 'a'.repeat(MAX_TEXT) })).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('tts_proxy_caches_repeated_text', async () => {
    const fetch = vi.fn(async () => audio());
    const h = createTtsHandler({ env, fetch });
    await h({ text: 'Hola' });
    await h({ text: 'Hola' });
    expect(fetch).toHaveBeenCalledTimes(1);
    await h({ text: 'Otro' });
    expect(fetch).toHaveBeenCalledTimes(2);
    const small = createTtsHandler({ env, fetch, cacheSize: 2 });
    fetch.mockClear();
    await small({ text: 'a' });
    await small({ text: 'b' });
    await small({ text: 'c' });
    await small({ text: 'a' });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('tts_proxy_errors_on_quota_or_timeout', async () => {
    for (const status of [401, 402, 429]) {
      const fetch = vi.fn(async () => ({ ok: false, status }) as unknown as Response);
      const res = await createTtsHandler({ env, fetch })({ text: 'Hola' });
      expect(res.status).toBe(502);
      expect(res.contentType).toBeUndefined();
      expect(typeof (res.body as { error: string }).error).toBe('string');
    }
    const net = await createTtsHandler({ env, fetch: vi.fn(async () => { throw new Error('red'); }) })({ text: 'x' });
    expect(net.status).toBe(502);
    const hang = vi.fn((_u: string, init: { signal: AbortSignal }) => new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('abort'), { name: 'AbortError' })))));
    const t = await createTtsHandler({ env, fetch: hang as never, timeoutMs: 20 })({ text: 'x' });
    expect(t.status).toBe(504);
  });
});
