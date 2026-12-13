import { describe, expect, it, vi } from 'vitest';
import { createTts } from './tts';

class FakeTarget {
  handlers: Record<string, (() => void)[]> = {};
  addEventListener(t: string, h: () => void) {
    (this.handlers[t] ??= []).push(h);
  }
  removeEventListener(t: string, h: () => void) {
    this.handlers[t] = (this.handlers[t] ?? []).filter((x) => x !== h);
  }
  fire(t: string) {
    [...(this.handlers[t] ?? [])].forEach((h) => h());
  }
}

function makeCtx() {
  const state = { created: 0, resumed: 0, started: 0, decoded: 0, fail: false };
  class FakeCtx {
    state = 'suspended';
    destination = {};
    constructor() {
      state.created++;
    }
    resume = vi.fn(async () => {
      state.resumed++;
      this.state = 'running';
    });
    decodeAudioData = vi.fn(async () => {
      if (state.fail) throw new Error('decode');
      state.decoded++;
      return { duration: 1 };
    });
    createBuffer = () => ({});
    createBufferSource() {
      const src = {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect: vi.fn(),
        start: vi.fn(() => {
          if (this.state !== 'running') throw new Error('suspendido');
          state.started++;
        }),
        stop: vi.fn(),
      };
      return src;
    }
  }
  return { Ctx: FakeCtx, state };
}

const okRes = () =>
  ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8), blob: async () => new Blob(['x']) }) as unknown as Response;

function mk(extra: Record<string, unknown> = {}) {
  const target = new FakeTarget();
  const { Ctx, state } = makeCtx();
  const fallback = vi.fn();
  const warn = vi.fn();
  const tts = createTts({
    fetch: vi.fn(async () => okRes()) as never,
    AudioContext: Ctx as never,
    eventTarget: target as never,
    warn,
    fallback,
    ...extra,
  });
  return { tts, target, state, fallback, warn };
}

describe('tts unlock', () => {
  it('audio_unlocks_on_first_interaction', async () => {
    const { target, state } = mk();
    expect(state.created).toBe(0);
    target.fire('keydown');
    expect(state.created).toBe(1);
    expect(state.resumed).toBe(1);
    target.fire('pointerdown');
    target.fire('touchstart');
    expect(state.created).toBe(1);
  });

  it('plays_elevenlabs_after_async_answer_without_fallback', async () => {
    const { tts, target, state, fallback } = mk();
    target.fire('keydown');
    await new Promise((r) => setTimeout(r, 5));
    state.started = 0;
    await tts.speak('Hola');
    expect(state.decoded).toBe(1);
    expect(state.started).toBe(1);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('fallback_logs_reason', async () => {
    const { tts, target, state, fallback, warn } = mk();
    target.fire('keydown');
    state.fail = true;
    await tts.speak('Hola');
    expect(fallback).toHaveBeenCalledWith('Hola');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(' '))).toContain('decode');
  });
});
