import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { getThemePreference, setThemePreference } from "../../app/theme.js";
import { getPreferences, setPreferences } from "../../app/preferencesStore.js";
import { showToast } from "../../components/toast.js";
import { openModal, closeModal } from "../../components/modal.js";
import { CURRENT_SCHEMA_VERSION } from "../../data/storage/migrate.js";
import { APP_RELEASE_LABEL } from "../../app/version.js";
import { StorageError } from "../../data/storage/adapter.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createContactsRepo } from "../../data/repositories/contactsRepo.js";
import { createEventsRepo } from "../../data/repositories/eventsRepo.js";
import {
  APPLICATION_CSV_HEADERS,
  applicationCsvTemplate,
  suggestColumnMapping,
  previewApplicationCsvImport,
  applyApplicationCsvImport,
  buildExportDocument,
  validateExportDocument,
  previewImportDocument,
  applyImportDocument,
  exportApplicationsCsv,
  exportCompaniesCsv,
  exportContactsCsv,
  exportEventsCsv,
  exportAnalyticsCsv,
  estimateStorageUsage,
  countCollections,
  resetPreferences,
  deleteAllPersonalData,
  MAX_IMPORT_BYTES,
} from "../../data/importExport.js";
import { loadDemoData, clearDemoData, isDemoModeActive } from "../../data/demoData.js";
import { downloadCsv, downloadJson, readFileAsText } from "../../lib/csv.js";
import {
  DATE_FORMATS,
  WEEK_STARTS,
  SORT_PRESETS,
  CALENDAR_VIEWS,
} from "../../domain/preferences.js";
import { APPLICATION_STATUSES } from "../../domain/statuses.js";
import { toDateKey } from "../../lib/dates.js";
import { on } from "../../app/events.js";

function handleError(err) {
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 7000 });
    return;
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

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

function settingsSelect(label, options, value, onChange) {
  const select = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": label, style: "min-width: 12rem; min-height: 2.5rem; width: auto;" },
      events: {
        change: () => onChange(select.value),
      },
    },
    options.map((opt) =>
      el("option", {
        text: opt.label,
        attrs: { value: opt.id, selected: opt.id === value ? "true" : undefined },
      }),
    ),
  );
  return select;
}

function row(title, desc, control) {
  return el("div", { className: "settings-row" }, [
    el("div", { className: "settings-row__copy" }, [
      el("div", { className: "settings-row__title", text: title }),
      el("div", { className: "settings-row__desc", text: desc }),
    ]),
    control instanceof Node
      ? el("div", { className: "settings-row__control" }, [control])
      : control,
  ]);
}

function actionButton(label, iconName, onClick, danger = false) {
  return el(
    "button",
    {
      className: `btn ${danger ? "btn--danger" : "btn--secondary"}`,
      attrs: { type: "button" },
      events: { click: onClick },
    },
    [icon(iconName, { className: "icon icon--sm" }), label],
  );
}

function pickFile({ accept, onFile }) {
  const input = el("input", {
    attrs: { type: "file", accept, hidden: "true" },
  });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showToast(`File is too large (max ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB).`, {
        type: "error",
      });
      return;
    }
    try {
      await onFile(file);
    } catch (err) {
      handleError(err);
    }
  });
  document.body.appendChild(input);
  input.click();
  setTimeout(() => input.remove(), 0);
}

async function openCsvImportWizard(adapter, onDone) {
  const apps = await createApplicationsRepo(adapter).list();
  const companies = await createCompaniesRepo(adapter).list();

  const state = {
    csvText: "",
    headers: [],
    mapping: Object.fromEntries(APPLICATION_CSV_HEADERS.map((h) => [h, ""])),
    preview: null,
  };

  const host = el("div", { className: "settings-import-wizard" });

  function paint() {
    clear(host);
    host.append(
      el("p", {
        className: "u-text-sm u-text-muted",
        text: "Import applications from a UTF-8 CSV. Existing records are never overwritten — duplicates are skipped.",
      }),
      el("div", { className: "u-mt-4", style: "display:flex;flex-wrap:wrap;gap:0.5rem;" }, [
        actionButton("Download template", "download", () => {
          downloadCsv("career-tracker-applications-template.csv", applicationCsvTemplate());
          showToast("CSV template downloaded.", { type: "success" });
        }),
        actionButton("Choose CSV file", "upload", () => {
          pickFile({
            accept: ".csv,text/csv",
            onFile: async (file) => {
              state.csvText = await readFileAsText(file);
              const { parseCsv } = await import("../../lib/csv.js");
              const parsed = parseCsv(state.csvText);
              state.headers = parsed.headers;
              state.mapping = suggestColumnMapping(parsed.headers);
              state.preview = null;
              paint();
              showToast(`Loaded ${file.name} (${parsed.rows.length} data rows).`, {
                type: "success",
              });
            },
          });
        }),
      ]),
    );

    if (!state.headers.length) {
      host.append(
        el("p", {
          className: "u-text-sm u-mt-4",
          text: "Select a CSV file to map columns and preview rows.",
        }),
      );
      return;
    }

    const mapGrid = el("div", { className: "settings-map-grid u-mt-4" });
    ["title", "company", "status", "type", "priority", "country", "workMode", "appliedAt", "sourceUrl", "notes"].forEach(
      (field) => {
        const select = el(
          "select",
          {
            className: "select",
            attrs: { "aria-label": `Map ${field}` },
            events: {
              change: () => {
                state.mapping[field] = select.value;
                state.preview = null;
              },
            },
          },
          [
            el("option", { text: "— not mapped —", attrs: { value: "" } }),
            ...state.headers.map((h) =>
              el("option", {
                text: h,
                attrs: {
                  value: h,
                  selected: state.mapping[field] === h ? "true" : undefined,
                },
              }),
            ),
          ],
        );
        mapGrid.append(
          el("div", { className: "settings-map-row" }, [
            el("label", { className: "u-text-sm", text: field }),
            select,
          ]),
        );
      },
    );

    host.append(
      el("h3", { className: "u-mt-4", text: "Column mapping" }),
      mapGrid,
      el("div", { className: "u-mt-4", style: "display:flex;gap:0.5rem;flex-wrap:wrap;" }, [
        actionButton("Preview import", "search", () => {
          state.preview = previewApplicationCsvImport({
            csvText: state.csvText,
            mapping: state.mapping,
            existingApplications: apps,
            companies,
          });
          paint();
        }),
      ]),
    );

    if (state.preview) {
      const { summary, rows, errors } = state.preview;
      host.append(
        el("div", { className: "demo-banner u-mt-4" }, [
          icon("info"),
          el("p", {
            text: `Preview: ${summary.successful} will import · ${summary.skipped} skipped (duplicates) · ${summary.invalid} invalid`,
          }),
        ]),
      );
      if (errors?.length) {
        host.append(
          el("ul", { className: "u-text-sm u-mt-2" }, [
            ...errors.slice(0, 5).map((e) =>
              el("li", { text: `Row ${e.row || "?"}: ${e.message}` }),
            ),
          ]),
        );
      }
      const tableRows = rows.slice(0, 12).map((r) =>
        el("tr", {}, [
          el("td", { text: String(r.rowNumber) }),
          el("td", { text: r.preview.title || "—" }),
          el("td", { text: r.preview.company || "—" }),
          el("td", { text: r.action }),
          el("td", {
            text: r.errors.length ? r.errors.join("; ") : "—",
          }),
        ]),
      );
      host.append(
        el("div", { className: "table-wrap u-mt-4" }, [
          el("table", { className: "table", attrs: { "aria-label": "CSV import preview" } }, [
            el("thead", {}, [
              el("tr", {}, [
                el("th", { text: "Row" }),
                el("th", { text: "Title" }),
                el("th", { text: "Company" }),
                el("th", { text: "Action" }),
                el("th", { text: "Errors" }),
              ]),
            ]),
            el("tbody", {}, tableRows),
          ]),
        ]),
      );
      if (summary.successful > 0) {
        host.append(
          el("div", { className: "u-mt-4" }, [
            actionButton(
              `Confirm import (${summary.successful})`,
              "upload",
              async () => {
                const result = await applyApplicationCsvImport(adapter, rows);
                closeModal();
                showToast(`Imported ${result.imported} application(s).`, { type: "success" });
                if (onDone) await onDone();
              },
            ),
          ]),
        );
      }
    }
  }

  paint();
  openModal({
    title: "Import applications (CSV)",
    body: host,
    size: "lg",
    hideConfirm: true,
    cancelLabel: "Close",
  });
}

async function openJsonRestoreWizard(adapter, onDone) {
  pickFile({
    accept: ".json,application/json",
    onFile: async (file) => {
      const text = await readFileAsText(file);
      let doc;
      try {
        doc = JSON.parse(text);
      } catch {
        showToast("Invalid JSON — existing data was not changed.", { type: "error" });
        return;
      }

      const validation = validateExportDocument(doc);
      if (!validation.ok) {
        openModal({
          title: "Backup rejected",
          body: el("div", {}, [
            el("p", {
              text: "This file is not a valid Career Tracker backup. Nothing was written.",
            }),
            el(
              "ul",
              { className: "u-mt-4" },
              validation.errors.map((msg) => el("li", { text: msg })),
            ),
          ]),
          hideConfirm: true,
          cancelLabel: "Close",
        });
        return;
      }

      const existing = {
        applications: await createApplicationsRepo(adapter).list(),
        companies: await createCompaniesRepo(adapter).list(),
        contacts: await createContactsRepo(adapter).list(),
        events: await createEventsRepo(adapter).list(),
      };
      const preview = previewImportDocument(doc, existing);
      const summary = preview.summary;

      const body = el("div", {}, [
        el("p", {
          className: "u-text-sm",
          text: `Backup from ${preview.exportedAt || "unknown date"} · schema v${preview.schemaVersion}`,
        }),
        el("ul", { className: "u-mt-4 u-text-sm" }, [
          el("li", {
            text: `Applications: ${summary.applications.incoming} incoming (${summary.applications.duplicates} id collisions)`,
          }),
          el("li", {
            text: `Companies: ${summary.companies.incoming} · Contacts: ${summary.contacts.incoming} · Events: ${summary.events.incoming}`,
          }),
        ]),
        el("p", {
          className: "u-text-sm u-text-muted u-mt-4",
          text: "Merge keeps your data and upserts by id (newer updatedAt wins). Replace clears collections first — an automatic backup download runs before replace.",
        }),
        el("div", {
          className: "u-mt-4",
          style: "display:flex;flex-wrap:wrap;gap:0.5rem;",
        }, [
          actionButton("Merge with existing", "upload", async () => {
            const result = await applyImportDocument(adapter, doc, { mode: "merge" });
            closeModal();
            if (!result.ok) {
              showToast(result.errors.join(" "), { type: "error" });
              return;
            }
            showToast("Backup merged successfully.", { type: "success" });
            if (onDone) await onDone();
          }),
          actionButton(
            "Replace all data",
            "trash-2",
            async () => {
              const backup = await buildExportDocument(adapter);
              downloadJson(
                `career-tracker-auto-backup-before-replace-${toDateKey(new Date())}.json`,
                backup,
              );
              const result = await applyImportDocument(adapter, doc, { mode: "replace" });
              closeModal();
              if (!result.ok) {
                showToast(result.errors.join(" "), { type: "error" });
                return;
              }
              showToast("Data replaced. A pre-replace backup was downloaded.", {
                type: "success",
              });
              if (onDone) await onDone();
            },
            true,
          ),
        ]),
      ]);

      openModal({
        title: "Restore from backup",
        body,
        size: "lg",
        hideConfirm: true,
        cancelLabel: "Cancel",
      });
    },
  });
}

export async function renderSettings(ctx) {
  const { outlet, adapter } = ctx;
  clear(outlet);

  let counts = {
    applications: 0,
    companies: 0,
    contacts: 0,
    events: 0,
    demoApplications: 0,
    personalApplications: 0,
  };
  let usage = { human: "—", bytes: 0, keys: 0 };
  let demoActive = false;
  try {
    counts = await countCollections(adapter);
    usage = await estimateStorageUsage(adapter);
    demoActive = await isDemoModeActive(adapter);
  } catch (err) {
    handleError(err);
  }

  const prefs = getPreferences();

  const demoBanner = demoActive
    ? el("div", { className: "demo-banner demo-banner--active" }, [
        icon("sparkles"),
        el("p", {
          text: "Demonstration mode is on. Charts and lists include clearly fictional sample records tagged isDemo. Your personal records stay separate — clear demo data anytime without deleting them.",
        }),
      ])
    : el("div", { className: "demo-banner" }, [
        icon("info"),
        el("p", {
          text: "All data stays in this browser’s LocalStorage. Career Tracker does not transmit personal application data to external services.",
        }),
      ]);

  const appearance = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Appearance & preferences" })]),
    el("div", { className: "panel__body settings-stack" }, [
      row(
        "Theme",
        "Light, dark, or follow system preference.",
        el("div", { className: "settings-theme-control" }),
      ),
      row(
        "Date format",
        "How dates appear in lists and details.",
        settingsSelect("Date format", DATE_FORMATS, prefs.dateFormat, async (value) => {
          await setPreferences({ dateFormat: value });
          showToast("Date format saved.", { type: "success" });
        }),
      ),
      row(
        "First day of the week",
        "Used by the calendar month and week grids.",
        settingsSelect("First day of the week", WEEK_STARTS, prefs.firstDayOfWeek, async (value) => {
          await setPreferences({ firstDayOfWeek: value });
          showToast("Week start saved. Re-open Calendar to apply.", { type: "success" });
        }),
      ),
      row(
        "Default application status",
        "Pre-selected when creating a new application.",
        settingsSelect(
          "Default application status",
          APPLICATION_STATUSES,
          prefs.defaultApplicationStatus,
          async (value) => {
            await setPreferences({ defaultApplicationStatus: value });
            showToast("Default status saved.", { type: "success" });
          },
        ),
      ),
      row(
        "Default application sorting",
        "Initial sort on the Applications list.",
        settingsSelect("Default sorting", SORT_PRESETS, prefs.defaultSort, async (value) => {
          await setPreferences({ defaultSort: value });
          showToast("Default sorting saved.", { type: "success" });
        }),
      ),
      row(
        "Default calendar view",
        "Month, week, or agenda when opening Calendar.",
        settingsSelect(
          "Default calendar view",
          CALENDAR_VIEWS,
          prefs.defaultCalendarView,
          async (value) => {
            await setPreferences({ defaultCalendarView: value });
            showToast("Default calendar view saved.", { type: "success" });
          },
        ),
      ),
    ]),
  ]);
  themeButtons(appearance.querySelector(".settings-theme-control"));

  const demo = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Demonstration mode" })]),
    el("div", { className: "panel__body settings-stack" }, [
      el("p", {
        className: "u-text-sm u-text-muted",
        text: "Loads ~40 fictional applications, 18 companies, and example.com recruiter contacts. Analytics use demo records only when loaded. Never contains real employers or personal history.",
      }),
      row(
        demoActive ? "Demo data loaded" : "Load demonstration data",
        demoActive
          ? `${counts.demoApplications} demo applications currently present. Personal records: ${counts.personalApplications}.`
          : "Explore the UI with sample pipeline, interviews, and follow-ups.",
        el("div", { style: "display:flex;flex-wrap:wrap;gap:0.5rem;" }, [
          actionButton(
            demoActive ? "Reload demo data" : "Enter demonstration mode",
            "sparkles",
            async () => {
              openModal({
                title: demoActive ? "Reload demonstration data?" : "Enter demonstration mode?",
                body: "Fictional demo records will be (re)created. Your personal (non-demo) records are kept. Continue?",
                confirmLabel: demoActive ? "Reload demo" : "Load demo data",
                onConfirm: async () => {
                  try {
                    if (demoActive) await clearDemoData(adapter);
                    const loaded = await loadDemoData(adapter);
                    showToast(
                      `Demo loaded: ${loaded.applications} apps, ${loaded.companies} companies.`,
                      { type: "success" },
                    );
                    await renderSettings(ctx);
                  } catch (err) {
                    handleError(err);
                    return false;
                  }
                },
              });
            },
          ),
          demoActive
            ? actionButton(
                "Exit demonstration mode",
                "trash-2",
                () => {
                  openModal({
                    title: "Exit demonstration mode?",
                    body: "Removes only isDemo records. Personal applications, companies, contacts, and events are preserved.",
                    confirmLabel: "Clear demo data",
                    danger: true,
                    onConfirm: async () => {
                      try {
                        const removed = await clearDemoData(adapter);
                        showToast(
                          `Cleared ${removed.removedApplications} demo apps and related records.`,
                          { type: "success" },
                        );
                        await renderSettings(ctx);
                      } catch (err) {
                        handleError(err);
                        return false;
                      }
                    },
                  });
                },
                true,
              )
            : null,
        ]),
      ),
    ]),
  ]);

  const csv = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "CSV import & export" })]),
    el("div", { className: "panel__body settings-stack" }, [
      row(
        "Import applications (CSV)",
        "Template, column mapping, preview, duplicate skip, UTF-8.",
        actionButton("Import CSV…", "upload", () =>
          openCsvImportWizard(adapter, () => renderSettings(ctx)),
        ),
      ),
      row(
        "Export applications",
        "All applications as spreadsheet-friendly CSV (formula-safe).",
        actionButton("Export applications", "download", async () => {
          const apps = await createApplicationsRepo(adapter).list();
          const companies = await createCompaniesRepo(adapter).list();
          const map = Object.fromEntries(companies.map((c) => [c.id, c]));
          downloadCsv(
            `career-tracker-applications-${toDateKey(new Date())}.csv`,
            exportApplicationsCsv(apps, map),
          );
          showToast("Applications CSV downloaded.", { type: "success" });
        }),
      ),
      row(
        "Export companies",
        "Company directory CSV.",
        actionButton("Export companies", "download", async () => {
          const companies = await createCompaniesRepo(adapter).list();
          downloadCsv(
            `career-tracker-companies-${toDateKey(new Date())}.csv`,
            exportCompaniesCsv(companies),
          );
          showToast("Companies CSV downloaded.", { type: "success" });
        }),
      ),
      row(
        "Export contacts",
        "Contacts CSV (includes emails you stored locally).",
        actionButton("Export contacts", "download", async () => {
          const contacts = await createContactsRepo(adapter).list();
          const companies = await createCompaniesRepo(adapter).list();
          const map = Object.fromEntries(companies.map((c) => [c.id, c]));
          downloadCsv(
            `career-tracker-contacts-${toDateKey(new Date())}.csv`,
            exportContactsCsv(contacts, map),
          );
          showToast("Contacts CSV downloaded.", { type: "success" });
        }),
      ),
      row(
        "Export calendar events",
        "Interviews, deadlines, follow-ups, and reminders.",
        actionButton("Export events", "download", async () => {
          const events = await createEventsRepo(adapter).list();
          downloadCsv(
            `career-tracker-events-${toDateKey(new Date())}.csv`,
            exportEventsCsv(events),
          );
          showToast("Events CSV downloaded.", { type: "success" });
        }),
      ),
      row(
        "Export analytics summary",
        "KPI snapshot derived from current applications (no contact PII).",
        actionButton("Export analytics", "chart-column", async () => {
          const apps = await createApplicationsRepo(adapter).list();
          const events = await createEventsRepo(adapter).list();
          downloadCsv(
            `career-tracker-analytics-${toDateKey(new Date())}.csv`,
            exportAnalyticsCsv(apps, events),
          );
          showToast("Analytics summary CSV downloaded.", { type: "success" });
        }),
      ),
    ]),
  ]);

  const backup = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "JSON backup & restore" })]),
    el("div", { className: "panel__body settings-stack" }, [
      row(
        "Download full backup",
        "Applications, companies, contacts, events, status history, preferences, schema version, and timestamp.",
        actionButton("Export JSON", "download", async () => {
          try {
            const doc = await buildExportDocument(adapter);
            downloadJson(`career-tracker-backup-${toDateKey(new Date())}.json`, doc);
            showToast("Backup downloaded.", { type: "success" });
          } catch (err) {
            handleError(err);
          }
        }),
      ),
      row(
        "Restore from backup",
        "Validates structure and schema. Choose merge or replace after preview. Corrupt files are rejected without changes.",
        actionButton("Import JSON…", "upload", () =>
          openJsonRestoreWizard(adapter, () => renderSettings(ctx)),
        ),
      ),
    ]),
  ]);

  const privacy = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Data management & privacy" })]),
    el("div", { className: "panel__body settings-stack" }, [
      el("div", { className: "stat-grid stat-grid--metrics" }, [
        el("article", { className: "stat-card" }, [
          el("div", { className: "stat-card__label", text: "Applications" }),
          el("div", { className: "stat-card__value", text: String(counts.applications) }),
          el("div", {
            className: "stat-card__hint",
            text: `${counts.personalApplications} personal · ${counts.demoApplications} demo`,
          }),
        ]),
        el("article", { className: "stat-card" }, [
          el("div", { className: "stat-card__label", text: "Companies" }),
          el("div", { className: "stat-card__value", text: String(counts.companies) }),
        ]),
        el("article", { className: "stat-card" }, [
          el("div", { className: "stat-card__label", text: "Contacts" }),
          el("div", { className: "stat-card__value", text: String(counts.contacts) }),
        ]),
        el("article", { className: "stat-card" }, [
          el("div", { className: "stat-card__label", text: "Calendar events" }),
          el("div", { className: "stat-card__value", text: String(counts.events) }),
        ]),
        el("article", { className: "stat-card" }, [
          el("div", { className: "stat-card__label", text: "Estimated storage" }),
          el("div", { className: "stat-card__value", text: usage.human }),
          el("div", {
            className: "stat-card__hint",
            text: `${usage.keys} LocalStorage keys`,
          }),
        ]),
      ]),
      el("p", {
        className: "u-text-sm u-text-muted u-mt-4",
        text: "LocalStorage is browser-specific and not encrypted by this application. There is no automatic cross-device synchronization. Clearing site data, switching browsers, or using private mode can erase records. Export backups regularly.",
      }),
      el("p", {
        className: "u-text-sm u-text-muted u-mt-2",
        text: `App ${APP_RELEASE_LABEL} · schema v${CURRENT_SCHEMA_VERSION} · LocalStorage prefix career-tracker:`,
      }),
      el("p", {
        className: "u-text-sm u-text-muted u-mt-2",
        text: `Deploying new app versions does not wipe browser LocalStorage for this origin. Export backups before clearing site data.`,
      }),
      row(
        "Reset preferences",
        "Restores date format, week start, defaults for status/sort/calendar. Theme is unchanged.",
        actionButton("Reset preferences", "monitor", () => {
          openModal({
            title: "Reset preferences?",
            body: "Theme stays as-is. Other preference fields return to defaults.",
            confirmLabel: "Reset preferences",
            onConfirm: async () => {
              await resetPreferences(adapter);
              showToast("Preferences reset.", { type: "success" });
              await renderSettings(ctx);
            },
          });
        }),
      ),
      row(
        "Delete all data",
        "Permanently removes applications, companies, contacts, and events from this browser.",
        actionButton(
          "Delete all data…",
          "trash-2",
          () => {
            openModal({
              title: "Delete all local data?",
              body: el("div", {}, [
                el("p", {
                  text: "This cannot be undone. Download a JSON backup first if you might need the data later.",
                }),
                el("p", {
                  className: "u-mt-4 u-text-sm u-text-muted",
                  text: "Type DELETE below to confirm.",
                }),
                el("input", {
                  className: "input u-mt-2",
                  id: "confirm-delete-input",
                  attrs: {
                    type: "text",
                    autocomplete: "off",
                    "aria-label": "Type DELETE to confirm",
                  },
                }),
              ]),
              confirmLabel: "Delete everything",
              danger: true,
              onConfirm: async () => {
                const input = document.getElementById("confirm-delete-input");
                if (input?.value.trim() !== "DELETE") {
                  showToast('Type DELETE exactly to confirm.', { type: "error" });
                  return false;
                }
                try {
                  const backup = await buildExportDocument(adapter);
                  downloadJson(
                    `career-tracker-auto-backup-before-delete-${toDateKey(new Date())}.json`,
                    backup,
                  );
                  await deleteAllPersonalData(adapter);
                  showToast("All local data deleted. A backup was downloaded.", {
                    type: "success",
                  });
                  await renderSettings(ctx);
                } catch (err) {
                  handleError(err);
                  return false;
                }
              },
            });
          },
          true,
        ),
      ),
    ]),
  ]);

  outlet.append(
    demoBanner,
    el("div", { className: "settings-stack" }, [appearance, demo, csv, backup, privacy]),
  );

  on("app:data-changed", async () => {
    if (!outlet.isConnected) return;
    // Lightweight refresh of counts only when still on settings — full re-render is heavy; skip.
  });
}

export function renderSettingsActions() {}
