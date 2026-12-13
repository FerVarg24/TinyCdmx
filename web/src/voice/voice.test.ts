import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import { mountVoice } from './voice';

class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = '';
  interimResults = false;
  continuous = false;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  started = 0;
  stopped = 0;
  aborted = 0;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.started++;
  }
  stop() {
    this.stopped++;
    this.onend?.();
  }
  abort() {
    this.aborted++;
    this.onend?.();
  }
  say(text: string, isFinal: boolean) {
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal, length: 1 })] });
  }
}

let unmountPrev: (() => void) | null = null;

function setup(fetchImpl?: (url: string, init: { body: string }) => Promise<unknown>) {
  unmountPrev?.();
  document.body.innerHTML = '';
  FakeRecognition.last = null;
  const bus = createBus();
  const fetch = vi.fn(fetchImpl ?? (async () => ({ ok: true, json: async () => ({ answer: 'Se fundó en 1325.' }) })));
  const speak = vi.fn();
  const cancel = vi.fn();
  const unmount = mountVoice(document.body, bus, {
    Recognition: FakeRecognition as never,
    fetch: fetch as never,
    synth: { speak, cancel } as never,
    Utterance: class {
      constructor(public text: string) {}
    } as never,
  });
  unmountPrev = unmount;
  const panel = () => document.body.querySelector('.tcx-voice') as HTMLElement;
  const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }));
  return { bus, fetch, speak, cancel, unmount, panel, press };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  unmountPrev?.();
  unmountPrev = null;
  vi.useRealTimers();
});

describe('mountVoice', () => {
  it('voice_starts_only_when_landmark_focused', () => {
    const { bus, press } = setup();
    press();
    expect(FakeRecognition.last).toBeNull();
    window.dispatchEvent(new CustomEvent('tcx:voice-gesture'));
    expect(FakeRecognition.last).toBeNull();
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    window.dispatchEvent(new CustomEvent('tcx:voice-gesture'));
    expect(FakeRecognition.last?.started).toBe(1);
    expect(FakeRecognition.last?.lang).toBe('es-MX');
  });

  it('v_key_toggles_listening', () => {
    const { bus, press, panel } = setup();
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    expect(panel().dataset.state).toBe('listening');
    press();
    expect(FakeRecognition.last?.aborted).toBe(1);
    expect(panel().dataset.state).toBe('idle');
    press();
    expect(panel().dataset.state).toBe('listening');
    vi.advanceTimersByTime(8100);
    expect(FakeRecognition.last?.stopped).toBeGreaterThanOrEqual(1);
  });

  it('answer_panel_shows_states', async () => {
    const { bus, press, panel, fetch, speak } = setup();
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    expect(panel().dataset.state).toBe('listening');
    FakeRecognition.last?.say('¿cuándo se fundó?', false);
    expect(panel().textContent).toContain('¿cuándo se fundó?');
    FakeRecognition.last?.say('¿cuándo se fundó?', true);
    FakeRecognition.last?.stop();
    expect(panel().dataset.state).toBe('thinking');
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    const sent = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent).toEqual({ landmarkId: LANDMARKS[0].id, question: '¿cuándo se fundó?' });
    expect(panel().dataset.state).toBe('answering');
    expect(panel().textContent).toContain('Se fundó en 1325.');
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('answer_panel_shows_friendly_error_and_cooldown', async () => {
    const { bus, press, panel, fetch } = setup(async () => {
      throw new Error('red');
    });
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    FakeRecognition.last?.say('hola', true);
    FakeRecognition.last?.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(panel().dataset.state).toBe('error');
    expect(panel().textContent).toMatch(/no pude|intenta/i);
    press();
    expect(FakeRecognition.last?.started).toBe(1); // cooldown 3 s: no abre otra
    await vi.advanceTimersByTimeAsync(3100);
    press();
    expect(panel().dataset.state).toBe('listening');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('unfocus_cancels_and_hides_panel', () => {
    const { bus, press, panel, cancel } = setup();
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    bus.emit({ type: 'unfocus' });
    expect(panel().dataset.state).toBe('idle');
    expect(cancel).toHaveBeenCalled();
    expect(panel().hidden).toBe(true);
  });
});

describe('errores de dictado por código', () => {
  const speakErr = (code: string) => {
    const t = setup();
    t.bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    t.press();
    FakeRecognition.last?.onerror?.({ error: code });
    return t;
  };

  it('network_error_tells_to_use_chrome', () => {
    const { panel } = speakErr('network');
    expect(panel().dataset.state).toBe('error');
    expect(panel().textContent).toMatch(/no permite dictado.*Google Chrome/i);
  });

  it('audio_capture_error_says_no_microphone', () => {
    const { panel } = speakErr('audio-capture');
    expect(panel().textContent).toMatch(/No encuentro un micrófono/);
  });

  it('other_codes_show_the_code', () => {
    const { panel } = speakErr('language-not-supported');
    expect(panel().textContent).toContain('language-not-supported');
  });

  it('brave_is_warned_before_listening', () => {
    (navigator as unknown as { brave?: unknown }).brave = { isBrave: async () => true };
    try {
      const { bus, press, panel } = setup();
      bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
      press();
      expect(FakeRecognition.last?.started ?? 0).toBe(0);
      expect(panel().dataset.state).toBe('error');
      expect(panel().textContent).toMatch(/Brave.*Chrome/i);
    } finally {
      delete (navigator as unknown as { brave?: unknown }).brave;
    }
  });
});

describe('mountVoice · búsqueda web', () => {
  it('panel_shows_searching_after_3s_of_thinking', async () => {
    const { bus, press, panel } = setup(() => new Promise(() => {}));
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    FakeRecognition.last?.say('¿qué hay cerca?', true);
    FakeRecognition.last?.stop();
    expect(panel().dataset.state).toBe('thinking');
    expect(panel().textContent).toContain('Pensando');
    await vi.advanceTimersByTimeAsync(2900);
    expect(panel().textContent).not.toContain('Buscando');
    await vi.advanceTimersByTimeAsync(200);
    expect(panel().dataset.state).toBe('thinking');
    expect(panel().textContent).toContain('Buscando…');
    expect(panel().textContent).toContain('¿qué hay cerca?');
  });

  it('panel_searching_label_clears_on_answer', async () => {
    let done: (v: unknown) => void = () => {};
    const { bus, press, panel } = setup(() => new Promise((r) => (done = r)));
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    FakeRecognition.last?.say('hola', true);
    FakeRecognition.last?.stop();
    await vi.advanceTimersByTimeAsync(3100);
    done({ ok: true, json: async () => ({ answer: 'Listo.' }) });
    await vi.advanceTimersByTimeAsync(0);
    expect(panel().dataset.state).toBe('answering');
    expect(panel().textContent).not.toContain('Buscando');
    await vi.advanceTimersByTimeAsync(5000);
    expect(panel().textContent).not.toContain('Buscando');
  });
});


const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: URL | string, enc: string) => string };
const here = (import.meta as unknown as { dirname: string }).dirname;

describe('respuesta editorial', () => {
  it('answer_renders_as_caption_without_box', async () => {
    const { bus, press, panel } = setup();
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    FakeRecognition.last?.say('¿quién la diseñó?', true);
    FakeRecognition.last?.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(panel().dataset.state).toBe('answering');
    expect(panel().querySelector('.tcx-voice__q')?.textContent).toBe('— ¿quién la diseñó?');
    expect(panel().querySelector('.tcx-voice__text')?.textContent).toBe('“Se fundó en 1325.”');
    expect((panel().querySelector('.tcx-voice__state') as HTMLElement).hidden).toBe(true);
    expect(panel().textContent).not.toContain('Respondiendo');
    const css = readFileSync(`${here}/voice.css`, 'utf8');
    const rule = /\.tcx-voice\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).not.toMatch(/border\s*:/);
    expect(rule).not.toMatch(/box-shadow/);
    expect(rule).not.toMatch(/background\s*:\s*(?!none|transparent)/);
    expect(rule).toMatch(/text-align:\s*center/);
    expect(css).not.toMatch(/text-transform:\s*uppercase/);
  });

  it('answer_state_line_is_quiet_and_errors_keep_the_tone', async () => {
    const { bus, press, panel } = setup(async () => ({ ok: false, json: async () => ({ error: 'Sin red.' }) }));
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    press();
    expect(panel().querySelector('.tcx-voice__state')?.textContent).toBe('Escuchando…');
    FakeRecognition.last?.say('¿y el techo?', true);
    FakeRecognition.last?.stop();
    expect(panel().querySelector('.tcx-voice__q')?.textContent).toBe('— ¿y el techo?');
    await vi.advanceTimersByTimeAsync(0);
    expect(panel().dataset.state).toBe('error');
    expect(panel().querySelector('.tcx-voice__text')?.textContent).toBe('Sin red.');
  });
});

describe('voz con ElevenLabs (TCX-046)', () => {
  it('voice_uses_tts_player_when_given', async () => {
    const speakTts = vi.fn(async () => {});
    const cancelTts = vi.fn();
    unmountPrev?.();
    document.body.innerHTML = '';
    FakeRecognition.last = null;
    const bus = createBus();
    unmountPrev = mountVoice(document.body, bus, {
      Recognition: FakeRecognition as never,
      fetch: (async () => ({ ok: true, json: async () => ({ answer: 'Hola museo.' }) })) as never,
      synth: { speak: vi.fn(), cancel: vi.fn() } as never,
      Utterance: class { constructor(public text: string) {} } as never,
      tts: { speak: speakTts, cancel: cancelTts },
    });
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[0].id });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }));
    FakeRecognition.last!.say('hola', true);
    FakeRecognition.last!.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(speakTts).toHaveBeenCalledWith('Hola museo.');
    expect(document.body.querySelector('.tcx-voice__text')!.textContent).toContain('Hola museo.');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }));
    expect(cancelTts).toHaveBeenCalled();
  });
});
