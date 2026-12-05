/**
 * Pointer-based drag helper for mouse + touch (HTML5 DnD is unreliable on touch).
 * Callers supply hit-testing for drop targets.
 */

/**
 * @param {HTMLElement} handle
 * @param {{
 *   onStart?: (event: PointerEvent) => boolean | void,
 *   onMove?: (event: PointerEvent, dx: number, dy: number) => void,
 *   onEnd?: (event: PointerEvent, meta: { moved: boolean, clientX: number, clientY: number }) => void,
 *   threshold?: number
 * }} options
 */
export function enablePointerDrag(handle, options = {}) {
  const threshold = options.threshold ?? 6;
  let active = null;

  function cleanup() {
    if (!active) return;
    try {
      handle.releasePointerCapture?.(active.pointerId);
    } catch {
      /* ignore */
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
    active = null;
  }

  function onMove(event) {
    if (!active || event.pointerId !== active.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!active.moved && Math.hypot(dx, dy) >= threshold) {
      active.moved = true;
    }
    if (active.moved) {
      options.onMove?.(event, dx, dy);
    }
  }

  function onUp(event) {
    if (!active || event.pointerId !== active.pointerId) return;
    const meta = {
      moved: active.moved,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    cleanup();
    options.onEnd?.(event, meta);
  }

  function onDown(event) {
    if (event.button != null && event.button !== 0) return;
    if (options.onStart && options.onStart(event) === false) return;
    active = {
      pointerId: event.pointerId ?? "mouse",
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch {
      /* some environments omit pointerId */
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    // Fallback for tooling that synthesizes mouse events without pointer events
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  function onMouseMove(event) {
    if (!active) return;
    onMove(/** @type {PointerEvent} */ ({
      pointerId: active.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    }));
  }

  function onMouseUp(event) {
    if (!active) return;
    onUp(/** @type {PointerEvent} */ ({
      pointerId: active.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    }));
  }

  handle.addEventListener("pointerdown", onDown);
  handle.addEventListener("mousedown", (event) => {
    // If pointerdown already ran for this gesture, skip.
    if (active) return;
    onDown(event);
  });

  return () => {
    cleanup();
    handle.removeEventListener("pointerdown", onDown);
  };
}

/** Element under point that matches selector (ignoring an optional ghost). */
export function elementFromPointMatching(clientX, clientY, selector, ignore) {
  const stack = document.elementsFromPoint?.(clientX, clientY) || [
    document.elementFromPoint(clientX, clientY),
  ];
  for (const node of stack) {
    if (!node || node === ignore || ignore?.contains?.(node)) continue;
    const match = node.closest?.(selector);
    if (match) return match;
  }
  return null;
}
