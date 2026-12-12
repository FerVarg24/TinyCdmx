import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../core/events';
import type { AppContext, AppEvent } from '../contracts';
import { connectBridge, init } from './ws-bridge';

class FakeSocket {
  static instances: FakeSocket[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }
  close() {
    this.closed = true;
  }
  send(data: unknown) {
    this.onmessage?.({ data });
  }
}
const Ctor = FakeSocket as unknown as typeof WebSocket;

function collect() {
  const bus = createBus();
  const events: AppEvent[] = [];
  for (const t of ['swipe', 'hold-open', 'brightness', 'hand-detected'] as const) bus.on(t, (e) => events.push(e));
  return { bus, events };
}

afterEach(() => {
  FakeSocket.instances = [];
  vi.useRealTimers();
});

describe('ws-bridge', () => {
  it('forwards_valid_events_to_bus', () => {
    const { bus, events } = collect();
    connectBridge('ws://localhost:9', bus, { WebSocketCtor: Ctor });
    const s = FakeSocket.instances[0];
    s.send(JSON.stringify({ type: 'swipe', direction: 'left' }));
    s.send(JSON.stringify({ type: 'brightness', delta: 0.2 }));
    s.send(JSON.stringify({ type: 'hold-open' }));
    expect(events).toEqual([
      { type: 'swipe', direction: 'left' },
      { type: 'brightness', delta: 0.2 },
      { type: 'hold-open' },
    ]);
  });

  it('drops_malformed_messages', () => {
    const { bus, events } = collect();
    connectBridge('ws://localhost:9', bus, { WebSocketCtor: Ctor });
    const s = FakeSocket.instances[0];
    for (const bad of [
      'not json',
      '{"type":"nope"}',
      '{"type":"swipe","direction":"up"}',
      '{"type":"brightness","delta":"x"}',
      '[]',
      'null',
      '42',
      new ArrayBuffer(2),
    ]) {
      expect(() => s.send(bad)).not.toThrow();
    }
    expect(events).toEqual([]);
  });

  it('does_not_connect_without_ws_param', () => {
    const { bus } = collect();
    init({ bus } as unknown as AppContext, { search: '?x=1', WebSocketCtor: Ctor });
    expect(FakeSocket.instances).toHaveLength(0);
    init({ bus } as unknown as AppContext, { search: '?ws=ws://localhost:8765', WebSocketCtor: Ctor });
    expect(FakeSocket.instances).toHaveLength(1);
    expect(FakeSocket.instances[0].url).toBe('ws://localhost:8765');
    init({ bus } as unknown as AppContext, { search: '?ws=http://evil', WebSocketCtor: Ctor });
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('reconnects_with_backoff_and_stops_on_close', () => {
    vi.useFakeTimers();
    const { bus } = collect();
    const stop = connectBridge('ws://localhost:9', bus, { WebSocketCtor: Ctor });
    FakeSocket.instances[0].onclose?.();
    expect(FakeSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(500);
    expect(FakeSocket.instances).toHaveLength(2);
    FakeSocket.instances[1].onclose?.();
    vi.advanceTimersByTime(500);
    expect(FakeSocket.instances).toHaveLength(2);
    vi.advanceTimersByTime(600);
    expect(FakeSocket.instances).toHaveLength(3);
    stop();
    FakeSocket.instances[2].onclose?.();
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.instances).toHaveLength(3);
  });
});
