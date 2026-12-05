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

  const closeBtn = el(
    "button",
    {
      className: "btn btn--icon btn--ghost toast__close",
      attrs: { type: "button", "aria-label": "Dismiss notification" },
      events: {
        click: () => toast.remove(),
      },
    },
    [icon("x", { className: "icon icon--sm" })],
  );
  toast.append(closeBtn);
  region.append(toast);

  const timer = window.setTimeout(() => toast.remove(), duration);
  toast.addEventListener("mouseenter", () => clearTimeout(timer));
  toast.addEventListener("focusin", () => clearTimeout(timer));
}

export function clearToasts() {
  if (region) clear(region);
}
