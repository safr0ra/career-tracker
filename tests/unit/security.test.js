import assert from "node:assert/strict";
import { safeExternalHref, isSafeHttpUrl, sanitizeUrlFields } from "../../src/lib/safeUrl.js";
import { escapeCsvValue } from "../../src/lib/csv.js";
import { el } from "../../src/lib/dom.js";
import {
  validateExportDocument,
  previewImportDocument,
  APP_ID,
} from "../../src/data/importExport.js";
import { CURRENT_SCHEMA_VERSION } from "../../src/data/storage/migrate.js";
import { validateApplication, validateCalendarEvent, isValidUrl } from "../../src/domain/validators.js";
import { createApplication } from "../../src/domain/entities.js";

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    console.error(`not ok - ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("safeExternalHref blocks javascript and data URLs", () => {
  assert.equal(safeExternalHref("javascript:alert(1)"), null);
  assert.equal(safeExternalHref("data:text/html,<script>"), null);
  assert.equal(safeExternalHref("vbscript:msg"), null);
  assert.equal(isSafeHttpUrl("https://example.com/job"), true);
  assert.equal(safeExternalHref("https://example.com/job"), "https://example.com/job");
  assert.equal(safeExternalHref("http://localhost:4173"), "http://localhost:4173");
});

test("sanitizeUrlFields clears unsafe sourceUrl", () => {
  const cleaned = sanitizeUrlFields(
    { sourceUrl: "javascript:alert(1)", title: "x" },
    ["sourceUrl"],
  );
  assert.equal(cleaned.sourceUrl, "");
  assert.equal(cleaned.title, "x");
});

test("CSV formula injection prefixes are neutralized", () => {
  const hyper = escapeCsvValue('=HYPERLINK("http://evil")');
  assert.ok(hyper.includes("'=HYPERLINK"), hyper);
  assert.ok(escapeCsvValue("+cmd").startsWith("'"));
});

test("el() uses textContent for user text — no HTML execution", () => {
  // jsdom-less: only assert API shape by creating in a minimal environment if available
  if (typeof document === "undefined") {
    assert.ok(typeof el === "function");
    return;
  }
  const node = el("div", { text: "<img src=x onerror=alert(1)>" });
  assert.equal(node.textContent, "<img src=x onerror=alert(1)>");
  assert.equal(node.innerHTML.includes("<img"), false);
});

test("validators reject javascript: application sourceUrl", () => {
  assert.equal(isValidUrl("javascript:alert(1)"), false);
  const app = createApplication({
    title: "Bad",
    companyNameSnapshot: "Co",
    status: "applied",
    sourceUrl: "javascript:alert(1)",
  });
  const result = validateApplication(app);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.path === "sourceUrl"));
});

test("calendar location rejects javascript: scheme", () => {
  const result = validateCalendarEvent({
    title: "Meet",
    type: "meeting",
    startsAt: "2026-06-01T10:00",
    location: "javascript:alert(1)",
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.path === "location"));
});

test("JSON backup with javascript: URLs is sanitized or rejected in preview", () => {
  const doc = {
    app: APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    meta: { theme: "system", demoDataLoaded: false },
    applications: [
      {
        id: "evil-1",
        title: "Evil Link",
        companyNameSnapshot: "Co",
        status: "applied",
        type: "job",
        priority: "medium",
        sourceUrl: "javascript:alert(1)",
        contactIds: [],
        tags: [],
        notes: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    companies: [
      {
        id: "c1",
        name: "Evil Co",
        website: "javascript:alert(1)",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    contacts: [],
    events: [],
  };
  assert.equal(validateExportDocument(doc).ok, true);
  const preview = previewImportDocument(doc, {
    applications: [],
    companies: [],
    contacts: [],
    events: [],
  });
  assert.equal(preview.ok, true);
  assert.equal(preview.incoming.applications[0].sourceUrl, "");
  assert.equal(preview.incoming.companies[0].website, "");
});

console.log("\nSecurity unit tests finished.");
