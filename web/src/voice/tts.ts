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

export interface TtsDeps {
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
  let epoch = 0;
  let current: { audio: AudioLike; url: string } | null = null;
  let abort: AbortController | null = null;

  function stop() {
    abort?.abort();
    abort = null;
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
        if (!AudioCtor) throw new Error('sin Audio');
        const res = await doFetch('/api/tts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`tts ${res.status}`);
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
      } catch {
        if (mine !== epoch) return;
        stop();
        deps.fallback(text);
      }
    },
  };
}
