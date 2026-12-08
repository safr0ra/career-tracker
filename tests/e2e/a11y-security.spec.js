import { test, expect } from "@playwright/test";

test.describe("Accessibility and security smoke", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("skip link and main landmarks exist", async ({ page }) => {
    await page.goto("/#/applications");
    await expect(page.locator(".skip-link")).toHaveCount(1);
    await expect(page.locator("main#main-content")).toBeVisible();
    await expect(page.locator("#view-outlet")).toBeVisible();
  });

  test("modal traps focus and closes with Escape", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Position *")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("application form labels are associated", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Position *")).toBeVisible();
    await expect(dialog.getByLabel("Company *")).toBeVisible();
    await expect(dialog.getByLabel("Status *")).toBeVisible();
  });

  test("theme toggle is keyboard operable", async ({ page }) => {
    await page.goto("/#/settings");
    await page.getByRole("radio", { name: /Dark/i }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("unsafe sourceUrl is not rendered as javascript href", async ({ page }) => {
    await page.evaluate(() => {
      const now = new Date().toISOString();
      localStorage.setItem(
        "career-tracker:meta",
        JSON.stringify({
          schemaVersion: 4,
          theme: "light",
          demoDataLoaded: false,
          createdAt: now,
          updatedAt: now,
        }),
      );
      localStorage.setItem(
        "career-tracker:applications",
        JSON.stringify([
          {
            id: "evil",
            title: "Unsafe Link App",
            companyNameSnapshot: "Co",
            status: "applied",
            type: "job",
            priority: "medium",
            sourceUrl: "javascript:alert(1)",
            contactIds: [],
            tags: [],
            notes: "",
            milestones: {},
            statusHistory: [],
            isDemo: false,
            createdAt: now,
            updatedAt: now,
            currency: "EUR",
            workMode: "remote",
            country: "",
            location: "",
            appliedAt: "2026-01-01",
          },
        ]),
      );
      localStorage.setItem("career-tracker:companies", "[]");
      localStorage.setItem("career-tracker:contacts", "[]");
      localStorage.setItem("career-tracker:events", "[]");
    });
    await page.goto("/#/applications/evil");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Unsafe Link App");
    const evilLinks = page.locator('a[href^="javascript:"]');
    await expect(evilLinks).toHaveCount(0);
  });

  test("mobile nav drawer opens and closes", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/#/dashboard");
    const toggle = page.locator("#menu-toggle");
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator("#sidebar")).toHaveClass(/is-open/);
    // Click the exposed strip of the overlay to the right of the drawer.
    // A center click lands under the open sidebar (~16rem) and times out on WebKit.
    const overlay = page.locator("#sidebar-overlay");
    const box = await overlay.boundingBox();
    expect(box).toBeTruthy();
    await overlay.click({
      position: { x: Math.max(box.width - 12, box.width * 0.85), y: box.height / 2 },
    });
    await expect(page.locator("#sidebar")).not.toHaveClass(/is-open/);
  });
});

