import { test, expect } from "@playwright/test";

/**
 * Responsive regression: page-level horizontal overflow must not appear at
 * audited viewports. Kanban may scroll horizontally *inside* `.kanban` only.
 *
 * These checks use Chromium/Firefox/WebKit *emulation* — not physical iPhone Safari.
 */

const VIEWPORTS = [320, 375, 390, 430, 768, 1024, 1440];
const ROUTES = [
  "dashboard",
  "applications",
  "kanban",
  "companies",
  "contacts",
  "calendar",
  "analytics",
  "settings",
];

async function loadDemo(page) {
  await page.goto("/#/settings");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.goto("/#/settings");
  await page.waitForSelector(".settings-stack");
  const enter = page.getByRole("button", { name: "Enter demonstration mode" });
  if (await enter.count()) {
    await enter.click();
    await page.getByRole("dialog").getByRole("button", { name: "Load demo data" }).click();
    await expect(page.getByText(/Demonstration mode is on/i)).toBeVisible();
  }
}

async function pageOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const clientWidth = doc.clientWidth;
    const scrollWidth = Math.max(doc.scrollWidth, body.scrollWidth);
    return {
      clientWidth,
      scrollWidth,
      overflowX: scrollWidth > clientWidth + 1,
    };
  });
}

test.describe("Responsive — no page-level overflow", () => {
  test.beforeEach(async ({ page }) => {
    await loadDemo(page);
  });

  for (const width of VIEWPORTS) {
    test(`viewport ${width}px — routes stay within client width`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
      const failures = [];

      for (const route of ROUTES) {
        await page.goto(`/#/${route}`);
        await page.waitForSelector("#main-content");
        // Allow charts/layout to settle on Analytics
        if (route === "analytics") await page.waitForTimeout(700);
        else await page.waitForTimeout(150);

        const m = await pageOverflow(page);
        if (m.overflowX) {
          failures.push(`${route}: scrollWidth ${m.scrollWidth} > clientWidth ${m.clientWidth}`);
        }
      }

      expect(failures, failures.join("; ")).toEqual([]);
    });
  }

  test("320px — application and event modals fit viewport width", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });

    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const appDialog = page.getByRole("dialog");
    await expect(appDialog).toBeVisible();
    const appBox = await appDialog.boundingBox();
    expect(appBox).toBeTruthy();
    expect(appBox.width).toBeLessThanOrEqual(320);
    await page.keyboard.press("Escape");
    await expect(appDialog).toHaveCount(0);

    await page.goto("/#/calendar");
    await page.getByRole("button", { name: /Add event/i }).first().click();
    const eventDialog = page.getByRole("dialog");
    await expect(eventDialog).toBeVisible();
    const eventBox = await eventDialog.boundingBox();
    expect(eventBox).toBeTruthy();
    expect(eventBox.width).toBeLessThanOrEqual(320);

    const dateInputs = eventDialog.locator('input[type="date"], input[type="datetime-local"]');
    const count = await dateInputs.count();
    for (let i = 0; i < count; i += 1) {
      const box = await dateInputs.nth(i).boundingBox();
      if (!box) continue;
      expect(box.x + box.width).toBeLessThanOrEqual(320 + 1);
    }
  });

  test("390px — mobile nav opens and Kanban board scrolls internally", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/dashboard");
    await page.locator("#menu-toggle").click();
    await expect(page.locator("#sidebar")).toHaveClass(/is-open/);
    const overlay = page.locator("#sidebar-overlay");
    const box = await overlay.boundingBox();
    if (box) {
      await overlay.click({
        position: { x: Math.max(box.width - 12, box.width * 0.85), y: box.height / 2 },
      });
    } else {
      await page.locator("#menu-toggle").click();
    }
    await expect(page.locator("#sidebar")).not.toHaveClass(/is-open/);


    await page.goto("/#/kanban");
    await page.waitForSelector(".kanban");
    const pageScroll = await pageOverflow(page);
    expect(pageScroll.overflowX).toBe(false);

    const boardScroll = await page.locator(".kanban").evaluate((el) => ({
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      canScroll: el.scrollWidth > el.clientWidth + 1,
    }));
    // With demo data, board should be wider than viewport and scroll internally.
    expect(boardScroll.canScroll).toBe(true);
  });
});
