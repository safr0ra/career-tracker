import { el } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

/**
 * @param {{
 *   icon?: string,
 *   title: string,
 *   text: string,
 *   actionLabel?: string,
 *   onAction?: () => void,
 *   secondaryLabel?: string,
 *   onSecondary?: () => void
 * }} options
 */
export function emptyState(options) {
  const actions = el("div", { className: "empty-state__actions" });

  if (options.actionLabel && options.onAction) {
    actions.append(
      el(
        "button",
        {
          className: "btn btn--primary",
          attrs: { type: "button" },
          events: { click: options.onAction },
        },
        [icon("plus", { className: "icon icon--sm" }), options.actionLabel],
      ),
    );
  }

  if (options.secondaryLabel && options.onSecondary) {
    actions.append(
      el(
        "button",
        {
          className: "btn btn--secondary",
          attrs: { type: "button" },
          events: { click: options.onSecondary },
          text: options.secondaryLabel,
        },
      ),
    );
  }

  return el("div", { className: "empty-state", attrs: { role: "status" } }, [
    el("div", { className: "empty-state__icon" }, [
      icon(options.icon || "inbox", { className: "icon icon--lg" }),
    ]),
    el("h3", { className: "empty-state__title", text: options.title }),
    el("p", { className: "empty-state__text", text: options.text }),
    actions.childNodes.length ? actions : null,
  ]);
}
