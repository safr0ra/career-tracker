import { test, expect } from "@playwright/test";

test.describe("Applications CRUD", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("create, persist, search, edit, delete", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Position *").fill("Platform Engineer");
    await dialog.getByLabel("Company *").fill("Northwind Labs");
    await dialog.getByLabel("Status *").selectOption("applied");
    await dialog.getByLabel("Country", { exact: true }).fill("Estonia");
    await dialog.getByLabel("Work mode").selectOption("remote");
    await dialog.getByLabel("Application date").fill("2026-03-01");
    await dialog.getByLabel("Follow-up date").fill("2099-01-15");
    await dialog.getByLabel("Contact email").fill("hiring@northwind.example");
    await dialog.getByLabel("Job listing URL").fill("https://example.com/jobs/platform");
    await dialog.getByRole("button", { name: "Create application" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform Engineer");
    await expect(page.getByText("Northwind Labs").first()).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform Engineer");

    await page.goto("/#/applications");
    await page.getByLabel("Search by company or position").fill("Northwind");
    await expect(page.getByText("1 of 1 application")).toBeVisible();
    await expect(page.getByRole("link", { name: "Platform Engineer" })).toBeVisible();

    await page.getByRole("button", { name: "Edit Platform Engineer" }).click();
    const editDialog = page.getByRole("dialog");
    await editDialog.getByLabel("Position *").fill("Senior Platform Engineer");
    await editDialog.getByLabel("Status *").selectOption("interview");
    await editDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("link", { name: "Senior Platform Engineer" })).toBeVisible();
    await expect(page.locator(".badge--interview").first()).toBeVisible();

    await page.goto("/#/dashboard");
    await expect(
      page.locator(".stat-card", { hasText: "Total applications" }).locator(".stat-card__value"),
    ).toHaveText("1");
    await expect(
      page.locator(".stat-card", { hasText: "Interviews" }).locator(".stat-card__value"),
    ).toHaveText("1");

    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Delete Senior Platform Engineer" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Your application list is empty")).toBeVisible();
  });

  test("validation blocks invalid create", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    await page.getByRole("button", { name: "Create application" }).click();
    await expect(page.getByRole("alert")).toContainText("Position is required");
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
