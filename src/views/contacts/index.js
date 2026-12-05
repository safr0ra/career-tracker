import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { openModal } from "../../components/modal.js";

export function renderContacts(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const panel = el("div", { className: "panel" }, [
    el("div", { className: "panel__body" }, [
      emptyState({
        icon: "users",
        title: "No contacts saved",
        text: "Store recruiters and hiring managers locally with notes and links to companies. Contact CRUD is Phase 4.",
        actionLabel: "Preview contact form",
        onAction: () =>
          openModal({
            title: "Add contact",
            body: "Planned fields: name, role, email, phone, LinkedIn, company link, and notes. Never commit real contacts to git.",
            confirmLabel: "Got it",
            cancelLabel: "Close",
          }),
      }),
    ]),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Privacy first: contacts live in LocalStorage on your device only.",
      }),
    ]),
    panel,
  );
}

export function renderContactsActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openModal({
              title: "Add contact",
              body: "Contact management ships in Phase 4.",
              confirmLabel: "Got it",
              cancelLabel: "Close",
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add contact"],
    ),
  );
}
