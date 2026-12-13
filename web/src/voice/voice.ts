import type { AppContext, EventBus } from '../contracts';
import { createTts } from './tts';
import './voice.css';

const LISTEN_MS = 8000;
const COOLDOWN_MS = 3000;
const MAX_QUESTION = 200;

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'answering' | 'error';

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface UtteranceLike {
  lang: string;
  onend: (() => void) | null;
}

export interface VoiceDeps {
  Recognition?: (new () => RecognitionLike) | null;
  fetch?: typeof fetch;
  synth?: { speak(u: unknown): void; cancel(): void } | null;
  Utterance?: new (text: string) => UtteranceLike;
  tts?: { speak(text: string): Promise<void>; cancel(): void } | null;
}

const LABELS: Record<VoiceState, string> = {
  idle: 'Pulsa V para preguntar',
  listening: 'Escuchando…',
  thinking: 'Pensando…',
  answering: '',
  error: 'Algo falló',
};

const SEARCH_AFTER_MS = 3000;
const BRAVE_MESSAGE = 'Brave no permite dictado: abre la app en Google Chrome.';

function dictationError(code: string): string {
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'Necesito permiso para usar el micrófono.';
  if (code === 'network') return 'Este navegador no permite dictado: abre la app en Google Chrome.';
  if (code === 'audio-capture') return 'No encuentro un micrófono.';
  return `No pude escuchar (${code}). Intenta de nuevo.`;
}

export function mountVoice(root: HTMLElement, bus: EventBus, deps: VoiceDeps = {}): () => void {
  const w = window as unknown as Record<string, unknown>;
  const Recognition = deps.Recognition === undefined ? ((w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as VoiceDeps['Recognition']) : deps.Recognition;
  const doFetch = deps.fetch ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
  const synth = deps.synth === undefined ? ((w.speechSynthesis ?? null) as VoiceDeps['synth']) : deps.synth;
  const Utterance = deps.Utterance ?? (w.SpeechSynthesisUtterance as VoiceDeps['Utterance']);

  function speakFallback(text: string) {
    if (!synth || !Utterance) return;
    const u = new Utterance(text);
    u.lang = 'es-MX';
    synth.cancel();
    synth.speak(u);
  }
  const tts =
    deps.tts === undefined
      ? createTts({ fallback: (t) => speakFallback(t) })
      : deps.tts;

  const panel = document.createElement('aside');
  panel.className = 'tcx-voice';
  panel.setAttribute('role', 'status');
  panel.setAttribute('aria-live', 'polite');
  panel.hidden = true;
  panel.innerHTML = '<p class="tcx-voice__q"></p><p class="tcx-voice__state"></p><p class="tcx-voice__text"></p>';
  const qEl = panel.querySelector('.tcx-voice__q') as HTMLElement;
  const stateEl = panel.querySelector('.tcx-voice__state') as HTMLElement;
  const textEl = panel.querySelector('.tcx-voice__text') as HTMLElement;
  root.appendChild(panel);

  let focused: string | null = null;
  let state: VoiceState = 'idle';
  let rec: RecognitionLike | null = null;
  let listenTimer: ReturnType<typeof setTimeout> | undefined;
  let cooldownUntil = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let epoch = 0; // invalida respuestas viejas al cambiar de hito o cancelar

  function render(next: VoiceState, text = '', question = '') {
    clearTimeout(searchTimer);
    state = next;
    panel.dataset.state = next;
    stateEl.textContent = LABELS[next];
    stateEl.hidden = !LABELS[next];
    qEl.textContent = question ? `— ${question}` : '';
    textEl.textContent = next === 'answering' && text ? `“${text}”` : text;
    textEl.hidden = !text;
  }

  function stopSpeech() {
    tts?.cancel();
    synth?.cancel();
  }

  function cancelListening() {
    clearTimeout(listenTimer);
    const r = rec;
    rec = null;
    r?.abort();
  }

  function reset() {
    epoch++;
    cancelListening();
    stopSpeech();
    render('idle');
    panel.hidden = focused === null;
  }

  function fail(message: string, question = '') {
    cooldownUntil = Date.now() + COOLDOWN_MS;
    render('error', message, question);
  }

  async function ask(landmarkId: string, question: string) {
    const mine = ++epoch;
    render('thinking', '', question);
    searchTimer = setTimeout(() => {
      if (mine === epoch && state === 'thinking') stateEl.textContent = 'Buscando…';
    }, SEARCH_AFTER_MS);
    try {
      const res = await doFetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ landmarkId, question }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (mine !== epoch) return;
      if (!res.ok || !data.answer) return fail(data.error || 'No pude responder ahora. Intenta de nuevo en un momento.', question);
      cooldownUntil = Date.now() + COOLDOWN_MS;
      render('answering', data.answer, question);
      if (tts) void tts.speak(data.answer);
      else speakFallback(data.answer);
    } catch {
      if (mine === epoch) fail('No pude conectarme. Intenta de nuevo en un momento.', question);
    }
  }

  function listen(landmarkId: string) {
    if (!Recognition) return fail('Este navegador no tiene reconocimiento de voz.');
    if ((navigator as unknown as { brave?: unknown }).brave) return fail(BRAVE_MESSAGE);
    const r = new Recognition();
    rec = r;
    r.lang = 'es-MX';
    r.interimResults = true;
    r.continuous = false;
    let transcript = '';
    r.onresult = (e) => {
      if (rec !== r) return;
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      transcript = text.trim();
      render('listening', transcript);
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      rec = null;
      clearTimeout(listenTimer);
      if (e.error === 'no-speech' || e.error === 'aborted') return render('idle');
      fail(dictationError(e.error));
    };
    r.onend = () => {
      if (rec !== r) return;
      rec = null;
      clearTimeout(listenTimer);
      if (!transcript) return render('idle');
      void ask(landmarkId, transcript.slice(0, MAX_QUESTION));
    };
    epoch++;
    render('listening');
    try {
      r.start();
    } catch {
      rec = null;
      return fail('No pude activar el micrófono.');
    }
    listenTimer = setTimeout(() => r.stop(), LISTEN_MS);
  }

  function toggle() {
    if (focused === null || state === 'thinking') return;
    if (state === 'listening') return reset();
    if (Date.now() < cooldownUntil) return;
    stopSpeech();
    listen(focused);
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'v' || e.key === 'V') toggle();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('tcx:voice-gesture', toggle);

  const offFocus = bus.on('focus', ({ landmarkId }) => {
    if (landmarkId !== focused) reset();
    focused = landmarkId;
    panel.hidden = false;
  });
  const offUnfocus = bus.on('unfocus', () => {
    focused = null;
    reset();
  });

  render('idle');

  return () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('tcx:voice-gesture', toggle);
    offFocus();
    offUnfocus();
    reset();
    panel.remove();
  };
}

export function init(ctx: AppContext): void {
  mountVoice(document.body, ctx.bus);
}
