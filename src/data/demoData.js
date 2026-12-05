/**
 * Fictional demonstration dataset only.
 * All records use isDemo: true and example.com emails.
 * Never includes real employers or personal contacts.
 */

import {
  createApplication,
  createCompany,
  createContact,
  createCalendarEvent,
} from "../domain/entities.js";
import { createId } from "../lib/id.js";
import { getMeta, saveMeta } from "./storage/migrate.js";
import { emit } from "../app/events.js";

const COMPANY_SEEDS = [
  { name: "Northwind Labs", country: "Estonia", city: "Tallinn", industry: "Software", size: "51-200" },
  { name: "Blue Harbor Analytics", country: "Germany", city: "Berlin", industry: "Data", size: "201-1000" },
  { name: "Cedar & Pine Studio", country: "Finland", city: "Helsinki", industry: "Design", size: "11-50" },
  { name: "Orbit Courier Tech", country: "Netherlands", city: "Amsterdam", industry: "Logistics", size: "51-200" },
  { name: "Lumen Education Co", country: "Sweden", city: "Stockholm", industry: "EdTech", size: "11-50" },
  { name: "Harborlight Health", country: "Denmark", city: "Copenhagen", industry: "HealthTech", size: "201-1000" },
  { name: "Maple Grid Energy", country: "Norway", city: "Oslo", industry: "Energy", size: "1000+" },
  { name: "Silverline Payments", country: "Ireland", city: "Dublin", industry: "FinTech", size: "51-200" },
  { name: "Cobalt Civic Apps", country: "Poland", city: "Warsaw", industry: "GovTech", size: "11-50" },
  { name: "Willow Retail Cloud", country: "Spain", city: "Barcelona", industry: "Retail", size: "201-1000" },
  { name: "Atlas Meadow Robotics", country: "France", city: "Lyon", industry: "Robotics", size: "51-200" },
  { name: "Bright Kite Media", country: "United Kingdom", city: "Manchester", industry: "Media", size: "11-50" },
  { name: "Quokka Mobility", country: "Portugal", city: "Lisbon", industry: "Mobility", size: "51-200" },
  { name: "Nimbus Farm Soft", country: "Latvia", city: "Riga", industry: "AgriTech", size: "1-10" },
  { name: "Paper Crane LegalTech", country: "Belgium", city: "Brussels", industry: "LegalTech", size: "11-50" },
  { name: "Saffron Sky Airlines IT", country: "Austria", city: "Vienna", industry: "Travel", size: "201-1000" },
  { name: "Inkstone Publishing Soft", country: "Czechia", city: "Prague", industry: "Publishing", size: "11-50" },
  { name: "Glacier Secure", country: "Switzerland", city: "Zurich", industry: "Cybersecurity", size: "51-200" },
];

const CONTACT_SEEDS = [
  { firstName: "Alex", lastName: "Example", jobTitle: "Recruiter" },
  { firstName: "Jordan", lastName: "Sample", jobTitle: "Talent Partner" },
  { firstName: "Sam", lastName: "Demo", jobTitle: "Hiring Manager" },
  { firstName: "Riley", lastName: "Fiction", jobTitle: "People Ops" },
  { firstName: "Casey", lastName: "Placeholder", jobTitle: "Engineering Manager" },
  { firstName: "Morgan", lastName: "Mock", jobTitle: "Recruiter" },
  { firstName: "Taylor", lastName: "Prototype", jobTitle: "HR Coordinator" },
  { firstName: "Avery", lastName: "Sandbox", jobTitle: "Talent Sourcer" },
  { firstName: "Quinn", lastName: "Fixture", jobTitle: "Team Lead" },
  { firstName: "Jamie", lastName: "Stub", jobTitle: "Recruiter" },
  { firstName: "Drew", lastName: "Dummy", jobTitle: "Campus Recruiter" },
  { firstName: "Cameron", lastName: "Synthetic", jobTitle: "People Partner" },
];

const ROLE_SEEDS = [
  { title: "Frontend Engineer", type: "job", workMode: "remote" },
  { title: "Backend Intern", type: "internship", workMode: "hybrid" },
  { title: "Full-Stack Developer", type: "job", workMode: "onsite" },
  { title: "Data Analyst Intern", type: "internship", workMode: "remote" },
  { title: "Product Designer", type: "job", workMode: "hybrid" },
  { title: "DevOps Engineer", type: "job", workMode: "remote" },
  { title: "QA Automation Intern", type: "internship", workMode: "onsite" },
  { title: "Mobile Engineer", type: "job", workMode: "hybrid" },
  { title: "Security Analyst", type: "job", workMode: "remote" },
  { title: "Customer Success Intern", type: "internship", workMode: "hybrid" },
  { title: "Machine Learning Engineer", type: "job", workMode: "remote" },
  { title: "Technical Writer", type: "freelance", workMode: "remote" },
  { title: "Platform Engineer", type: "job", workMode: "hybrid" },
  { title: "UX Research Intern", type: "internship", workMode: "onsite" },
  { title: "Site Reliability Engineer", type: "job", workMode: "remote" },
];

const STATUS_FLOW = [
  "wishlist",
  "applied",
  "applied",
  "in_review",
  "interview",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
  "applied",
];

function isoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function emailFor(contact, company) {
  const local = `${contact.firstName}.${contact.lastName}`.toLowerCase().replace(/[^a-z.]/g, "");
  const domain = String(company.name || "demo")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
  return `${local}@${domain || "demo"}.example.com`;
}

/**
 * Build a fresh fictional demo graph (not yet written).
 */
export function buildDemoDataset() {
  const companies = COMPANY_SEEDS.map((seed) =>
    createCompany({
      ...seed,
      name: seed.name.trim(),
      website: `https://www.${seed.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "")}.example.com`,
      notes: "Fictional demonstration company — not a real employer.",
      isDemo: true,
    }),
  );

  const contacts = CONTACT_SEEDS.map((seed, index) => {
    const company = companies[index % companies.length];
    return createContact({
      ...seed,
      companyId: company.id,
      email: emailFor(seed, company),
      phone: "",
      linkedin: `https://www.linkedin.com/in/example-${seed.firstName.toLowerCase()}`,
      preferredMethod: "email",
      notes: "Fictional recruiter contact for demonstration mode only.",
      communicationHistory: [
        {
          id: createId(),
          date: isoDaysAgo(20 - (index % 10)),
          method: "email",
          summary: "Introductory outreach (demo).",
          createdAt: new Date().toISOString(),
        },
      ],
      nextFollowUpAt: index % 3 === 0 ? isoDaysAgo(-5) : null,
      isDemo: true,
    });
  });

  const applications = [];
  for (let i = 0; i < 40; i += 1) {
    const company = companies[i % companies.length];
    const role = ROLE_SEEDS[i % ROLE_SEEDS.length];
    const status = STATUS_FLOW[i % STATUS_FLOW.length];
    const contact = contacts[i % contacts.length];
    const appliedOffset = 5 + (i % 60);
    const appliedAt = status === "wishlist" ? null : isoDaysAgo(appliedOffset);
    const milestones = {
      submittedAt: appliedAt,
      responseAt: null,
      interviewAt: null,
      offerAt: null,
      rejectedAt: null,
    };
    const history = [];
    if (status !== "wishlist" && appliedAt) {
      history.push({ status: "applied", at: appliedAt });
    }
    if (["in_review", "interview", "offer", "rejected"].includes(status) && appliedAt) {
      milestones.responseAt = isoDaysAgo(appliedOffset - 4);
      history.push({ status: "in_review", at: milestones.responseAt });
    }
    if (["interview", "offer"].includes(status) && appliedAt) {
      milestones.interviewAt = isoDaysAgo(appliedOffset - 8);
      history.push({ status: "interview", at: milestones.interviewAt });
    }
    if (status === "offer" && appliedAt) {
      milestones.offerAt = isoDaysAgo(appliedOffset - 12);
      history.push({ status: "offer", at: milestones.offerAt });
    }
    if (status === "rejected" && appliedAt) {
      milestones.rejectedAt = isoDaysAgo(appliedOffset - 7);
      if (!milestones.responseAt) milestones.responseAt = milestones.rejectedAt;
      history.push({ status: "rejected", at: milestones.rejectedAt });
    }
    if (status === "withdrawn" && appliedAt) {
      history.push({ status: "withdrawn", at: isoDaysAgo(appliedOffset - 3) });
    }
    if (status === "wishlist") {
      history.push({ status: "wishlist", at: isoDaysAgo(i % 14) });
    }

    applications.push(
      createApplication({
        title: `${role.title}${i >= ROLE_SEEDS.length ? ` (${Math.floor(i / ROLE_SEEDS.length) + 1})` : ""}`,
        companyId: company.id,
        companyNameSnapshot: company.name,
        status,
        type: role.type,
        priority: ["low", "medium", "high"][i % 3],
        country: company.country,
        location: company.city,
        workMode: role.workMode,
        salaryMin: role.type === "internship" ? 800 : 35000 + (i % 10) * 1500,
        salaryMax: role.type === "internship" ? 1200 : 45000 + (i % 10) * 2000,
        currency: "EUR",
        sourceUrl: `https://jobs.example.com/${company.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}/${i + 1}`,
        appliedAt,
        deadlineAt: status === "wishlist" ? isoDaysAgo(-10 - (i % 5)) : null,
        followUpAt:
          status === "applied" || status === "in_review" ? isoDaysAgo(i % 2 === 0 ? -3 : 2) : null,
        contactIds: [contact.id],
        contactNameSnapshot: `${contact.firstName} ${contact.lastName}`,
        contactEmail: contact.email,
        tags: ["demo", role.type, company.industry?.toLowerCase() || "tech"].filter(Boolean),
        notes: "Demonstration application — fictional only.",
        milestones,
        statusHistory: history,
        isDemo: true,
      }),
    );
  }

  const events = [];
  applications.forEach((app, index) => {
    if (app.milestones?.interviewAt) {
      events.push(
        createCalendarEvent({
          title: `Interview — ${app.title}`,
          type: "interview",
          startsAt: `${app.milestones.interviewAt}T10:00`,
          endsAt: `${app.milestones.interviewAt}T11:00`,
          allDay: false,
          applicationId: app.id,
          companyId: app.companyId,
          contactId: app.contactIds[0] || null,
          location: "https://meet.example.com/demo-interview",
          notes: "Demo interview event.",
          isDemo: true,
        }),
      );
    }
    if (app.deadlineAt) {
      events.push(
        createCalendarEvent({
          title: `Deadline — ${app.title}`,
          type: "deadline",
          startsAt: app.deadlineAt,
          endsAt: app.deadlineAt,
          allDay: true,
          applicationId: app.id,
          companyId: app.companyId,
          notes: "Demo application deadline.",
          isDemo: true,
        }),
      );
    }
    if (app.followUpAt) {
      events.push(
        createCalendarEvent({
          title: `Follow up — ${app.title}`,
          type: "follow_up",
          startsAt: app.followUpAt,
          endsAt: app.followUpAt,
          allDay: true,
          applicationId: app.id,
          companyId: app.companyId,
          sourceKey: `application:${app.id}:follow_up`,
          isAuto: true,
          completed: index % 5 === 0,
          notes: "Demo follow-up.",
          isDemo: true,
        }),
      );
    }
  });

  // A few standalone reminders
  for (let i = 0; i < 4; i += 1) {
    events.push(
      createCalendarEvent({
        title: `Demo reminder ${i + 1}`,
        type: "reminder",
        startsAt: `${isoDaysAgo(-i)}T09:00`,
        endsAt: `${isoDaysAgo(-i)}T09:30`,
        allDay: false,
        notes: "Standalone demonstration reminder.",
        isDemo: true,
      }),
    );
  }

  return {
    companies,
    contacts,
    applications,
    events,
    counts: {
      companies: companies.length,
      contacts: contacts.length,
      applications: applications.length,
      events: events.length,
    },
  };
}

export async function loadDemoData(adapter) {
  const dataset = buildDemoDataset();
  const [applications, companies, contacts, events] = await Promise.all([
    adapter.get("applications"),
    adapter.get("companies"),
    adapter.get("contacts"),
    adapter.get("events"),
  ]);

  const nextApps = [...(applications || []).filter((a) => !a.isDemo), ...dataset.applications];
  const nextCompanies = [...(companies || []).filter((c) => !c.isDemo), ...dataset.companies];
  const nextContacts = [...(contacts || []).filter((c) => !c.isDemo), ...dataset.contacts];
  const nextEvents = [...(events || []).filter((e) => !e.isDemo), ...dataset.events];

  await adapter.set("companies", nextCompanies);
  await adapter.set("contacts", nextContacts);
  await adapter.set("applications", nextApps);
  await adapter.set("events", nextEvents);
  await saveMeta(adapter, { demoDataLoaded: true });

  emit("app:data-changed", { entity: "applications", action: "demo-load" });
  emit("app:data-changed", { entity: "companies", action: "demo-load" });
  emit("app:data-changed", { entity: "contacts", action: "demo-load" });
  emit("app:data-changed", { entity: "events", action: "demo-load" });

  return dataset.counts;
}

/**
 * Remove only isDemo records and repair FKs on personal records.
 * Personal (non-demo) data is preserved.
 */
export async function clearDemoData(adapter) {
  const [applications, companies, contacts, events] = await Promise.all([
    adapter.get("applications"),
    adapter.get("companies"),
    adapter.get("contacts"),
    adapter.get("events"),
  ]);

  const demoCompanyIds = new Set((companies || []).filter((c) => c.isDemo).map((c) => c.id));
  const demoContactIds = new Set((contacts || []).filter((c) => c.isDemo).map((c) => c.id));
  const demoAppIds = new Set((applications || []).filter((a) => a.isDemo).map((a) => a.id));

  const nextCompanies = (companies || []).filter((c) => !c.isDemo);
  const nextContacts = (contacts || [])
    .filter((c) => !c.isDemo)
    .map((c) =>
      demoCompanyIds.has(c.companyId)
        ? createContact({ ...c, companyId: null }, { existing: c })
        : c,
    );
  const nextApps = (applications || [])
    .filter((a) => !a.isDemo)
    .map((app) => {
      let changed = false;
      let companyId = app.companyId;
      let contactIds = Array.isArray(app.contactIds) ? [...app.contactIds] : [];
      if (companyId && demoCompanyIds.has(companyId)) {
        companyId = null;
        changed = true;
      }
      const filteredContacts = contactIds.filter((id) => !demoContactIds.has(id));
      if (filteredContacts.length !== contactIds.length) {
        contactIds = filteredContacts;
        changed = true;
      }
      return changed
        ? createApplication({ ...app, companyId, contactIds }, { existing: app })
        : app;
    });
  const nextEvents = (events || [])
    .filter((e) => !e.isDemo)
    .map((event) => {
      let patch = null;
      if (event.companyId && demoCompanyIds.has(event.companyId)) {
        patch = { ...(patch || {}), companyId: null };
      }
      if (event.contactId && demoContactIds.has(event.contactId)) {
        patch = { ...(patch || {}), contactId: null };
      }
      if (event.applicationId && demoAppIds.has(event.applicationId)) {
        patch = { ...(patch || {}), applicationId: null };
      }
      return patch ? createCalendarEvent({ ...event, ...patch }, { existing: event }) : event;
    });

  await adapter.set("companies", nextCompanies);
  await adapter.set("contacts", nextContacts);
  await adapter.set("applications", nextApps);
  await adapter.set("events", nextEvents);
  await saveMeta(adapter, { demoDataLoaded: false });

  emit("app:data-changed", { entity: "applications", action: "demo-clear" });
  emit("app:data-changed", { entity: "companies", action: "demo-clear" });
  emit("app:data-changed", { entity: "contacts", action: "demo-clear" });
  emit("app:data-changed", { entity: "events", action: "demo-clear" });

  return {
    removedApplications: (applications || []).length - nextApps.length,
    removedCompanies: (companies || []).length - nextCompanies.length,
    removedContacts: (contacts || []).length - nextContacts.length,
    removedEvents: (events || []).length - nextEvents.length,
  };
}

export async function isDemoModeActive(adapter) {
  const meta = await getMeta(adapter);
  if (meta.demoDataLoaded) return true;
  const apps = (await adapter.get("applications")) || [];
  return apps.some((a) => a.isDemo);
}
