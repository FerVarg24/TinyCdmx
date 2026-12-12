import type { AppEvent, AppEventType, EventBus, Handler } from '../contracts';

export function createBus(): EventBus {
  const handlers = new Map<AppEventType, Set<(e: AppEvent) => void>>();
  return {
    on<T extends AppEventType>(type: T, handler: Handler<T>) {
      const set = handlers.get(type) ?? new Set();
      const fn = handler as (e: AppEvent) => void;
      set.add(fn);
      handlers.set(type, set);
      return () => {
        set.delete(fn);
      };
    },
    emit(event) {
      for (const fn of [...(handlers.get(event.type) ?? [])]) fn(event);
    },
  };
}
