import { el, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

let root = null;
let previouslyFocused = null;
let keyHandler = null;

export function initModal(node = document.getElementById("modal-root")) {
  root = node;
}

function trapFocus(container, event) {
  if (event.key !== "Tab") return;
  const focusable = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
  );
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function closeModal() {
  if (!root) return;
  clear(root);
  root.hidden = true;
  if (keyHandler) {
    document.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
  if (previouslyFocused && typeof previouslyFocused.focus === "function") {
    previouslyFocused.focus();
  }
  previouslyFocused = null;
}

/**
 * @param {{
 *   title: string,
 *   body: string | Node,
 *   confirmLabel?: string,
 *   cancelLabel?: string,
 *   danger?: boolean,
 *   onConfirm?: () => void
 * }} options
 */
export function openModal(options) {
  if (!root) return;
  previouslyFocused = document.activeElement;
  clear(root);
  root.hidden = false;

  const dialog = el("div", {
    className: "modal",
    attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": "modal-title" },
  });

  const header = el("div", { className: "modal__header" }, [
    el("h2", { className: "modal__title", id: "modal-title", text: options.title }),
    el(
      "button",
      {
        className: "btn btn--icon btn--ghost",
        attrs: { type: "button", "aria-label": "Close dialog" },
        events: { click: closeModal },
      },
      [icon("x")],
    ),
  ]);

  const body =
    options.body instanceof Node
      ? el("div", { className: "modal__body" }, [options.body])
      : el("div", { className: "modal__body", text: options.body });

  const footer = el("div", { className: "modal__footer" }, [
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: { click: closeModal },
        text: options.cancelLabel || "Cancel",
      },
    ),
    el(
      "button",
      {
        className: `btn ${options.danger ? "btn--danger" : "btn--primary"}`,
        attrs: { type: "button" },
        events: {
          click: () => {
            options.onConfirm?.();
            closeModal();
          },
        },
        text: options.confirmLabel || "Confirm",
      },
    ),
  ]);

  dialog.append(header, body, footer);

  const backdrop = el("div", {
    className: "modal-backdrop",
    attrs: { "aria-hidden": "true" },
    events: { click: closeModal },
  });

  root.append(backdrop, dialog);

  keyHandler = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
      return;
    }
    trapFocus(dialog, event);
  };
  document.addEventListener("keydown", keyHandler);

  const firstBtn = dialog.querySelector("button");
  firstBtn?.focus();
}
