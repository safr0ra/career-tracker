import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { getThemePreference, setThemePreference } from "../../app/theme.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { CURRENT_SCHEMA_VERSION } from "../../data/storage/migrate.js";

function themeButtons(container) {
  const prefs = [
    { id: "light", label: "Light", iconName: "sun" },
    { id: "dark", label: "Dark", iconName: "moon" },
    { id: "system", label: "System", iconName: "monitor" },
  ];

  const group = el("div", {
    className: "segmented",
    attrs: { role: "radiogroup", "aria-label": "Theme preference" },
  });

  function paint() {
    clear(group);
    const current = getThemePreference();
    prefs.forEach((pref) => {
      const active = current === pref.id;
      group.append(
        el(
          "button",
          {
            className: `segmented__btn${active ? " is-active" : ""}`,
            attrs: {
              type: "button",
              role: "radio",
              "aria-checked": active ? "true" : "false",
            },
            events: {
              click: async () => {
                try {
                  await setThemePreference(pref.id);
                  paint();
                  showToast(`Theme set to ${pref.label}.`, { type: "success" });
                } catch (err) {
                  showToast(err.message, { type: "error" });
                }
              },
            },
          },
          [icon(pref.iconName, { className: "icon icon--sm" }), pref.label],
        ),
      );
    });
  }

  paint();
  container.append(group);
}

export function renderSettings(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const appearance = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Appearance" })]),
    el("div", { className: "panel__body settings-stack" }, [
      el("div", { className: "settings-row" }, [
        el("div", { className: "settings-row__copy" }, [
          el("div", { className: "settings-row__title", text: "Theme" }),
          el("div", {
            className: "settings-row__desc",
            text: "Light, dark, or follow system preference. Stored in LocalStorage.",
          }),
        ]),
        el("div", { className: "settings-theme-control" }),
      ]),
    ]),
  ]);

  themeButtons(appearance.querySelector(".settings-theme-control"));

  const data = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Data management" })]),
    el("div", { className: "panel__body settings-stack" }, [
      row(
        "Export JSON",
        "Download a full backup of your local Career Tracker data.",
        "Export",
        "download",
        () =>
          showToast("JSON export will be available when application data exists (Phase 5).", {
            type: "info",
          }),
      ),
      row(
        "Import JSON",
        "Restore from a validated Career Tracker export file.",
        "Import",
        "upload",
        () =>
          showToast("Import with schema validation ships in Phase 5.", { type: "info" }),
      ),
      row(
        "Export CSV",
        "Spreadsheet-friendly export of applications.",
        "CSV",
        "file-text",
        () => showToast("CSV export is planned for Phase 5.", { type: "info" }),
      ),
      row(
        "Demo data",
        "Optional fictional sample records for exploring the UI. Never uses real contacts.",
        "Load demo",
        "sparkles",
        () =>
          showToast("Fictional demo data loader arrives with Phase 5 settings.", {
            type: "info",
          }),
      ),
      row(
        "Reset all data",
        "Permanently delete LocalStorage records for this site.",
        "Reset",
        "trash-2",
        () =>
          openModal({
            title: "Reset not available yet",
            body: "Destructive reset with double confirmation will be enabled once entities persist (Phase 5). Theme preference remains available now.",
            confirmLabel: "Understood",
            cancelLabel: "Close",
            danger: true,
          }),
        true,
      ),
    ]),
  ]);

  const privacy = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Privacy & storage" })]),
    el("div", { className: "panel__body" }, [
      el("p", {
        className: "u-text-sm u-text-muted",
        text: "Career Tracker stores data only in your browser’s LocalStorage for this origin. Typical capacity is about 5–10 MB. Clearing site data, switching browsers, or using private mode can erase records. Export regularly once data features are live. No accounts or API keys are required.",
      }),
      el("p", {
        className: "u-text-sm u-text-muted u-mt-4",
        text: `Schema version: ${CURRENT_SCHEMA_VERSION}. Storage key prefix: career-tracker:`,
      }),
    ]),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Theme preference persists today. Import, export, demo data, and reset are scaffolded for later phases.",
      }),
    ]),
    el("div", { className: "settings-stack" }, [appearance, data, privacy]),
  );
}

function row(title, desc, label, iconName, onClick, danger = false) {
  return el("div", { className: "settings-row" }, [
    el("div", { className: "settings-row__copy" }, [
      el("div", { className: "settings-row__title", text: title }),
      el("div", { className: "settings-row__desc", text: desc }),
    ]),
    el(
      "button",
      {
        className: `btn ${danger ? "btn--danger" : "btn--secondary"}`,
        attrs: { type: "button" },
        events: { click: onClick },
      },
      [icon(iconName, { className: "icon icon--sm" }), label],
    ),
  ]);
}

export function renderSettingsActions() {}
