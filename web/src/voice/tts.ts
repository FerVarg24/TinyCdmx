// Cliente de voz con ElevenLabs: pide el mp3 al proxy y lo reproduce; si algo falla, cae a speechSynthesis.
export interface TtsPlayer {
  speak(text: string): Promise<void>;
  cancel(): void;
}

interface AudioLike {
  onended: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

interface CtxLike {
  state: string;
  destination: unknown;
  resume(): Promise<void>;
  decodeAudioData(b: ArrayBuffer): Promise<unknown>;
  createBuffer(ch: number, len: number, rate: number): unknown;
  createBufferSource(): {
    buffer: unknown;
    onended: (() => void) | null;
    connect(d: unknown): void;
    start(): void;
    stop(): void;
  };
}

interface TargetLike {
  addEventListener(t: string, h: () => void, o?: unknown): void;
  removeEventListener(t: string, h: () => void): void;
}

export interface TtsDeps {
  AudioContext?: new () => CtxLike;
  eventTarget?: TargetLike | null;
  warn?: (...a: unknown[]) => void;
  fetch?: typeof fetch;
  Audio?: new (src: string) => AudioLike;
  createObjectURL?: (b: Blob) => string;
  revokeObjectURL?: (u: string) => void;
  fallback: (text: string) => void;
}

export function createTts(deps: TtsDeps): TtsPlayer {
  const doFetch = deps.fetch ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
  const AudioCtor = deps.Audio ?? (globalThis as unknown as { Audio?: TtsDeps['Audio'] }).Audio;
  const makeUrl = deps.createObjectURL ?? ((b: Blob) => URL.createObjectURL(b));
  const freeUrl = deps.revokeObjectURL ?? ((u: string) => URL.revokeObjectURL(u));
  const g = globalThis as unknown as {
    AudioContext?: TtsDeps['AudioContext'];
    webkitAudioContext?: TtsDeps['AudioContext'];
    document?: TargetLike;
  };
  const CtxCtor = deps.AudioContext ?? g.AudioContext ?? g.webkitAudioContext;
  const warn = deps.warn ?? ((...a: unknown[]) => console.warn(...a));
  let ctx: CtxLike | null = null;
  let node: { onended: (() => void) | null; stop(): void } | null = null;
  let epoch = 0;

  // Safari solo deja sonar audio creado dentro de un gesto: se crea y reanuda el contexto en la primera interacción.
  function unlock() {
    if (!CtxCtor) return;
    try {
      ctx ??= new CtxCtor();
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start();
    } catch (e) {
      warn('tts: no se pudo desbloquear el audio', e);
    }
  }
  const target = deps.eventTarget === undefined ? g.document : deps.eventTarget;
  const events = ['keydown', 'pointerdown', 'touchstart'];
  const onGesture = () => {
    unlock();
    events.forEach((e) => target?.removeEventListener(e, onGesture));
  };
  if (CtxCtor) events.forEach((e) => target?.addEventListener(e, onGesture, { capture: true }));

  let current: { audio: AudioLike; url: string } | null = null;
  let abort: AbortController | null = null;

  function stop() {
    abort?.abort();
    abort = null;
    if (node) {
      node.onended = null;
      try {
        node.stop();
      } catch {
        /* ya detenido */
      }
      node = null;
    }
    const c = current;
    current = null;
    if (c) {
      c.audio.onended = null;
      c.audio.pause();
      freeUrl(c.url);
    }
  }

  return {
    cancel() {
      epoch++;
      stop();
    },
    async speak(text: string) {
      const mine = ++epoch;
      stop();
      const ctrl = new AbortController();
      abort = ctrl;
      try {
        if (!AudioCtor && !ctx) throw new Error('sin Audio');
        const res = await doFetch('/api/tts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`tts ${res.status}`);
        if (ctx) {
          const buf = await ctx.decodeAudioData(await res.arrayBuffer());
          if (mine !== epoch) return;
          if (ctx.state !== 'running') await ctx.resume();
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.onended = () => {
            if (node === src) node = null;
          };
          node = src;
          src.start();
          return;
        }
        if (!AudioCtor) throw new Error('sin Audio');
        const blob = await res.blob();
        if (mine !== epoch) return;
        const url = makeUrl(blob);
        const audio = new AudioCtor(url);
        current = { audio, url };
        audio.onended = () => {
          if (current?.audio === audio) {
            current = null;
            freeUrl(url);
          }
        };
        await audio.play();
      } catch (e) {
        if (mine !== epoch) return;
        warn('tts: caída a speechSynthesis', e);
        stop();
        deps.fallback(text);
      }
    },
  };
}
