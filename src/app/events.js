const listeners = new Map();

export function on(event, handler) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  return () => off(event, handler);
}

export function off(event, handler) {
  listeners.get(event)?.delete(handler);
}

export function emit(event, detail) {
  const set = listeners.get(event);
  if (!set) return;
  for (const handler of set) {
    try {
      handler(detail);
    } catch (err) {
      console.error(`[events] handler error for ${event}`, err);
    }
  }
}
