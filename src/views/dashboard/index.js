import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import { companyDisplayName } from "../../domain/entities.js";
import {
  summarizeApplications,
  getRecentApplications,
  getUpcomingFollowUps,
  formatDisplayDate,
} from "../../domain/selectors.js";
import { statusLabel } from "../../domain/statuses.js";
import { openApplicationEditor } from "../applications/index.js";
import { showToast } from "../../components/toast.js";

function statCard({ label, value, hint, accent, iconName }) {
  const card = el("article", {
    className: `stat-card${accent ? " stat-card--accent" : ""}`,
  });
  card.append(
    el("div", { className: "stat-card__icon" }, [icon(iconName)]),
    el("div", { className: "stat-card__label", text: label }),
    el("div", { className: "stat-card__value", text: String(value) }),
    el("div", { className: "stat-card__hint", text: hint }),
  );
  return card;
}

export async function renderDashboard(ctx) {
  const { outlet, navigate, adapter } = ctx;
  clear(outlet);

  const repo = createApplicationsRepo(adapter);
  let applications = [];
  try {
    applications = await repo.list();
  } catch (err) {
    const message =
      err instanceof StorageError
        ? err.message
        : "Could not load applications from LocalStorage.";
    showToast(message, { type: "error" });
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "circle-alert",
            title: "Dashboard unavailable",
            text: message,
          }),
        ]),
      ]),
    );
    return;
  }

  const summary = summarizeApplications(applications);
  const recent = getRecentApplications(applications, 5);
  const followUps = getUpcomingFollowUps(applications, 14);
  const hasData = applications.length > 0;

  const stats = el("div", { className: "stat-grid stat-grid--metrics" }, [
    statCard({
      label: "Total applications",
      value: hasData ? summary.total : "—",
      hint: hasData ? "All saved applications" : "Add an application to begin",
      accent: true,
      iconName: "briefcase",
    }),
    statCard({
      label: "Submitted",
      value: hasData ? summary.submitted : "—",
      hint: "Applied and beyond",
      iconName: "file-text",
    }),
    statCard({
      label: "Under review",
      value: hasData ? summary.underReview : "—",
      hint: "In review status",
      iconName: "search",
    }),
    statCard({
      label: "Interviews",
      value: hasData ? summary.interviews : "—",
      hint: "Interview stage",
      iconName: "users",
    }),
    statCard({
      label: "Offers",
      value: hasData ? summary.offers : "—",
      hint: "Offer status",
      iconName: "sparkles",
    }),
    statCard({
      label: "Rejections",
      value: hasData ? summary.rejections : "—",
      hint: "Rejected status",
      iconName: "circle-alert",
    }),
    statCard({
      label: "Upcoming follow-ups",
      value: hasData ? summary.upcomingFollowUps : "—",
      hint: "Next 14 days",
      iconName: "calendar",
    }),
  ]);

  const recentPanel = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [
      el("h2", { text: "Recent applications" }),
      el(
        "button",
        {
          className: "btn btn--ghost btn--sm",
          attrs: { type: "button" },
          events: { click: () => navigate("/applications") },
          text: "View all",
        },
      ),
    ]),
    el("div", { className: "panel__body" }, [
      recent.length
        ? el(
            "div",
            {},
            recent.map((app) =>
              el("div", { className: "list-row" }, [
                el("div", { className: "u-min-w-0" }, [
                  el("a", {
                    className: "list-row__title table-link",
                    attrs: { href: `#/applications/${app.id}` },
                    text: app.title,
                  }),
                  el("div", {
                    className: "list-row__meta",
                    text: `${companyDisplayName(app)} · ${statusLabel(app.status)}`,
                  }),
                ]),
                el("div", {
                  className: "u-text-xs u-text-muted",
                  text: formatDisplayDate(app.updatedAt),
                }),
              ]),
            ),
          )
        : emptyState({
            icon: "file-text",
            title: "No applications yet",
            text: "Create an application to see recent activity here. Counts stay blank until you add your own data.",
            actionLabel: "Add application",
            onAction: () => openApplicationEditor({ adapter, navigate }),
          }),
    ]),
  ]);

  const upcomingPanel = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Upcoming follow-ups" })]),
    el("div", { className: "panel__body" }, [
      followUps.length
        ? el(
            "div",
            {},
            followUps.map((app) =>
              el("div", { className: "list-row" }, [
                el("div", { className: "u-min-w-0" }, [
                  el("a", {
                    className: "list-row__title table-link",
                    attrs: { href: `#/applications/${app.id}` },
                    text: app.title,
                  }),
                  el("div", {
                    className: "list-row__meta",
                    text: companyDisplayName(app),
                  }),
                ]),
                el("div", {
                  className: "u-text-xs u-text-muted",
                  text: formatDisplayDate(app.followUpAt),
                }),
              ]),
            ),
          )
        : emptyState({
            icon: "calendar",
            title: "No upcoming follow-ups",
            text: hasData
              ? "None of your applications have a follow-up date in the next 14 days."
              : "Follow-up dates you set on applications will appear here.",
            secondaryLabel: "Open applications",
            onSecondary: () => navigate("/applications"),
          }),
    ]),
  ]);

  const chartPanel = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [
      el("h2", { text: "Activity overview" }),
      el("span", { className: "badge badge--neutral", text: "Charts in Phase 5" }),
    ]),
    el("div", { className: "panel__body" }, [
      el("div", {
        className: "chart-placeholder",
        attrs: { role: "img", "aria-label": "Chart placeholder for application activity" },
        text: hasData
          ? `You currently have ${summary.total} application${summary.total === 1 ? "" : "s"} stored locally. Charts arrive in Phase 5.`
          : "Charts will render with Chart.js in Phase 5 once you have local data.",
      }),
    ]),
  ]);

  outlet.append(
    hasData
      ? null
      : el("div", { className: "demo-banner" }, [
          icon("info"),
          el("p", {
            text: "Statistics show dashes until you create applications. Nothing here is invented sample data.",
          }),
        ]),
    stats,
    el("div", { className: "dashboard-grid u-mt-5" }, [recentPanel, upcomingPanel]),
    el("div", { className: "u-mt-4" }, [chartPanel]),
  );
}

export function renderDashboardActions(container, { adapter, navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () => openApplicationEditor({ adapter, navigate }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add application"],
    ),
  );
}
