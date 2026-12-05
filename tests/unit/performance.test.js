import assert from "node:assert/strict";
import { createApplication } from "../../src/domain/entities.js";
import { filterAndSortApplications } from "../../src/domain/selectors.js";
import { computeAnalyticsMetrics, filterApplicationsForAnalytics } from "../../src/domain/analytics.js";
import { debounce } from "../../src/lib/debounce.js";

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

function seedApps(n) {
  const statuses = ["wishlist", "applied", "in_review", "interview", "offer", "rejected"];
  return Array.from({ length: n }, (_, i) =>
    createApplication({
      title: `Role ${i}`,
      companyNameSnapshot: `Company ${i % 50}`,
      status: statuses[i % statuses.length],
      appliedAt: i % 7 === 0 ? null : `2026-${String((i % 12) + 1).padStart(2, "0")}-15`,
      country: i % 2 === 0 ? "Estonia" : "Germany",
      workMode: i % 3 === 0 ? "remote" : "hybrid",
      type: i % 5 === 0 ? "internship" : "job",
      isDemo: true,
    }),
  );
}

test("filterAndSortApplications handles 1000 apps under 250ms", () => {
  const apps = seedApps(1000);
  const t0 = performance.now();
  const filtered = filterAndSortApplications(apps, {
    search: "Role 12",
    status: "",
    sort: "updatedAt",
    direction: "desc",
  });
  const ms = performance.now() - t0;
  assert.ok(filtered.length >= 1);
  assert.ok(ms < 250, `took ${ms.toFixed(1)}ms`);
  console.log(`  (1000-row filter: ${ms.toFixed(1)}ms)`);
});

test("analytics metrics for 500 apps under 200ms", () => {
  const apps = seedApps(500);
  const t0 = performance.now();
  const metrics = computeAnalyticsMetrics(apps, { events: [] });
  const ms = performance.now() - t0;
  assert.equal(metrics.total, 500);
  assert.ok(ms < 200, `took ${ms.toFixed(1)}ms`);
  console.log(`  (500-row metrics: ${ms.toFixed(1)}ms)`);
});

test("analytics filter 100 apps under 50ms", () => {
  const apps = seedApps(100);
  const t0 = performance.now();
  const filtered = filterApplicationsForAnalytics(apps, { country: "estonia" });
  const ms = performance.now() - t0;
  assert.ok(filtered.length > 0);
  assert.ok(ms < 50, `took ${ms.toFixed(1)}ms`);
  console.log(`  (100-row analytics filter: ${ms.toFixed(1)}ms)`);
});

test("debounce collapses rapid calls", async () => {
  let calls = 0;
  const d = debounce(() => {
    calls += 1;
  }, 30);
  d();
  d();
  d();
  assert.equal(calls, 0);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(calls, 1);
});

console.log("\nPerformance unit tests finished.");
