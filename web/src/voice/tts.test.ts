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
