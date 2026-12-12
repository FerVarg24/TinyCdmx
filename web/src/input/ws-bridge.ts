import type { AppContext, AppEvent, EventBus } from '../contracts';

export interface BridgeOptions {
  WebSocketCtor?: typeof WebSocket;
}

const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 10_000;

function isAppEvent(v: unknown): v is AppEvent {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  switch (e.type) {
    case 'hand-detected':
    case 'hand-lost':
    case 'hold-open':
    case 'unfocus':
    case 'theme-toggle':
    case 'mirror-toggle':
    case 'demo-toggle':
      return true;
    case 'swipe':
      return e.direction === 'left' || e.direction === 'right';
    case 'focus':
      return typeof e.landmarkId === 'string';
    case 'brightness':
      return typeof e.delta === 'number' && Number.isFinite(e.delta);
    default:
      return false;
  }
}

function parse(data: unknown): AppEvent | null {
  if (typeof data !== 'string') return null;
  try {
    const v: unknown = JSON.parse(data);
    return isAppEvent(v) ? v : null;
  } catch {
    return null;
  }
}

/** Connects to a local WebSocket and forwards valid AppEvent messages to the bus. Returns a stop function. */
export function connectBridge(url: string, bus: EventBus, opts: BridgeOptions = {}): () => void {
  const Ctor = opts.WebSocketCtor ?? (typeof WebSocket === 'undefined' ? undefined : WebSocket);
  if (!Ctor) return () => {};
  let stopped = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let socket: WebSocket | undefined;

  const retry = () => {
    if (stopped || timer !== undefined) return;
    const delay = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
    attempt += 1;
    timer = setTimeout(() => {
      timer = undefined;
      open();
    }, delay);
  };

  const open = () => {
    if (stopped) return;
    try {
      socket = new Ctor(url);
    } catch {
      retry();
      return;
    }
    socket.onmessage = (m) => {
      attempt = 0;
      const event = parse(m.data);
      if (event) bus.emit(event);
    };
    socket.onerror = () => {};
    socket.onclose = retry;
  };

  open();
  return () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    socket?.close();
  };
}

export function init(ctx: AppContext, opts: BridgeOptions & { search?: string } = {}): void {
  const search = opts.search ?? (typeof window === 'undefined' ? '' : window.location.search);
  const url = new URLSearchParams(search).get('ws');
  if (!url || !/^wss?:\/\//.test(url)) return;
  connectBridge(url, ctx.bus, opts);
}
