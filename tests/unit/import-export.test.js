import assert from "node:assert/strict";
import {
  escapeCsvValue,
  parseCsv,
  serializeCsv,
} from "../../src/lib/csv.js";
import {
  validateExportDocument,
  previewImportDocument,
  applyImportDocument,
  previewApplicationCsvImport,
  applyApplicationCsvImport,
  applicationCsvTemplate,
  suggestColumnMapping,
  buildExportDocument,
} from "../../src/data/importExport.js";
import { CURRENT_SCHEMA_VERSION, bootstrapStorage } from "../../src/data/storage/migrate.js";
import { createApplication, createCompany } from "../../src/domain/entities.js";
import { buildDemoDataset, loadDemoData, clearDemoData } from "../../src/data/demoData.js";
import { preferencesFromMeta, normalizePreferences } from "../../src/domain/preferences.js";

function test(name, fn) {
  const run = async () => {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (err) {
      console.error(`not ok - ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  };
  return run();
}

function createMemoryAdapter(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    async get(key) {
      return store.has(key) ? structuredClone(store.get(key)) : null;
    },
    async set(key, value) {
      store.set(key, structuredClone(value));
    },
    async remove(key) {
      store.delete(key);
    },
    async clear() {
      store.clear();
    },
  };
}

test("CSV escaping protects formula injection and quotes", () => {
  assert.equal(escapeCsvValue("=1+1"), "'=1+1");
  assert.equal(escapeCsvValue("+cmd"), "'+cmd");
  assert.equal(escapeCsvValue("-1"), "'-1");
  assert.equal(escapeCsvValue("@sum"), "'@sum");
  assert.equal(escapeCsvValue('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvValue("a,b"), '"a,b"');
  const csv = serializeCsv(["a", "b"], [{ a: "=CMD()", b: "ok" }]);
  assert.ok(csv.includes("'=CMD()"));
});

test("parseCsv handles UTF-8 BOM, quotes, and empty lines", () => {
  const text = "\uFEFFtitle,company\r\n\"Eng, Lead\",Acmé\r\n\r\n";
  const parsed = parseCsv(text);
  assert.deepEqual(parsed.headers, ["title", "company"]);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].values.title, "Eng, Lead");
  assert.equal(parsed.rows[0].values.company, "Acmé");
});

test("invalid JSON backup is rejected without writes", async () => {
  const adapter = createMemoryAdapter({
    applications: [createApplication({ title: "Keep", companyNameSnapshot: "A", status: "applied" })],
    companies: [],
    contacts: [],
    events: [],
  });
  const bad = validateExportDocument({ app: "other", schemaVersion: 1 });
  assert.equal(bad.ok, false);
  const apps = await adapter.get("applications");
  assert.equal(apps.length, 1);
});

test("JSON merge and replace preserve / overwrite as documented", async () => {
  const adapter = createMemoryAdapter({});
  await bootstrapStorage(adapter);
  const personal = createApplication({
    id: "keep-1",
    title: "Personal Role",
    companyNameSnapshot: "Mine",
    status: "applied",
    appliedAt: "2026-01-01",
  });
  await adapter.set("applications", [personal]);
  await adapter.set("companies", []);
  await adapter.set("contacts", []);
  await adapter.set("events", []);

  const incoming = {
    app: "career-tracker",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: "2026-06-01T00:00:00.000Z",
    meta: { theme: "light", demoDataLoaded: false },
    applications: [
      createApplication({
        id: "keep-1",
        title: "Updated Personal",
        companyNameSnapshot: "Mine",
        status: "interview",
        appliedAt: "2026-01-01",
        updatedAt: "2099-01-01T00:00:00.000Z",
      }),
      createApplication({
        id: "new-1",
        title: "Imported Role",
        companyNameSnapshot: "Other",
        status: "applied",
        appliedAt: "2026-02-01",
      }),
    ],
    companies: [],
    contacts: [],
    events: [],
  };

  const merged = await applyImportDocument(adapter, incoming, { mode: "merge" });
  assert.equal(merged.ok, true);
  let apps = await adapter.get("applications");
  assert.equal(apps.length, 2);
  assert.equal(apps.find((a) => a.id === "keep-1").title, "Updated Personal");

  const replaceDoc = {
    ...incoming,
    applications: [
      createApplication({
        id: "only",
        title: "Only After Replace",
        companyNameSnapshot: "X",
        status: "wishlist",
      }),
    ],
  };
  const replaced = await applyImportDocument(adapter, replaceDoc, { mode: "replace" });
  assert.equal(replaced.ok, true);
  apps = await adapter.get("applications");
  assert.equal(apps.length, 1);
  assert.equal(apps[0].title, "Only After Replace");
});

test("future schemaVersion is rejected", () => {
  const result = validateExportDocument({
    app: "career-tracker",
    schemaVersion: CURRENT_SCHEMA_VERSION + 10,
    applications: [],
    companies: [],
    contacts: [],
    events: [],
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => /newer/i.test(e)));
});

test("CSV import validates, skips duplicates, does not overwrite", async () => {
  const existing = createApplication({
    id: "dup-id",
    title: "Existing",
    companyNameSnapshot: "Co",
    status: "applied",
    appliedAt: "2026-01-01",
  });
  const csv = [
    "title,company,status,appliedAt,id",
    "Existing,Co,applied,2026-01-01,",
    "New Role,Co,applied,2026-02-01,",
    ",MissingTitle,applied,2026-02-02,",
    "By Id,Co,applied,2026-03-01,dup-id",
  ].join("\n");

  const mapping = suggestColumnMapping(["title", "company", "status", "appliedAt", "id"]);
  const preview = previewApplicationCsvImport({
    csvText: csv,
    mapping,
    existingApplications: [existing],
    companies: [],
  });
  assert.equal(preview.summary.successful, 1);
  assert.equal(preview.summary.skipped, 2);
  assert.equal(preview.summary.invalid, 1);

  const adapter = createMemoryAdapter({
    applications: [existing],
    companies: [],
    contacts: [],
    events: [],
  });
  await applyApplicationCsvImport(adapter, preview.rows);
  const apps = await adapter.get("applications");
  assert.equal(apps.length, 2);
  assert.equal(apps.find((a) => a.id === "dup-id").title, "Existing");
});

test("CSV template includes required headers", () => {
  const template = applicationCsvTemplate();
  assert.ok(template.includes("title"));
  assert.ok(template.includes("company"));
  assert.ok(template.includes("status"));
});

test("demo data is fictional, isolated, and clearable", async () => {
  const dataset = buildDemoDataset();
  assert.ok(dataset.applications.length >= 30 && dataset.applications.length <= 50);
  assert.ok(dataset.companies.length >= 15 && dataset.companies.length <= 20);
  assert.ok(dataset.applications.every((a) => a.isDemo));
  assert.ok(dataset.contacts.every((c) => String(c.email).endsWith(".example.com")));
  assert.ok(!JSON.stringify(dataset).toLowerCase().includes("@gmail.com"));

  const adapter = createMemoryAdapter({});
  await bootstrapStorage(adapter);
  const personal = createApplication({
    title: "My Real-ish Personal",
    companyNameSnapshot: "Personal Co",
    status: "applied",
    appliedAt: "2026-01-01",
    isDemo: false,
  });
  await adapter.set("applications", [personal]);

  await loadDemoData(adapter);
  let apps = await adapter.get("applications");
  assert.ok(apps.some((a) => a.title === "My Real-ish Personal" && !a.isDemo));
  assert.ok(apps.filter((a) => a.isDemo).length >= 30);

  await clearDemoData(adapter);
  apps = await adapter.get("applications");
  assert.equal(apps.length, 1);
  assert.equal(apps[0].title, "My Real-ish Personal");
  assert.equal(apps[0].isDemo, false);
});

test("preferences normalize unknown values to defaults", () => {
  const prefs = normalizePreferences({
    dateFormat: "nope",
    firstDayOfWeek: "friday",
    defaultApplicationStatus: "bogus",
    defaultSort: "x",
    defaultCalendarView: "year",
  });
  assert.equal(prefs.dateFormat, "iso");
  assert.equal(prefs.firstDayOfWeek, "monday");
  assert.equal(prefs.defaultApplicationStatus, "wishlist");
  assert.equal(prefs.defaultCalendarView, "month");
  const fromMeta = preferencesFromMeta({ preferences: { dateFormat: "dmy" } });
  assert.equal(fromMeta.dateFormat, "dmy");
});

test("buildExportDocument includes schema and collections", async () => {
  const adapter = createMemoryAdapter({});
  await bootstrapStorage(adapter);
  await adapter.set("companies", [
    createCompany({ name: "Export Co", isDemo: false }),
  ]);
  const doc = await buildExportDocument(adapter);
  assert.equal(doc.app, "career-tracker");
  assert.equal(doc.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.ok(doc.exportedAt);
  assert.ok(Array.isArray(doc.applications));
  assert.equal(doc.companies.length, 1);
  assert.ok(doc.meta.preferences);
});

console.log("\nImport/export unit tests finished.");
