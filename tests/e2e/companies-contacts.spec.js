import { test, expect } from "@playwright/test";

test.describe("Companies and Contacts", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");
  });

  test("company CRUD, search, duplicate detection, and unlink on delete", async ({ page }) => {
    await page.goto("/#/companies");
    await page.getByRole("button", { name: "Add company" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Company name *").fill("Northwind Labs");
    await dialog.getByLabel("Industry").fill("Software");
    await dialog.getByLabel("Country", { exact: true }).fill("Estonia");
    await dialog.getByLabel("City").fill("Tallinn");
    await dialog.getByLabel("Website").fill("https://northwind.example");
    await dialog.getByLabel("Company size").selectOption("51-200");
    await dialog.getByRole("button", { name: "Create company" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Northwind Labs");
    await expect(page.getByText("Software")).toBeVisible();

    await page.goto("/#/companies");
    await page.getByRole("button", { name: "Add company" }).first().click();
    const dup = page.getByRole("dialog");
    await dup.getByLabel("Company name *").fill("northwind labs");
    await dup.getByRole("button", { name: "Create company" }).click();
    await expect(page.getByRole("alert")).toContainText("already exists");
    await dup.getByRole("button", { name: "Cancel" }).click();

    await page.getByLabel("Search companies").fill("Northwind");
    await expect(page.getByText("1 of 1 company")).toBeVisible();
    await page.getByRole("link", { name: "Northwind Labs" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Northwind Labs" })).toBeVisible();

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("No companies yet")).toBeVisible();
  });

  test("application creates company entity and contact linking works", async ({ page }) => {
    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Add application" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Position *").fill("Platform Engineer");
    await expect(dialog.getByLabel("Link to company")).toHaveValue("");
    await dialog.getByLabel("Company *").fill("Northwind Labs");
    await dialog.getByLabel("Status *").selectOption("applied");
    await dialog.getByLabel("Country", { exact: true }).fill("Estonia");
    await dialog.getByLabel("Contact person").fill("Alex Example");
    await dialog.getByLabel("Contact email").fill("alex@northwind.example");
    await dialog.getByRole("button", { name: "Create application" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform Engineer");
    await expect(page.getByRole("link", { name: "Northwind Labs" })).toBeVisible();

    await page.goto("/#/companies");
    await expect(page.getByRole("link", { name: "Northwind Labs" })).toBeVisible();
    await page.getByRole("link", { name: "Northwind Labs" }).click();
    await expect(page.getByText("Related applications")).toBeVisible();
    await expect(page.getByRole("link", { name: "Platform Engineer" })).toBeVisible();

    await page.goto("/#/contacts");
    await page.getByRole("button", { name: "Add contact" }).first().click();
    const contactDialog = page.getByRole("dialog");
    await contactDialog.getByLabel("First name *").fill("Alex");
    await contactDialog.getByLabel("Last name").fill("Example");
    await contactDialog.getByLabel("Company").selectOption({ label: "Northwind Labs" });
    await contactDialog.getByLabel("Job title").fill("Talent Partner");
    await contactDialog.getByLabel("Email").fill("alex@northwind.example");
    await contactDialog.getByLabel("Next follow-up date").fill("2000-01-01");
    await contactDialog.getByRole("button", { name: "Create contact" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Alex Example");
    await expect(page.getByText("Follow-up overdue")).toBeVisible();

    await page.getByRole("button", { name: "Log communication" }).first().click();
    const history = page.getByRole("dialog");
    await history.getByLabel("Summary *").fill("Discussed fictional internship openings");
    await history.getByRole("button", { name: "Add entry" }).click();
    await expect(page.getByText("Discussed fictional internship openings")).toBeVisible();

    await page.goto("/#/applications");
    await page.getByRole("button", { name: "Edit Platform Engineer" }).click();
    const edit = page.getByRole("dialog");
    await edit.getByLabel("Link to company").selectOption({ label: "Northwind Labs" });
    const contactCheckbox = edit
      .locator(".contact-picker__item", { hasText: "Alex Example" })
      .locator('input[type="checkbox"]');
    await expect(contactCheckbox).toBeVisible();
    await contactCheckbox.check();
    await edit.getByRole("button", { name: "Save changes" }).click();

    await page.getByRole("link", { name: "Platform Engineer" }).click();
    await expect(page.getByRole("link", { name: "Alex Example" })).toBeVisible();

    await page.goto("/#/companies");
    await page.getByRole("link", { name: "Northwind Labs" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("No companies yet")).toBeVisible();

    await page.goto("/#/applications");
    await expect(page.getByRole("link", { name: "Platform Engineer" })).toBeVisible();
    await page.getByRole("link", { name: "Platform Engineer" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform Engineer");
    await expect(page.getByText("Northwind Labs").first()).toBeVisible();
  });

  test("legacy snapshot migration on boot", async ({ page }) => {
    await page.goto("/#/dashboard");
    await page.evaluate(() => {
      localStorage.clear();
      const now = new Date().toISOString();
      const app = {
        id: "app-legacy-1",
        title: "Legacy Role",
        companyId: null,
        companyNameSnapshot: "Legacy Corp",
        status: "applied",
        type: "job",
        priority: "medium",
        country: "Estonia",
        location: "Tartu",
        workMode: "remote",
        salaryMin: null,
        salaryMax: null,
        currency: "EUR",
        sourceUrl: "",
        appliedAt: "2026-02-01",
        deadlineAt: null,
        followUpAt: null,
        contactIds: [],
        contactNameSnapshot: "Casey Contact",
        contactEmail: "casey@legacy.example",
        tags: [],
        notes: "",
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      localStorage.setItem(
        "career-tracker:meta",
        JSON.stringify({
          schemaVersion: 1,
          theme: "system",
          demoDataLoaded: false,
          createdAt: now,
          updatedAt: now,
        }),
      );
      localStorage.setItem("career-tracker:applications", JSON.stringify([app]));
      localStorage.setItem("career-tracker:companies", JSON.stringify([]));
      localStorage.setItem("career-tracker:contacts", JSON.stringify([]));
      localStorage.setItem("career-tracker:events", JSON.stringify([]));
    });
    await page.reload();
    await page.waitForSelector("#sidebar-nav .nav-link");

    await page.goto("/#/companies");
    await expect(page.getByRole("link", { name: "Legacy Corp" })).toBeVisible();
    await page.goto("/#/contacts");
    await expect(page.getByRole("link", { name: "Casey Contact" })).toBeVisible();
    await page.goto("/#/applications");
    await expect(page.getByRole("link", { name: "Legacy Role" })).toBeVisible();
  });
});
