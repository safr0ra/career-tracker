import assert from "node:assert/strict";
import { createCalendarEvent, createApplication, createContact } from "../../src/domain/entities.js";
import { validateCalendarEvent } from "../../src/domain/validators.js";
import {
  eventsForDay,
  isEventOverdue,
  getOverdueEvents,
  summarizeEvents,
  filterEvents,
} from "../../src/domain/eventSelectors.js";
import { buildEventIcs } from "../../src/lib/ics.js";
import { toDateKey, addDays, parseLocalDateTime } from "../../src/lib/dates.js";
import { createEventsRepo } from "../../src/data/repositories/eventsRepo.js";
import { createApplicationsRepo } from "../../src/data/repositories/applicationsRepo.js";
import { createContactsRepo } from "../../src/data/repositories/contactsRepo.js";
import { createCompaniesRepo } from "../../src/data/repositories/companiesRepo.js";
import {
  syncFollowUpEvents,
  applicationFollowUpSourceKey,
} from "../../src/data/sync/followUpSync.js";
import { bootstrapStorage, CURRENT_SCHEMA_VERSION } from "../../src/data/storage/migrate.js";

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
  };
}

await test("validateCalendarEvent rejects missing title and inverted range", () => {
  const bad = validateCalendarEvent({
    title: "",
    type: "interview",
    startsAt: "2026-05-10T15:00",
    endsAt: "2026-05-10T14:00",
    allDay: false,
  });
  assert.equal(bad.ok, false);
  const paths = bad.errors.map((e) => e.path);
  assert.ok(paths.includes("title"));
  assert.ok(paths.includes("endsAt"));
});

await test("createCalendarEvent normalizes all-day dates", () => {
  const event = createCalendarEvent({
    title: "Interview at Northwind",
    type: "interview",
    startsAt: "2026-05-10T09:00",
    endsAt: "2026-05-10T10:00",
    allDay: true,
  });
  assert.equal(event.startsAt, "2026-05-10");
  assert.equal(event.endsAt, "2026-05-10");
  assert.equal(validateCalendarEvent(event).ok, true);
});

await test("event selectors detect day membership and overdue", () => {
  const today = new Date();
  const yesterday = addDays(today, -1);
  const open = createCalendarEvent({
    title: "Overdue follow-up",
    type: "follow_up",
    startsAt: toDateKey(yesterday),
    endsAt: toDateKey(yesterday),
    allDay: true,
  });
  const done = createCalendarEvent({
    title: "Done",
    type: "follow_up",
    startsAt: toDateKey(yesterday),
    allDay: true,
    completed: true,
  });
  assert.equal(isEventOverdue(open), true);
  assert.equal(isEventOverdue(done), false);
  assert.equal(eventsForDay([open, done], yesterday).length, 2);
  assert.equal(getOverdueEvents([open, done]).length, 1);
  const summary = summarizeEvents([open, done]);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.completed, 1);
});

await test("ICS export contains VEVENT and SUMMARY", () => {
  const event = createCalendarEvent({
    title: "Technical Test — Northwind",
    type: "technical_test",
    startsAt: "2026-06-01T13:30",
    endsAt: "2026-06-01T15:00",
    location: "https://meet.example/northwind",
    notes: "Fictional screening exercise",
  });
  const ics = buildEventIcs(event);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /SUMMARY:Technical Test/);
  assert.match(ics, /DTSTART:/);
  assert.match(ics, /END:VCALENDAR/);
});

await test("eventsRepo CRUD complete and filter", async () => {
  const adapter = createMemoryAdapter({ events: [] });
  const repo = createEventsRepo(adapter);
  const created = await repo.create({
    title: "Meeting",
    type: "meeting",
    startsAt: "2026-07-01T10:00",
    endsAt: "2026-07-01T11:00",
  });
  const completed = await repo.complete(created.id, true);
  assert.equal(completed.completed, true);
  assert.ok(completed.completedAt);
  const openOnly = filterEvents(await repo.list(), { includeCompleted: false });
  assert.equal(openOnly.length, 0);
  await repo.remove(created.id);
  assert.equal((await repo.list()).length, 0);
});

await test("follow-up sync creates one open auto event and preserves completed history", async () => {
  const adapter = createMemoryAdapter({
    applications: [],
    contacts: [],
    companies: [],
    events: [],
  });
  const apps = createApplicationsRepo(adapter);
  const contacts = createContactsRepo(adapter);
  // create company first to avoid sync noise
  await createCompaniesRepo(adapter).create({ name: "Northwind Labs" });

  const app = await apps.create({
    title: "Platform Engineer",
    companyNameSnapshot: "Northwind Labs",
    status: "applied",
    type: "job",
    priority: "high",
    followUpAt: "2026-08-01",
    deadlineAt: "2026-08-15",
  });

  const first = await syncFollowUpEvents(adapter);
  const second = await syncFollowUpEvents(adapter);
  assert.equal(second.created, 0);

  let events = await createEventsRepo(adapter).list();
  const followUps = events.filter((e) => e.sourceKey === applicationFollowUpSourceKey(app.id));
  assert.equal(followUps.filter((e) => !e.completed).length, 1);
  assert.ok(events.some((e) => e.type === "deadline" && !e.completed));

  const open = followUps.find((e) => !e.completed);
  await createEventsRepo(adapter).complete(open.id, true);

  await apps.update(app.id, { ...app, followUpAt: "2026-08-20" });
  await syncFollowUpEvents(adapter);
  events = await createEventsRepo(adapter).list();
  const forApp = events.filter((e) => e.sourceKey === applicationFollowUpSourceKey(app.id));
  assert.equal(forApp.filter((e) => e.completed).length, 1);
  assert.equal(forApp.filter((e) => !e.completed).length, 1);
  assert.equal(forApp.find((e) => !e.completed).startsAt.slice(0, 10), "2026-08-20");

  await contacts.create({
    firstName: "Alex",
    lastName: "Example",
    nextFollowUpAt: "2026-08-05",
  });
  await syncFollowUpEvents(adapter);
  events = await createEventsRepo(adapter).list();
  assert.ok(events.some((e) => e.sourceKey?.startsWith("contact:") && e.type === "follow_up"));

  assert.ok(first);
  assert.ok(parseLocalDateTime("2026-08-01"));
});

await test("bootstrapStorage reaches schema v3", async () => {
  const adapter = createMemoryAdapter({
    meta: {
      schemaVersion: 2,
      theme: "system",
      demoDataLoaded: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    applications: [
      createApplication({
        title: "Legacy",
        companyNameSnapshot: "Example Co",
        followUpAt: "2026-09-01",
        status: "applied",
      }),
    ],
    companies: [],
    contacts: [],
    events: [],
  });
  const { meta } = await bootstrapStorage(adapter);
  assert.equal(meta.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(CURRENT_SCHEMA_VERSION, 3);
  const events = await adapter.get("events");
  assert.ok(events.some((e) => e.type === "follow_up"));
});

console.log("\nCalendar/events unit tests finished.");
