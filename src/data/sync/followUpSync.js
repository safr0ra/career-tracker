import { createCalendarEvent, companyDisplayName, contactDisplayName } from "../../domain/entities.js";
import { createEventsRepo } from "../repositories/eventsRepo.js";
import { createApplicationsRepo } from "../repositories/applicationsRepo.js";
import { createContactsRepo } from "../repositories/contactsRepo.js";
import { createCompaniesRepo } from "../repositories/companiesRepo.js";

export function applicationFollowUpSourceKey(applicationId) {
  return `application:${applicationId}:follow_up`;
}

export function applicationDeadlineSourceKey(applicationId) {
  return `application:${applicationId}:deadline`;
}

export function contactFollowUpSourceKey(contactId) {
  return `contact:${contactId}:follow_up`;
}

/** Prevent re-entrant / overlapping syncs for the same adapter. */
const inFlight = new WeakMap();

/**
 * Sync application/contact follow-up & deadline dates into calendar events.
 * Idempotent: one open auto event per sourceKey; completed history is preserved.
 */
export async function syncFollowUpEvents(adapter) {
  const existing = inFlight.get(adapter);
  if (existing) return existing;

  const run = doSync(adapter).finally(() => {
    if (inFlight.get(adapter) === run) inFlight.delete(adapter);
  });
  inFlight.set(adapter, run);
  return run;
}

async function doSync(adapter) {
  const eventsRepo = createEventsRepo(adapter);
  const appsRepo = createApplicationsRepo(adapter);
  const contactsRepo = createContactsRepo(adapter);
  const companiesRepo = createCompaniesRepo(adapter);

  const [events, applications, contacts, companies] = await Promise.all([
    eventsRepo.list(),
    appsRepo.list(),
    contactsRepo.list(),
    companiesRepo.list(),
  ]);
  const companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));

  let created = 0;
  let updated = 0;
  let removed = 0;

  const openBySource = new Map(
    events.filter((e) => e.sourceKey && !e.completed).map((e) => [e.sourceKey, e]),
  );

  async function upsert({ sourceKey, title, type, date, applicationId, companyId, contactId }) {
    if (!date) {
      const existingEvent = openBySource.get(sourceKey);
      if (existingEvent) {
        await eventsRepo.remove(existingEvent.id);
        openBySource.delete(sourceKey);
        removed += 1;
      }
      return;
    }

    const day = String(date).slice(0, 10);
    const existingEvent = openBySource.get(sourceKey);
    if (existingEvent) {
      const sameDay = String(existingEvent.startsAt || "").slice(0, 10) === day;
      const sameTitle = existingEvent.title === title;
      if (sameDay && sameTitle && existingEvent.allDay) return;
      await eventsRepo.update(existingEvent.id, {
        ...existingEvent,
        title,
        type,
        startsAt: day,
        endsAt: day,
        allDay: true,
        applicationId: applicationId || null,
        companyId: companyId || null,
        contactId: contactId || null,
        isAuto: true,
        sourceKey,
      });
      updated += 1;
      return;
    }

    const createdEvent = await eventsRepo.create(
      createCalendarEvent({
        title,
        type,
        startsAt: day,
        endsAt: day,
        allDay: true,
        applicationId: applicationId || null,
        companyId: companyId || null,
        contactId: contactId || null,
        isAuto: true,
        sourceKey,
        notes: "Auto-synced from follow-up / deadline fields. Completing keeps history.",
      }),
    );
    openBySource.set(sourceKey, createdEvent);
    created += 1;
  }

  for (const app of applications) {
    const companyLabel = companyDisplayName(app, companiesById);
    await upsert({
      sourceKey: applicationFollowUpSourceKey(app.id),
      title: `Follow-up: ${app.title} @ ${companyLabel}`,
      type: "follow_up",
      date: app.followUpAt,
      applicationId: app.id,
      companyId: app.companyId || null,
    });
    await upsert({
      sourceKey: applicationDeadlineSourceKey(app.id),
      title: `Deadline: ${app.title} @ ${companyLabel}`,
      type: "deadline",
      date: app.deadlineAt,
      applicationId: app.id,
      companyId: app.companyId || null,
    });
  }

  for (const contact of contacts) {
    await upsert({
      sourceKey: contactFollowUpSourceKey(contact.id),
      title: `Follow-up: ${contactDisplayName(contact)}`,
      type: "follow_up",
      date: contact.nextFollowUpAt,
      contactId: contact.id,
      companyId: contact.companyId || null,
    });
  }

  const appIds = new Set(applications.map((a) => a.id));
  const contactIds = new Set(contacts.map((c) => c.id));
  for (const event of [...openBySource.values()]) {
    if (!event.isAuto || !event.sourceKey) continue;
    if (event.sourceKey.startsWith("application:")) {
      const id = event.sourceKey.split(":")[1];
      if (!appIds.has(id)) {
        await eventsRepo.remove(event.id);
        removed += 1;
      }
    } else if (event.sourceKey.startsWith("contact:")) {
      const id = event.sourceKey.split(":")[1];
      if (!contactIds.has(id)) {
        await eventsRepo.remove(event.id);
        removed += 1;
      }
    }
  }

  return { created, updated, removed };
}
