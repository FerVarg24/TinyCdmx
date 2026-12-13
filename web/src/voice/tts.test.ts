import { describe, expect, it, vi } from 'vitest';
import { createTts } from './tts';

class FakeAudio {
  static all: FakeAudio[] = [];
  paused = false;
  onended: (() => void) | null = null;
  constructor(public src: string) {
    FakeAudio.all.push(this);
  }
  static blocked = false;
  play = vi.fn(async () => {
    if (FakeAudio.blocked) throw new Error('bloqueado');
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
}

const okRes = () => ({ ok: true, blob: async () => new Blob(['x']) }) as unknown as Response;
const mk = (fetchImpl: () => Promise<unknown>, extra: Record<string, unknown> = {}) => {
  FakeAudio.all = [];
  const fallback = vi.fn();
  const tts = createTts({
    fetch: vi.fn(fetchImpl) as never,
    Audio: FakeAudio as never,
    createObjectURL: () => 'blob:x',
    revokeObjectURL: () => {},
    fallback,
    ...extra,
  });
  return { tts, fallback };
};

describe('tts client', () => {
  it('client_falls_back_to_speech_synthesis', async () => {
    const a = mk(async () => ({ ok: false, status: 502 }));
    await a.tts.speak('Hola');
    expect(a.fallback).toHaveBeenCalledWith('Hola');
    const b = mk(async () => { throw new Error('red'); });
    await b.tts.speak('Hola');
    expect(b.fallback).toHaveBeenCalledWith('Hola');
    const c = mk(async () => okRes());
    FakeAudio.blocked = true;
    await c.tts.speak('Hola');
    expect(c.fallback).toHaveBeenCalledWith('Hola');
    FakeAudio.blocked = false;
    const d = mk(async () => okRes());
    await d.tts.speak('Hola');
    expect(d.fallback).not.toHaveBeenCalled();
    expect(FakeAudio.all).toHaveLength(1);
  });

  it('new_question_cancels_previous_audio', async () => {
    const { tts, fallback } = mk(async () => okRes());
    await tts.speak('uno');
    const first = FakeAudio.all[0];
    await tts.speak('dos');
    expect(first.pause).toHaveBeenCalled();
    tts.cancel();
    expect(FakeAudio.all[1].pause).toHaveBeenCalled();
    // una respuesta tardía de una petición cancelada no suena
    let release: (r: unknown) => void = () => {};
    const slow = mk(() => new Promise((r) => { release = r; }));
    const p = slow.tts.speak('lenta');
    slow.tts.cancel();
    release(okRes());
    await p;
    expect(FakeAudio.all).toHaveLength(0);
    expect(slow.fallback).not.toHaveBeenCalled();
    expect(fallback).not.toHaveBeenCalled();
  });
});

// --- TCX-047: desbloqueo de audio ---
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

const okResAb = () =>
  ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8), blob: async () => new Blob(['x']) }) as unknown as Response;

function mkUnlock(extra: Record<string, unknown> = {}) {
  const target = new FakeTarget();
  const { Ctx, state } = makeCtx();
  const fallback = vi.fn();
  const warn = vi.fn();
  const tts = createTts({
    fetch: vi.fn(async () => okResAb()) as never,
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
    const { target, state } = mkUnlock();
    expect(state.created).toBe(0);
    target.fire('keydown');
    expect(state.created).toBe(1);
    expect(state.resumed).toBe(1);
    target.fire('pointerdown');
    target.fire('touchstart');
    expect(state.created).toBe(1);
  });

  it('plays_elevenlabs_after_async_answer_without_fallback', async () => {
    const { tts, target, state, fallback } = mkUnlock();
    target.fire('keydown');
    await new Promise((r) => setTimeout(r, 5));
    state.started = 0;
    await tts.speak('Hola');
    expect(state.decoded).toBe(1);
    expect(state.started).toBe(1);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('fallback_logs_reason', async () => {
    const { tts, target, state, fallback, warn } = mkUnlock();
    target.fire('keydown');
    state.fail = true;
    await tts.speak('Hola');
    expect(fallback).toHaveBeenCalledWith('Hola');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(' '))).toContain('decode');
  });
});
