import assert from "node:assert/strict";
import {
  createCompany,
  createContact,
  createApplication,
  createCommunicationEntry,
  contactDisplayName,
  companyDisplayName,
} from "../../src/domain/entities.js";
import {
  validateCompany,
  validateContact,
  validateCommunicationEntry,
  validateApplication,
} from "../../src/domain/validators.js";
import { normalizeCompanyName } from "../../src/domain/enums.js";
import { createCompaniesRepo } from "../../src/data/repositories/companiesRepo.js";
import { createContactsRepo } from "../../src/data/repositories/contactsRepo.js";
import { createApplicationsRepo } from "../../src/data/repositories/applicationsRepo.js";
import {
  CURRENT_SCHEMA_VERSION,
  bootstrapStorage,
  migrateSnapshotsToEntities,
} from "../../src/data/storage/migrate.js";

function test(name, fn) {
  const run = async () => {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (err) {
      console.error(`not ok - ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  };
  return run();
}

function createMemoryAdapter(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    async get(key) {
      return store.has(key) ? structuredClone(store.get(key)) : null;
    },
    async set(key, value) {
      store.set(key, structuredClone(value));
    },
    async remove(key) {
      store.delete(key);
    },
    _dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

await test("createCompany and validateCompany", () => {
  const company = createCompany({
    name: "  Northwind Labs ",
    website: "https://northwind.example",
    size: "51-200",
    city: "Tallinn",
    country: "Estonia",
  });
  assert.equal(company.name, "Northwind Labs");
  assert.ok(company.id);
  const ok = validateCompany(company);
  assert.equal(ok.ok, true);

  const bad = validateCompany({ name: "", website: "javascript:alert(1)", size: "huge" });
  assert.equal(bad.ok, false);
  const paths = bad.errors.map((e) => e.path);
  assert.ok(paths.includes("name"));
  assert.ok(paths.includes("website"));
  assert.ok(paths.includes("size"));
});

await test("createContact, history, and display name", () => {
  const contact = createContact({
    firstName: "Alex",
    lastName: "Example",
    email: "alex@example.com",
    preferredMethod: "linkedin",
  });
  assert.equal(contactDisplayName(contact), "Alex Example");
  assert.equal(validateContact(contact).ok, true);

  const entry = createCommunicationEntry({
    date: "2026-03-01",
    method: "email",
    summary: "Introduced fictional internship track",
  });
  assert.equal(validateCommunicationEntry(entry).ok, true);

  const legacy = createContact({ name: "Jordan Recruiter", email: "jordan@example.com" });
  assert.equal(legacy.firstName, "Jordan");
  assert.equal(legacy.lastName, "Recruiter");
});

await test("validateApplication accepts companyId without snapshot text", () => {
  const result = validateApplication(
    createApplication({
      title: "Engineer",
      companyId: "co-1",
      companyNameSnapshot: "",
      status: "applied",
      type: "job",
      priority: "medium",
    }),
  );
  assert.equal(result.ok, true);
});

await test("companiesRepo CRUD, duplicate detection, unlink on delete", async () => {
  const adapter = createMemoryAdapter({
    companies: [],
    contacts: [],
    applications: [],
  });
  const companies = createCompaniesRepo(adapter);
  const contacts = createContactsRepo(adapter);
  const applications = createApplicationsRepo(adapter);

  const company = await companies.create({
    name: "Pixel Co",
    industry: "Design",
    country: "Estonia",
  });
  await assert.rejects(() => companies.create({ name: " pixel co " }), (err) => {
    assert.equal(err.name, "DuplicateError");
    return true;
  });

  const contact = await contacts.create({
    firstName: "Sam",
    lastName: "Sample",
    companyId: company.id,
    email: "sam@pixel.example",
  });
  const app = await applications.create({
    title: "Designer",
    companyId: company.id,
    companyNameSnapshot: company.name,
    contactIds: [contact.id],
    status: "applied",
    type: "job",
    priority: "high",
  });

  await companies.remove(company.id, { applicationsRepo: applications, contactsRepo: contacts });
  assert.equal(await companies.getById(company.id), null);

  const refreshedApp = await applications.getById(app.id);
  assert.ok(refreshedApp);
  assert.equal(refreshedApp.companyId, null);
  assert.equal(refreshedApp.companyNameSnapshot, "Pixel Co");

  const refreshedContact = await contacts.getById(contact.id);
  assert.equal(refreshedContact.companyId, null);
});

await test("contactsRepo history and unlink applications on delete", async () => {
  const adapter = createMemoryAdapter({ companies: [], contacts: [], applications: [] });
  const contacts = createContactsRepo(adapter);
  const applications = createApplicationsRepo(adapter);

  const contact = await contacts.create({
    firstName: "Riley",
    lastName: "Demo",
    email: "riley@example.com",
  });
  const withHistory = await contacts.addHistory(contact.id, {
    date: "2026-04-01",
    method: "phone",
    summary: "Scheduled fictional screening call",
  });
  assert.equal(withHistory.communicationHistory.length, 1);
  assert.equal(withHistory.lastContactAt, "2026-04-01");

  const app = await applications.create({
    title: "Intern",
    companyNameSnapshot: "Example Org",
    contactIds: [contact.id],
    contactNameSnapshot: "Riley Demo",
    status: "wishlist",
    type: "internship",
    priority: "low",
  });

  await contacts.remove(contact.id, { applicationsRepo: applications });
  const refreshed = await applications.getById(app.id);
  assert.ok(refreshed);
  assert.deepEqual(refreshed.contactIds, []);
  assert.equal(refreshed.contactNameSnapshot, "Riley Demo");
});

await test("migrateSnapshotsToEntities links unique companies and contacts once", async () => {
  const adapter = createMemoryAdapter({
    meta: {
      schemaVersion: 1,
      theme: "system",
      demoDataLoaded: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    companies: [],
    contacts: [],
    applications: [
      createApplication({
        title: "A",
        companyNameSnapshot: "Northwind Labs",
        contactNameSnapshot: "Alex Example",
        contactEmail: "alex@northwind.example",
        country: "Estonia",
        location: "Tallinn",
        status: "applied",
      }),
      createApplication({
        title: "B",
        companyNameSnapshot: "northwind labs",
        contactNameSnapshot: "Alex Example",
        contactEmail: "alex@northwind.example",
        status: "interview",
      }),
      createApplication({
        title: "C",
        companyNameSnapshot: "Pixel Co",
        status: "wishlist",
      }),
    ],
  });

  const result = await migrateSnapshotsToEntities(adapter);
  assert.equal(result.companiesCreated, 2);
  assert.equal(result.contactsCreated, 1);
  assert.equal(result.applicationsUpdated, 3);

  const companies = await adapter.get("companies");
  const contacts = await adapter.get("contacts");
  const apps = await adapter.get("applications");
  assert.equal(companies.length, 2);
  assert.equal(contacts.length, 1);
  assert.ok(apps.every((a) => a.companyId));
  assert.equal(apps[0].companyId, apps[1].companyId);
  assert.deepEqual(apps[0].contactIds, apps[1].contactIds);

  const second = await migrateSnapshotsToEntities(adapter);
  assert.equal(second.companiesCreated, 0);
  assert.equal(second.contactsCreated, 0);
  assert.equal(second.applicationsUpdated, 0);
});

await test("bootstrapStorage upgrades schema to v2", async () => {
  const adapter = createMemoryAdapter({
    meta: {
      schemaVersion: 1,
      theme: "light",
      demoDataLoaded: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    applications: [
      createApplication({
        title: "Migrated",
        companyNameSnapshot: "Example Co",
        status: "applied",
      }),
    ],
  });
  const { meta } = await bootstrapStorage(adapter);
  assert.equal(meta.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(CURRENT_SCHEMA_VERSION, 2);
  const companies = await adapter.get("companies");
  assert.equal(companies.length, 1);
  assert.equal(normalizeCompanyName(companies[0].name), "example co");
});

await test("companyDisplayName prefers linked company map", () => {
  const app = createApplication({
    title: "X",
    companyId: "c1",
    companyNameSnapshot: "Old Snapshot",
  });
  assert.equal(companyDisplayName(app, { c1: { name: "Fresh Name" } }), "Fresh Name");
  assert.equal(companyDisplayName(app, {}), "Old Snapshot");
});

console.log("\nCompanies/contacts unit tests finished.");
