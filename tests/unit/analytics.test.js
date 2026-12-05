import assert from "node:assert/strict";
import { createApplication } from "../../src/domain/entities.js";
import {
  CURRENT_SCHEMA_VERSION,
  bootstrapStorage,
  migrateAnalyticsFields,
} from "../../src/data/storage/migrate.js";
import {
  applyStatusTransition,
  migrateApplicationAnalyticsFields,
  hasBeenSubmitted,
  hasReceivedResponse,
  hasReachedInterview,
} from "../../src/domain/milestones.js";
import {
  computeAnalyticsMetrics,
  filterApplicationsForAnalytics,
  formatMetricValue,
  buildConversionFunnel,
  buildResponseRateByCountry,
  summarizeForDashboard,
} from "../../src/domain/analytics.js";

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
  };
}

test("wishlist excluded from submitted; rates avoid division by zero", () => {
  const apps = [
    createApplication({ title: "Wish", companyNameSnapshot: "A", status: "wishlist" }),
    createApplication({ title: "Wish2", companyNameSnapshot: "B", status: "wishlist" }),
  ];
  const metrics = computeAnalyticsMetrics(apps);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.submitted, 0);
  assert.equal(metrics.responseRate, null);
  assert.equal(metrics.interviewRate, null);
  assert.equal(formatMetricValue("responseRate", metrics), "—");
  assert.equal(formatMetricValue("averageResponseDays", metrics), "—");
});

test("submitted and conversion rates use milestones independently of current status", () => {
  const applied = createApplication({
    title: "Applied",
    companyNameSnapshot: "Co",
    status: "applied",
    appliedAt: "2026-01-10",
    country: "Estonia",
  });
  // Simulate later interview then withdrawn — milestones keep interview history
  const afterInterview = createApplication(
    { status: "interview" },
    { existing: applied },
  );
  const withdrawn = createApplication(
    {
      status: "withdrawn",
      milestones: {
        ...afterInterview.milestones,
        interviewAt: "2026-02-01",
        responseAt: "2026-01-20",
        submittedAt: "2026-01-10",
      },
    },
    { existing: afterInterview },
  );

  assert.equal(withdrawn.status, "withdrawn");
  assert.ok(hasBeenSubmitted(withdrawn));
  assert.ok(hasReceivedResponse(withdrawn));
  assert.ok(hasReachedInterview(withdrawn));

  const metrics = computeAnalyticsMetrics([withdrawn]);
  assert.equal(metrics.submitted, 1);
  assert.equal(metrics.interviews, 1);
  assert.equal(metrics.responses, 1);
  assert.equal(metrics.responseRate, 1);
  assert.equal(metrics.interviewRate, 1);
});

test("average response time only uses valid submitted+response pairs", () => {
  const withBoth = createApplication({
    title: "A",
    companyNameSnapshot: "Co",
    status: "in_review",
    appliedAt: "2026-01-01",
    milestones: { submittedAt: "2026-01-01", responseAt: "2026-01-11" },
  });
  const missingResponse = createApplication({
    title: "B",
    companyNameSnapshot: "Co",
    status: "applied",
    appliedAt: "2026-01-01",
  });
  const metrics = computeAnalyticsMetrics([withBoth, missingResponse]);
  assert.equal(metrics.responseTimeSampleSize, 1);
  assert.equal(metrics.averageResponseDays, 10);
  assert.equal(formatMetricValue("averageResponseDays", metrics), "10 days");
});

test("date and attribute filters combine; empty filter set is graceful", () => {
  const apps = [
    createApplication({
      title: "Remote EE",
      companyNameSnapshot: "Tallinn Tech",
      status: "applied",
      appliedAt: "2026-03-01",
      country: "Estonia",
      workMode: "remote",
      type: "internship",
    }),
    createApplication({
      title: "Onsite DE",
      companyNameSnapshot: "Berlin GmbH",
      status: "applied",
      appliedAt: "2025-01-01",
      country: "Germany",
      workMode: "onsite",
      type: "job",
    }),
  ];
  const now = new Date("2026-03-15T12:00:00.000Z");
  const last30 = filterApplicationsForAnalytics(apps, { range: "30" }, now);
  assert.equal(last30.length, 1);
  assert.equal(last30[0].title, "Remote EE");

  const byCountry = filterApplicationsForAnalytics(apps, { country: "germany" }, now);
  assert.equal(byCountry.length, 1);

  const multi = filterApplicationsForAnalytics(
    apps,
    { country: "estonia", workMode: "remote", type: "internship", company: "tallinn" },
    now,
  );
  assert.equal(multi.length, 1);

  const none = filterApplicationsForAnalytics(apps, { country: "Mars" }, now);
  assert.equal(none.length, 0);
  const emptyMetrics = computeAnalyticsMetrics(none);
  assert.equal(emptyMetrics.total, 0);
  assert.equal(formatMetricValue("offerRate", emptyMetrics), "—");
});

test("conversion funnel counts each application once per stage", () => {
  const apps = [
    createApplication({ title: "W", companyNameSnapshot: "A", status: "wishlist" }),
    createApplication({
      title: "I",
      companyNameSnapshot: "B",
      status: "interview",
      appliedAt: "2026-01-01",
    }),
    createApplication({
      title: "O",
      companyNameSnapshot: "C",
      status: "offer",
      appliedAt: "2026-01-02",
    }),
  ];
  const funnel = buildConversionFunnel(apps);
  assert.deepEqual(funnel.values, [3, 2, 2, 2, 1]);
});

test("response rates by country omit zero-submitted countries", () => {
  const apps = [
    createApplication({
      title: "Wish",
      companyNameSnapshot: "A",
      status: "wishlist",
      country: "Nowhere",
    }),
    createApplication({
      title: "Applied",
      companyNameSnapshot: "B",
      status: "rejected",
      appliedAt: "2026-01-01",
      country: "Estonia",
    }),
  ];
  const chart = buildResponseRateByCountry(apps);
  assert.equal(chart.labels.includes("Nowhere"), false);
  assert.equal(chart.labels[0], "Estonia");
  assert.equal(chart.values[0], 100);
});

test("migration copies appliedAt to submittedAt without inventing other milestones", async () => {
  const legacy = {
    id: "legacy-1",
    title: "Legacy Role",
    companyNameSnapshot: "Acme",
    status: "interview",
    appliedAt: "2025-06-01",
    type: "job",
    priority: "medium",
    contactIds: [],
    tags: [],
    createdAt: "2025-06-01T00:00:00.000Z",
    updatedAt: "2025-06-01T00:00:00.000Z",
  };
  const { milestones, statusHistory } = migrateApplicationAnalyticsFields(legacy);
  assert.equal(milestones.submittedAt, "2025-06-01");
  assert.equal(milestones.responseAt, null);
  assert.equal(milestones.interviewAt, null);
  assert.equal(milestones.offerAt, null);
  assert.ok(statusHistory.length === 1);
  assert.equal(statusHistory[0].status, "interview");

  const adapter = createMemoryAdapter({
    meta: {
      schemaVersion: 3,
      theme: "system",
      demoDataLoaded: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    applications: [legacy],
    companies: [],
    contacts: [],
    events: [],
  });
  const { meta } = await bootstrapStorage(adapter);
  assert.equal(meta.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(CURRENT_SCHEMA_VERSION, 4);
  const apps = await adapter.get("applications");
  assert.equal(apps[0].milestones.submittedAt, "2025-06-01");
  assert.equal(apps[0].milestones.interviewAt, null);
  assert.equal(apps[0].title, "Legacy Role");
});

test("status transition stamps milestones only on real changes", () => {
  const app = createApplication({
    title: "Role",
    companyNameSnapshot: "Co",
    status: "applied",
    appliedAt: "2026-04-01",
  });
  const same = applyStatusTransition(app, "applied", { at: "2026-04-02T00:00:00.000Z" });
  assert.equal(same.statusHistory.length, app.statusHistory.length);

  const next = applyStatusTransition(app, "in_review", { at: "2026-04-05T00:00:00.000Z" });
  assert.equal(next.milestones.responseAt, "2026-04-05");
  assert.ok(next.statusHistory.some((h) => h.status === "in_review"));
});

test("dashboard summary shares submitted metrics with analytics", () => {
  const apps = [
    createApplication({
      title: "A",
      companyNameSnapshot: "Co",
      status: "interview",
      appliedAt: "2026-01-01",
    }),
    createApplication({ title: "B", companyNameSnapshot: "Co", status: "wishlist" }),
  ];
  const dash = summarizeForDashboard(apps, []);
  const metrics = computeAnalyticsMetrics(apps);
  assert.equal(dash.submitted, metrics.submitted);
  assert.equal(dash.responseRate, metrics.responseRate);
  assert.equal(dash.interviews, 1); // current-status alias
});

test("migrateAnalyticsFields is idempotent", async () => {
  const adapter = createMemoryAdapter({
    applications: [
      createApplication({
        title: "A",
        companyNameSnapshot: "Co",
        status: "applied",
        appliedAt: "2026-01-01",
      }),
    ],
  });
  const first = await migrateAnalyticsFields(adapter);
  const second = await migrateAnalyticsFields(adapter);
  assert.ok(first.updated >= 0);
  assert.equal(second.updated, 0);
});

console.log("\nAnalytics unit tests finished.");
