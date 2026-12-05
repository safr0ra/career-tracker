import { test, expect } from "@playwright/test";

const MODULES = [
  { path: "/#/dashboard", heading: /Dashboard/i },
  { path: "/#/applications", heading: /Applications/i },
  { path: "/#/kanban", heading: /Kanban/i },
  { path: "/#/companies", heading: /Companies/i },
  { path: "/#/contacts", heading: /Contacts/i },
  { path: "/#/calendar", heading: /Calendar/i },
  { path: "/#/analytics", heading: /Analytics/i },
  { path: "/#/settings", heading: /Settings/i },
];

test.describe("Smoke — all modules load", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  for (const mod of MODULES) {
    test(`opens ${mod.path}`, async ({ page }) => {
      await page.goto(mod.path);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(mod.heading);
      await expect(page.locator("#view-outlet")).toBeVisible();
    });
  }

  test("global search navigates to applications with query", async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.locator("#global-search").fill("Northwind");
    await page.locator("#global-search").press("Enter");
    await expect(page).toHaveURL(/#\/applications\?q=Northwind/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Applications/i);
  });
});
