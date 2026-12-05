import assert from "node:assert/strict";
import { createApplication, duplicateApplication } from "../../src/domain/entities.js";
import { validateApplication } from "../../src/domain/validators.js";
import {
  filterAndSortApplications,
  summarizeApplications,
  getUpcomingFollowUps,
  isFollowUpOverdue,
  groupApplicationsByStatus,
} from "../../src/domain/selectors.js";

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    console.error(`not ok - ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("createApplication requires normalized defaults", () => {
  const app = createApplication({
    title: "  Frontend Intern ",
    companyNameSnapshot: " Northwind Labs ",
  });
  assert.equal(app.title, "Frontend Intern");
  assert.equal(app.companyNameSnapshot, "Northwind Labs");
  assert.equal(app.status, "wishlist");
  assert.equal(app.priority, "medium");
  assert.ok(app.id);
  assert.ok(app.createdAt);
});

test("validateApplication rejects empty title and bad email/url", () => {
  const result = validateApplication({
    title: "",
    companyNameSnapshot: "Acme",
    status: "applied",
    type: "job",
    priority: "high",
    workMode: "remote",
    contactEmail: "not-an-email",
    sourceUrl: "javascript:alert(1)",
  });
  assert.equal(result.ok, false);
  const paths = result.errors.map((e) => e.path);
  assert.ok(paths.includes("title"));
  assert.ok(paths.includes("contactEmail"));
  assert.ok(paths.includes("sourceUrl"));
});

test("validateApplication accepts a complete valid payload", () => {
  const result = validateApplication(
    createApplication({
      title: "Engineer",
      companyNameSnapshot: "Example Co",
      status: "interview",
      type: "job",
      priority: "high",
      workMode: "hybrid",
      country: "Estonia",
      appliedAt: "2026-03-01",
      followUpAt: "2026-03-10",
      sourceUrl: "https://example.com/jobs/1",
      contactEmail: "recruiter@example.com",
    }),
  );
  assert.equal(result.ok, true);
});

test("filterAndSortApplications searches company and position", () => {
  const apps = [
    createApplication({ title: "Designer", companyNameSnapshot: "Pixel Co", status: "applied" }),
    createApplication({ title: "Engineer", companyNameSnapshot: "Northwind", status: "wishlist" }),
  ];
  const filtered = filterAndSortApplications(apps, { search: "north" });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, "Engineer");
});

test("summarizeApplications computes dashboard metrics", () => {
  const apps = [
    createApplication({ title: "A", companyNameSnapshot: "C", status: "applied" }),
    createApplication({ title: "B", companyNameSnapshot: "C", status: "in_review" }),
    createApplication({ title: "C", companyNameSnapshot: "C", status: "interview" }),
    createApplication({ title: "D", companyNameSnapshot: "C", status: "offer" }),
    createApplication({ title: "E", companyNameSnapshot: "C", status: "rejected" }),
  ];
  const summary = summarizeApplications(apps);
  assert.equal(summary.total, 5);
  assert.equal(summary.submitted, 5);
  assert.equal(summary.underReview, 1);
  assert.equal(summary.interviews, 1);
  assert.equal(summary.offers, 1);
  assert.equal(summary.rejections, 1);
});

test("getUpcomingFollowUps only includes next window", () => {
  const today = new Date();
  const iso = (offset) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const apps = [
    createApplication({
      title: "Soon",
      companyNameSnapshot: "C",
      followUpAt: iso(3),
    }),
    createApplication({
      title: "Later",
      companyNameSnapshot: "C",
      followUpAt: iso(30),
    }),
  ];
  const upcoming = getUpcomingFollowUps(apps, 14);
  assert.equal(upcoming.length, 1);
  assert.equal(upcoming[0].title, "Soon");
});

test("duplicateApplication copies fields with new id", () => {
  const source = createApplication({
    title: "Original",
    companyNameSnapshot: "Co",
    status: "applied",
    notes: "Keep me",
  });
  const copy = duplicateApplication(source);
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.title, "Original (Copy)");
  assert.equal(copy.notes, "Keep me");
  assert.equal(copy.status, "applied");
});

test("filter supports company query for Kanban", () => {
  const apps = [
    createApplication({ title: "A", companyNameSnapshot: "Northwind Labs", status: "applied" }),
    createApplication({ title: "B", companyNameSnapshot: "Pixel Co", status: "applied" }),
  ];
  const filtered = filterAndSortApplications(apps, { company: "pixel" });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, "B");
});

test("isFollowUpOverdue and groupApplicationsByStatus", () => {
  assert.equal(isFollowUpOverdue("2000-01-01"), true);
  assert.equal(isFollowUpOverdue("2099-01-01"), false);
  assert.equal(isFollowUpOverdue(""), false);

  const apps = [
    createApplication({ title: "A", companyNameSnapshot: "C", status: "interview" }),
    createApplication({ title: "B", companyNameSnapshot: "C", status: "offer" }),
  ];
  const groups = groupApplicationsByStatus(apps);
  assert.equal(groups.interview.length, 1);
  assert.equal(groups.offer.length, 1);
  assert.equal(groups.wishlist.length, 0);
});

console.log("\nDomain unit tests finished.");
