import { el, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

let region = null;

export function initToast(root = document.getElementById("toast-region")) {
  region = root;
}

/**
 * @param {string} message
 * @param {{ type?: 'info'|'success'|'error', duration?: number }} [options]
 */
export function showToast(message, options = {}) {
  if (!region) return;
  const { type = "info", duration = 3200 } = options;

  const iconName = type === "success" ? "circle-check" : type === "error" ? "circle-alert" : "info";
  const toast = el("div", {
    className: `toast toast--${type}`,
    attrs: { role: "status" },
  });

  toast.append(
    icon(iconName, { className: "icon" }),
    el("div", { className: "toast__message", text: message }),
  );

  const dismiss = () => {
    window.clearTimeout(timerId);
    timerId = 0;
    toast.remove();
  };

  const closeBtn = el(
    "button",
    {
      className: "btn btn--icon btn--ghost toast__close",
      attrs: { type: "button", "aria-label": "Dismiss notification" },
      events: {
        click: dismiss,
      },
    },
    [icon("x", { className: "icon icon--sm" })],
  );
  toast.append(closeBtn);
  region.append(toast);

  // Pause/resume on hover or focus — never cancel permanently (Playwright retries
  // that hover the toast would otherwise leave notifications stuck forever).
  let remaining = duration;
  let startedAt = Date.now();
  let timerId = window.setTimeout(dismiss, remaining);

  const pause = () => {
    if (!timerId) return;
    window.clearTimeout(timerId);
    timerId = 0;
    remaining = Math.max(0, remaining - (Date.now() - startedAt));
  };

  const resume = () => {
    if (timerId || remaining <= 0 || !toast.isConnected) return;
    startedAt = Date.now();
    timerId = window.setTimeout(dismiss, remaining);
  };

  toast.addEventListener("mouseenter", pause);
  toast.addEventListener("mouseleave", resume);
  toast.addEventListener("focusin", pause);
  toast.addEventListener("focusout", (event) => {
    if (!toast.contains(/** @type {Node|null} */ (event.relatedTarget))) resume();
  });
}

export function clearToasts() {
  if (region) clear(region);
}
