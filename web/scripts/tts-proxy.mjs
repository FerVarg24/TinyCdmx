// Proxy local a ElevenLabs para leer en voz alta las respuestas de la IA.
// La clave vive solo en el servidor (ELEVENLABS_API_KEY, sin prefijo VITE_): nunca llega al bundle.
import { loadEnv } from 'vite';

export const MAX_TEXT = 600;
const API_URL = 'https://api.elevenlabs.io/v1/text-to-speech';
const DEFAULT_MODEL = 'eleven_flash_v2_5';
const OUTPUT_FORMAT = 'mp3_22050_32';
const MAX_BODY = 4096;
const CACHE_SIZE = 50;

const fail = (status, error) => ({ status, body: { error } });

export function createTtsHandler({ env, fetch: doFetch = globalThis.fetch, timeoutMs = 8000, cacheSize = CACHE_SIZE }) {
  const cache = new Map(); // LRU: el orden de inserción del Map es el de uso
  return async function handle(input) {
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!text || text.length > MAX_TEXT) return fail(400, `El texto debe tener entre 1 y ${MAX_TEXT} caracteres.`);
    const key = env.ELEVENLABS_API_KEY;
    const voice = env.ELEVENLABS_VOICE_ID;
    if (!key || !voice) return fail(500, 'La voz no está configurada.');

    const hit = cache.get(text);
    if (hit) {
      cache.delete(text);
      cache.set(text, hit);
      return { status: 200, contentType: 'audio/mpeg', body: hit };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await doFetch(`${API_URL}/${encodeURIComponent(voice)}?output_format=${OUTPUT_FORMAT}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'audio/mpeg', 'xi-api-key': key },
        body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL || DEFAULT_MODEL }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        console.warn(`[tts] la API respondió ${res.status}`);
        return fail(502, 'El servicio de voz no respondió bien.');
      }
      const audio = Buffer.from(await res.arrayBuffer());
      if (!audio.length) return fail(502, 'El servicio de voz no devolvió audio.');
      cache.set(text, audio);
      if (cache.size > cacheSize) cache.delete(cache.keys().next().value);
      return { status: 200, contentType: 'audio/mpeg', body: audio };
    } catch (err) {
      if (err?.name === 'AbortError') return fail(504, 'La voz tardó demasiado.');
      return fail(502, 'No pude conectar con el servicio de voz.');
    } finally {
      clearTimeout(timer);
    }
  };
}

function readJson(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        resolve(null);
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export function ttsProxy() {
  let handler = createTtsHandler({ env: {} });
  const attach = (server) => {
    server.middlewares.use('/api/tts', async (req, res) => {
      const send = ({ status, body, contentType }) => {
        res.statusCode = status;
        res.setHeader('content-type', contentType ?? 'application/json; charset=utf-8');
        res.end(contentType ? body : JSON.stringify(body));
      };
      if (req.method !== 'POST') return send(fail(405, 'Usa POST.'));
      send(await handler(await readJson(req)));
    });
  };
  return {
    name: 'tcx-tts-proxy',
    configResolved(config) {
      handler = createTtsHandler({ env: loadEnv(config.mode, config.envDir || config.root, '') });
    },
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
