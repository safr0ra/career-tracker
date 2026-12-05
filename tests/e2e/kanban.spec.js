import { test, expect } from "@playwright/test";

async function seedApplication(page, { title, company, status = "wishlist" }) {
  await page.goto("/#/applications");
  await page.getByRole("button", { name: "Add application" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Position *").fill(title);
  await dialog.getByLabel("Company *").fill(company);
  await dialog.getByLabel("Status *").selectOption(status);
  await dialog.getByLabel("Priority *").selectOption("high");
  await dialog.getByLabel("Work mode").selectOption("remote");
  await dialog.getByRole("button", { name: "Create application" }).click();
  await page.waitForURL(/#\/applications\//);
}

test.describe("Kanban board", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("shows empty state and column counts after create", async ({ page }) => {
    await page.goto("/#/kanban");
    await expect(page.getByText("Your board is empty")).toBeVisible();
    await expect(page.locator(".kanban__column")).toHaveCount(7);

    await seedApplication(page, {
      title: "QA Engineer",
      company: "Northwind Labs",
      status: "applied",
    });

    await page.goto("/#/kanban");
    const applied = page.locator('[data-kanban-status="applied"]');
    await expect(applied.locator(".kanban__count")).toHaveText("1");
    await expect(applied.getByText("QA Engineer")).toBeVisible();
    await expect(applied.getByText("Northwind Labs")).toBeVisible();
  });

  test("accessible move updates status, persists, and syncs list", async ({ page }) => {
    await seedApplication(page, {
      title: "Backend Developer",
      company: "Example Co",
      status: "wishlist",
    });

    await page.goto("/#/kanban");
    await page.getByRole("button", { name: "Move Backend Developer to another status" }).click();
    await page.getByRole("dialog").locator("#kanban-move-status").selectOption("interview");
    await page.getByRole("dialog").getByRole("button", { name: "Move" }).click();

    await expect(page.locator('[data-kanban-status="interview"] .kanban__count')).toHaveText("1");
    await expect(page.locator('[data-kanban-status="wishlist"] .kanban__count')).toHaveText("0");

    await page.reload();
    await page.waitForSelector(".kanban__column");
    await expect(page.locator('[data-kanban-status="interview"] .kanban__count')).toHaveText("1");

    await page.goto("/#/applications");
    await expect(page.locator(".badge--interview").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Backend Developer" })).toBeVisible();

    await page.goto("/#/dashboard");
    await expect(
      page.locator(".stat-card", { hasText: "Interviews" }).locator(".stat-card__value"),
    ).toHaveText("1");
  });

  test("search and filters hide non-matching cards", async ({ page }) => {
    await seedApplication(page, { title: "Designer", company: "Pixel Co", status: "applied" });
    await seedApplication(page, { title: "Engineer", company: "Northwind", status: "applied" });

    await page.goto("/#/kanban");
    await page.getByLabel("Search Kanban board").fill("Northwind");
    await expect(page.getByText("Engineer")).toBeVisible();
    await expect(page.getByText("Designer")).toHaveCount(0);

    await page.getByRole("button", { name: "Reset" }).click();
    await page.getByLabel("Filter by priority").selectOption("high");
    await expect(page.locator(".kanban-card")).toHaveCount(2);
  });

  test("pointer drag moves card between columns", async ({ page }) => {
    await seedApplication(page, {
      title: "Drag Target",
      company: "Move Co",
      status: "wishlist",
    });
    await page.goto("/#/kanban");

    // Use an adjacent column so both source and target stay on-screen.
    const card = page.locator('.kanban-card[aria-label*="Drag Target"]');
    const target = page.locator('[data-kanban-status="applied"]');

    const cardBox = await card.boundingBox();
    const targetBox = await target.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(targetBox).toBeTruthy();
    expect(cardBox.x).toBeGreaterThanOrEqual(0);

    // Start on the left grip/title area to avoid action buttons.
    const startX = cardBox.x + 24;
    const startY = cardBox.y + 28;
    const endX = targetBox.x + targetBox.width / 2;
    const endY = targetBox.y + 90;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 24 });
    await page.mouse.up();

    await expect(page.locator('[data-kanban-status="applied"] .kanban__count')).toHaveText("1");
    await expect(page.locator('[data-kanban-status="wishlist"] .kanban__count')).toHaveText("0");
  });
});
