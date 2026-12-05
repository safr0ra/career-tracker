import { test, expect } from "@playwright/test";

function kpiValue(page, label) {
  return page.locator(".stat-card").filter({ has: page.locator(".stat-card__label", { hasText: label }) }).locator(".stat-card__value");
}

async function seedApplications(page) {
  await page.evaluate(() => {
    const now = new Date().toISOString();
    const apps = [
      {
        id: "a1",
        title: "Frontend Engineer",
        companyNameSnapshot: "Nordic Soft",
        companyId: null,
        status: "interview",
        type: "job",
        priority: "high",
        country: "Estonia",
        location: "Tallinn",
        workMode: "remote",
        salaryMin: null,
        salaryMax: null,
        currency: "EUR",
        sourceUrl: "",
        appliedAt: "2026-02-01",
        deadlineAt: null,
        followUpAt: null,
        contactIds: [],
        contactNameSnapshot: "",
        contactEmail: "",
        tags: [],
        notes: "",
        milestones: {
          submittedAt: "2026-02-01",
          responseAt: "2026-02-10",
          interviewAt: "2026-02-15",
          offerAt: null,
          rejectedAt: null,
        },
        statusHistory: [
          { status: "applied", at: "2026-02-01" },
          { status: "interview", at: "2026-02-15" },
        ],
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "a2",
        title: "Wishlist Role",
        companyNameSnapshot: "Maybe Inc",
        companyId: null,
        status: "wishlist",
        type: "internship",
        priority: "low",
        country: "Germany",
        location: "",
        workMode: "hybrid",
        salaryMin: null,
        salaryMax: null,
        currency: "EUR",
        sourceUrl: "",
        appliedAt: null,
        deadlineAt: null,
        followUpAt: null,
        contactIds: [],
        contactNameSnapshot: "",
        contactEmail: "",
        tags: [],
        notes: "",
        milestones: {
          submittedAt: null,
          responseAt: null,
          interviewAt: null,
          offerAt: null,
          rejectedAt: null,
        },
        statusHistory: [{ status: "wishlist", at: now.slice(0, 10) }],
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "a3",
        title: "Rejected Role",
        companyNameSnapshot: "Closed Co",
        companyId: null,
        status: "rejected",
        type: "job",
        priority: "medium",
        country: "Estonia",
        location: "",
        workMode: "onsite",
        salaryMin: null,
        salaryMax: null,
        currency: "EUR",
        sourceUrl: "",
        appliedAt: "2026-01-15",
        deadlineAt: null,
        followUpAt: null,
        contactIds: [],
        contactNameSnapshot: "",
        contactEmail: "secret@example.com",
        tags: [],
        notes: "",
        milestones: {
          submittedAt: "2026-01-15",
          responseAt: "2026-01-25",
          interviewAt: null,
          offerAt: null,
          rejectedAt: "2026-01-25",
        },
        statusHistory: [
          { status: "applied", at: "2026-01-15" },
          { status: "rejected", at: "2026-01-25" },
        ],
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      },
    ];
    localStorage.setItem(
      "career-tracker:meta",
      JSON.stringify({
        schemaVersion: 4,
        theme: "system",
        demoDataLoaded: false,
        createdAt: now,
        updatedAt: now,
      }),
    );
    localStorage.setItem("career-tracker:applications", JSON.stringify(apps));
    localStorage.setItem("career-tracker:companies", JSON.stringify([]));
    localStorage.setItem("career-tracker:contacts", JSON.stringify([]));
    localStorage.setItem("career-tracker:events", JSON.stringify([]));
  });
}

test.describe("Analytics", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("empty state without invented data", async ({ page }) => {
    await page.goto("/#/analytics");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Analytics");
    await expect(page.getByText("No analytics to show")).toBeVisible();
    await expect(page.getByText(/Nothing here is invented sample data/)).toBeVisible();
  });

  test("KPIs, charts, filters, and dashboard sync", async ({ page }) => {
    await seedApplications(page);
    await page.reload();
    await page.goto("/#/analytics");

    await expect(kpiValue(page, "Total applications")).toHaveText("3");
    await expect(kpiValue(page, "Submitted")).toHaveText("2");
    await expect(kpiValue(page, "Response rate")).toHaveText("100%");

    await expect(page.locator("#chart-activity")).toBeVisible();
    await expect(page.locator("#chart-status")).toBeVisible();
    await expect(page.locator("#chart-funnel")).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const c = document.getElementById("chart-status");
          if (!c) return 0;
          const { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
          let n = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n += 1;
          return n;
        }),
      )
      .toBeGreaterThan(100);
    await expect(page.getByText("How metrics are calculated")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print report" })).toBeVisible();

    await page.getByLabel("Filter by country").fill("Estonia");
    await expect(page.getByText(/2 applications/)).toBeVisible();
    await expect(kpiValue(page, "Total applications")).toHaveText("2");

    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(kpiValue(page, "Total applications")).toHaveText("3");

    await page.getByLabel("Date range").selectOption("7");
    // Seeded applied dates are in Jan/Feb 2026 — may filter to empty depending on "today"
    // Just ensure UI updates without crashing.
    await expect(page.locator(".analytics-kpis")).toBeVisible();

    await page.getByRole("button", { name: "Reset filters" }).click();

    await page.goto("/#/dashboard");
    await expect(kpiValue(page, "Submitted")).toHaveText("2");
    await expect(kpiValue(page, "Response rate")).toHaveText("100%");
    await expect(page.getByRole("link", { name: /Open Analytics/ })).toBeVisible();
  });

  test("creating an application refreshes analytics", async ({ page }) => {
    await page.goto("/#/analytics");
    await expect(page.getByText("No analytics to show")).toBeVisible();

    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Position *").fill("Analytics Probe");
    await dialog.getByLabel("Company *").fill("Metric Labs");
    await dialog.getByLabel("Status *").selectOption("applied");
    await dialog.getByLabel("Application date").fill("2026-03-01");
    await dialog.getByRole("button", { name: "Create application" }).click();

    await page.goto("/#/analytics");
    await expect(kpiValue(page, "Total applications")).toHaveText("1");
    await expect(kpiValue(page, "Submitted")).toHaveText("1");
    await expect(page.locator("#chart-status")).toBeVisible();
  });

  test("print report control is available and contact emails stay off the page copy rules", async ({
    page,
  }) => {
    await seedApplications(page);
    await page.reload();
    await page.goto("/#/analytics");
    await expect(page.getByRole("button", { name: "Print report" })).toBeVisible();
    // Analytics UI must not surface contact emails from applications
    await expect(page.getByText("secret@example.com")).toHaveCount(0);
  });
});
