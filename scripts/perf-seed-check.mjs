/**
 * Offline CPU timing for large fictional datasets (no browser LocalStorage writes).
 * Usage: npm run perf:seed
 */
import { createApplication } from "../src/domain/entities.js";
import { filterAndSortApplications } from "../src/domain/selectors.js";
import {
  computeAnalyticsMetrics,
  buildStatusDistribution,
  buildConversionFunnel,
} from "../src/domain/analytics.js";

function seed(n) {
  const statuses = ["wishlist", "applied", "in_review", "interview", "offer", "rejected"];
  return Array.from({ length: n }, (_, i) =>
    createApplication({
      title: `Perf Role ${i}`,
      companyNameSnapshot: `Perf Co ${i % 80}`,
      status: statuses[i % statuses.length],
      appliedAt: `2025-${String((i % 12) + 1).padStart(2, "0")}-10`,
      country: ["Estonia", "Germany", "Finland"][i % 3],
      workMode: ["remote", "hybrid", "onsite"][i % 3],
      isDemo: true,
    }),
  );
}

function bench(label, fn) {
  const t0 = performance.now();
  const result = fn();
  const ms = performance.now() - t0;
  console.log(`${label}: ${ms.toFixed(2)}ms`);
  return { ms, result };
}

for (const n of [100, 500, 1000]) {
  console.log(`\n=== ${n} applications ===`);
  const apps = seed(n);
  bench("filter/sort", () => filterAndSortApplications(apps, { search: "Perf", sort: "title", direction: "asc" }));
  bench("metrics", () => computeAnalyticsMetrics(apps));
  bench("status + funnel", () => {
    buildStatusDistribution(apps);
    buildConversionFunnel(apps);
  });
}
