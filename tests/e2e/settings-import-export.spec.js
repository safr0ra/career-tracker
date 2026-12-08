import { test, expect } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

test.describe("Settings import/export and demo mode", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/settings");
    await page.waitForLoadState("domcontentloaded");
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#sidebar-nav .nav-link");
    await page.goto("/#/settings");
    await page.waitForSelector(".settings-stack");
  });

  test("theme preference persists", async ({ page }) => {
    await page.getByRole("radio", { name: /Dark/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await page.goto("/#/settings");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("radio", { name: /Dark/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test("demonstration mode loads and clears without inventing personal data claims", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Enter demonstration mode" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Load demo data" }).click();
    await expect(page.getByText(/Demonstration mode is on/i)).toBeVisible();
    await expect(page.locator(".stat-card", { hasText: "Applications" }).locator(".stat-card__value")).not.toHaveText("0");

    await page.goto("/#/analytics");
    await expect(page.locator(".stat-card").first()).toBeVisible();
    await expect(page.getByText("No analytics to show")).toHaveCount(0);

    await page.goto("/#/settings");
    await page.getByRole("button", { name: "Exit demonstration mode" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Clear demo data" }).click();
    await expect(page.getByText(/Demonstration mode is on/i)).toHaveCount(0);
    await expect(
      page.locator(".stat-card", { hasText: "Applications" }).locator(".stat-card__value"),
    ).toHaveText("0");
  });

  test("JSON backup round-trip merge keeps personal app", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Position *").fill("Personal Keeper");
    await dialog.getByLabel("Company *").fill("My Company");
    await dialog.getByLabel("Status *").selectOption("applied");
    await dialog.getByRole("button", { name: "Create application" }).click();

    await page.goto("/#/settings");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export JSON" }).click(),
    ]);
    const tmp = path.join(os.tmpdir(), `ct-backup-${Date.now()}.json`);
    await download.saveAs(tmp);
    const raw = fs.readFileSync(tmp, "utf8");
    const doc = JSON.parse(raw);
    expect(doc.app).toBe("career-tracker");
    expect(doc.applications.some((a) => a.title === "Personal Keeper")).toBeTruthy();

    // Clear via delete all
    await page.getByRole("button", { name: "Delete all data…" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    const [autoBackup] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click(),
    ]);
    expect(autoBackup.suggestedFilename()).toContain("auto-backup-before-delete");

    await expect(
      page.locator(".stat-card", { hasText: "Applications" }).locator(".stat-card__value"),
    ).toHaveText("0");

    // Restore merge
    const [fileChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Import JSON…" }).click(),
    ]);
    await fileChooser.setFiles(tmp);
    await page.getByRole("dialog").getByRole("button", { name: "Merge with existing" }).click();
    await expect(
      page.locator(".stat-card", { hasText: "Applications" }).locator(".stat-card__value"),
    ).toHaveText("1");

    await page.goto("/#/applications");
    await expect(page.getByRole("link", { name: "Personal Keeper" })).toBeVisible();
    fs.unlinkSync(tmp);
  });

  test("CSV export downloads and import wizard opens", async ({ page }) => {
    await page.getByRole("button", { name: "Enter demonstration mode" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Load demo data" }).click();
    await expect(page.getByText(/Demonstration mode is on/i)).toBeVisible();

    const [csvDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export applications", exact: true }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/applications.*\.csv$/);

    await page.getByRole("button", { name: "Import CSV…" }).click();
    await expect(page.getByRole("dialog")).toContainText("Import applications (CSV)");
    const [template] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("dialog").getByRole("button", { name: "Download template" }).click(),
    ]);
    expect(template.suggestedFilename()).toContain("template");
  });

  test("destructive delete requires DELETE confirmation", async ({ page }) => {
    await page.getByRole("button", { name: "Enter demonstration mode" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Load demo data" }).click();
    await page.getByRole("button", { name: "Delete all data…" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
    await expect(page.getByText(/Type DELETE exactly/i)).toBeVisible();
    // Still has demo data
    await page.getByRole("button", { name: "Close" }).click();
    await expect(
      page.locator(".stat-card", { hasText: "Applications" }).locator(".stat-card__value"),
    ).not.toHaveText("0");
  });
});
