import { test, expect } from "@playwright/test";

test.describe("Calendar and events", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("create event, navigate views, complete, and persist", async ({ page }) => {
    await page.goto("/#/calendar");
    await expect(page.getByText(/Browser reminders only work/i)).toBeVisible();

    await page.getByRole("button", { name: "Add event" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Event title *").fill("Northwind screening interview");
    await dialog.getByLabel("Event type *").selectOption("interview");
    await dialog.getByLabel("Start date *").fill("2099-03-15");
    await dialog.getByLabel("End date").fill("2099-03-15");
    await dialog.locator("#allDay").check();
    await dialog.getByLabel("Location / meeting URL").fill("https://meet.example/northwind");
    await dialog.getByLabel("Description / notes").fill("Fictional interview for Platform Engineer");
    await dialog.getByRole("button", { name: "Create event" }).click();
    await expect(page.getByText("Event created.")).toBeVisible();

    await page.getByRole("tab", { name: "Agenda" }).click();
    await expect(page.getByRole("button", { name: "Northwind screening interview" }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Week" }).click();
    await page.getByRole("button", { name: "Today" }).click();

    await page.getByRole("tab", { name: "Agenda" }).click();
    await page.getByRole("button", { name: "Northwind screening interview" }).first().click();
    const detail = page.getByRole("dialog");
    await expect(detail.locator(".event-chip--interview")).toHaveText("Interview");
    await detail.getByRole("button", { name: "Complete" }).click();
    await expect(page.getByText("Event marked completed.")).toBeVisible();

    await page.reload();
    await page.goto("/#/calendar");
    await page.getByRole("tab", { name: "Agenda" }).click();
    await page.getByRole("button", { name: "Northwind screening interview" }).first().click();
    await expect(page.getByRole("dialog").getByText("Completed")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).last().click();
  });

  test("follow-up sync from application appears on calendar and dashboard", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Position *").fill("Platform Engineer");
    await dialog.getByLabel("Company *").fill("Northwind Labs");
    await dialog.getByLabel("Status *").selectOption("applied");
    await dialog.getByLabel("Follow-up date").fill("2000-01-10");
    await dialog.getByLabel("Deadline").fill("2099-12-01");
    await dialog.getByRole("button", { name: "Create application" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform Engineer");

    await page.goto("/#/calendar");
    await page.getByRole("tab", { name: "Agenda" }).click();
    await expect(page.getByText(/Follow-up: Platform Engineer/i).first()).toBeVisible();
    await expect(page.getByText(/Deadline: Platform Engineer/i).first()).toBeVisible();

    await page.getByLabel("Filter by event type").selectOption("deadline");
    await expect(page.getByText(/Deadline: Platform Engineer/i).first()).toBeVisible();

    await page.goto("/#/dashboard");
    await expect(
      page.locator(".stat-card", { hasText: "Overdue follow-ups" }).locator(".stat-card__value"),
    ).not.toHaveText("—");
    await expect(page.getByRole("heading", { name: "Overdue follow-ups" })).toBeVisible();
  });

  test("validation blocks invalid event range", async ({ page }) => {
    await page.goto("/#/calendar");
    await page.getByRole("button", { name: "Add event" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#allDay").uncheck();
    await dialog.getByLabel("Event title *").fill("Bad range");
    await dialog.getByLabel("Start date *").fill("2026-05-10");
    await dialog.getByLabel("Start time").fill("15:00");
    await dialog.getByLabel("End date").fill("2026-05-10");
    await dialog.getByLabel("End time").fill("14:00");
    await dialog.getByRole("button", { name: "Create event" }).click();
    await expect(page.getByRole("alert")).toContainText("End must be on or after the start");
    await expect(dialog).toBeVisible();
  });
});
