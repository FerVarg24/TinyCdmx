// Proxy local a la API de Claude para las preguntas por voz.
// La clave vive solo en el servidor (ANTHROPIC_API_KEY, sin prefijo VITE_): nunca llega al bundle.
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { createKnowledge } from './knowledge.mjs';

export const MAX_QUESTION = 200;
const API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-haiku-5-5';
const MAX_BODY = 4096;

const MAX_PAUSES = 3;
const SEARCH_TOOL = {
  type: 'web_search_20260209',
  name: 'web_search',
  max_uses: 2,
  user_location: { type: 'approximate', city: 'Ciudad de México', region: 'Ciudad de México', country: 'MX', timezone: 'America/Mexico_City' },
};

export function buildSystemPrompt(lm, { search = false } = {}) {
  const facts = (lm.facts ?? []).map((f) => `- ${f}`).join('\n');
  return [
    'Eres la voz de un museo interactivo sobre la Ciudad de México. Hablas en español de México.',
    'Responde en 2–3 frases cortas, fáciles de leer a 3 metros de distancia, con tono de museo: cálido y claro.',
    'No inventes fechas, nombres ni cifras: si no lo sabes, dilo con honestidad.',
    'Solo hablas de la Ciudad de México y su historia; si la pregunta es de otro tema, recházala con amabilidad y ofrece volver al hito.',
    search ? 'Responde con tu conocimiento general; busca solo datos recientes o actuales (eventos, horarios, precios) o listas que no sepas con certeza.' : '',
    'Ficha del hito que el visitante está viendo:',
    `Nombre: ${lm.name}`,
    `Años: ${lm.years}`,
    lm.era ? `Época: ${lm.era}` : '',
    `Descripción: ${lm.blurb}`,
    lm.summary ? `Resumen: ${lm.summary}` : '',
    facts ? `Datos:\n${facts}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// Texto estable primero (cacheable); la pregunta del visitante va en messages, al final.
export function buildSystem(lm, { search = false, knowledge = '' } = {}) {
  const card = buildSystemPrompt(lm, { search });
  if (!knowledge) return card;
  const rules = [
    'Responde primero con la base de conocimiento de abajo, luego con tu conocimiento general de la Ciudad de México.',
    search ? 'Usa la búsqueda web solo para lo que no esté ahí.' : '',
    'Nunca digas "no está en mi ficha" ni menciones la ficha o la base de conocimiento; si de verdad no sabes, ofrece un dato relacionado que sí sepas.',
  ].filter(Boolean);
  return [{ type: 'text', text: `${card}\n${rules.join('\n')}\nBase de conocimiento:\n${knowledge}`, cache_control: { type: 'ephemeral' } }];
}

const fail = (status, error) => ({ status, body: { error } });

export function createAskHandler({ env, fetch: doFetch = globalThis.fetch, landmarks = [], timeoutMs = 25000, knowledgeDir }) {
  const knowledgeBase = createKnowledge(knowledgeDir);
  return async function handle(input) {
    const question = typeof input?.question === 'string' ? input.question.trim() : '';
    if (!question || question.length > MAX_QUESTION) return fail(400, `La pregunta debe tener entre 1 y ${MAX_QUESTION} caracteres.`);
    const lm = landmarks.find((l) => l.id === input?.landmarkId);
    if (!lm) return fail(400, 'Hito desconocido.');
    const key = env.ANTHROPIC_API_KEY;
    if (!key) return fail(500, 'El servicio de preguntas no está configurado.');

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const model = env.ANTHROPIC_MODEL || DEFAULT_MODEL;
    const search = model.startsWith('claude-sonnet');
    const base = {
      model,
      max_tokens: search || model.startsWith('claude-haiku') ? 1024 : 300,
      thinking: { type: search ? 'between_tools' : 'disabled' },
      output_config: { effort: 'low' },
      system: buildSystem(lm, { search, knowledge: knowledgeBase.forLandmark(lm.id) }),
      ...(search ? { tools: [SEARCH_TOOL] } : {}),
    };
    const messages = [{ role: 'user', content: question }];
    try {
      let res;
      let data;
      for (let pauses = 0; ; pauses++) {
        res = await doFetch(API_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ ...base, messages }),
          signal: ctrl.signal,
        });
        if (!res.ok) break;
        data = await res.json();
        if (data.stop_reason !== 'pause_turn' || pauses >= MAX_PAUSES) break;
        messages.push({ role: 'assistant', content: data.content });
      }
      if (!res.ok) {
        console.warn(`[ask] la API respondió ${res.status}`);
        return fail(502, 'El servicio de IA no respondió bien. Intenta de nuevo.');
      }
      const answer = (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
      if (!answer) {
        const types = (data.content ?? []).map((b) => b.type).join(',') || 'ninguno';
        console.warn(`[ask] sin texto: status=${res.status} stop_reason=${data.stop_reason ?? '?'} bloques=${types}`);
        if (data.stop_reason === 'refusal') return fail(502, 'No puedo responder eso. Prueba con otra pregunta sobre el hito.');
        if (data.stop_reason === 'max_tokens') return fail(502, 'La respuesta se cortó antes de tiempo. Intenta de nuevo.');
        return fail(502, 'No recibí una respuesta. Intenta de nuevo.');
      }
      return { status: 200, body: { answer } };
    } catch (err) {
      if (err?.name === 'AbortError') return fail(504, 'La respuesta tardó demasiado. Intenta de nuevo.');
      return fail(502, 'No pude conectar con el servicio de IA.');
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

const KNOWLEDGE_DIR = fileURLToPath(new URL('../src/data/knowledge/', import.meta.url));

export function askProxy({ landmarks }) {
  let handler = createAskHandler({ env: {}, landmarks, knowledgeDir: KNOWLEDGE_DIR });
  const attach = (server) => {
    server.middlewares.use('/api/ask', async (req, res) => {
      const send = ({ status, body }) => {
        res.statusCode = status;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(body));
      };
      if (req.method !== 'POST') return send(fail(405, 'Usa POST.'));
      send(await handler(await readJson(req)));
    });
  };
  return {
    name: 'tcx-ask-proxy',
    configResolved(config) {
      // prefijo '' = también variables sin VITE_; solo se leen aquí, en el servidor
      handler = createAskHandler({ env: loadEnv(config.mode, config.envDir || config.root, ''), landmarks, knowledgeDir: KNOWLEDGE_DIR });
    },
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
