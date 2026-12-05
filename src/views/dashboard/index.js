import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { createEventsRepo } from "../../data/repositories/eventsRepo.js";
import { syncFollowUpEvents } from "../../data/sync/followUpSync.js";
import { StorageError } from "../../data/storage/adapter.js";
import { companyDisplayName } from "../../domain/entities.js";
import { getRecentApplications, formatDisplayDate } from "../../domain/selectors.js";
import {
  computeAnalyticsMetrics,
  formatMetricValue,
  summarizeForDashboard,
} from "../../domain/analytics.js";
import {
  getTodaysEvents,
  getUpcomingByType,
  getOverdueEvents,
  getCompletedEvents,
  summarizeEvents,
  isEventOverdue,
} from "../../domain/eventSelectors.js";
import { eventTypeLabel } from "../../domain/enums.js";
import { formatDisplayTime } from "../../lib/dates.js";
import { statusLabel } from "../../domain/statuses.js";
import { openApplicationEditor } from "../applications/index.js";
import { openEventEditor } from "../calendar/index.js";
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

function eventRow(event, { navigate: _navigate }) {
  return el("div", { className: "list-row" }, [
    el("div", { className: "u-min-w-0" }, [
      el("a", {
        className: "list-row__title table-link",
        attrs: { href: "#/calendar" },
        text: event.title,
      }),
      el("div", {
        className: "list-row__meta",
        text: [
          eventTypeLabel(event.type),
          event.allDay ? "All day" : formatDisplayTime(event.startsAt),
          event.completed ? "Completed" : isEventOverdue(event) ? "Overdue" : "",
        ]
          .filter(Boolean)
          .join(" · "),
      }),
    ]),
    el("div", {
      className: "u-text-xs u-text-muted",
      text: formatDisplayDate(event.startsAt),
    }),
  ]);
}

export async function renderDashboard(ctx) {
  const { outlet, navigate, adapter } = ctx;
  clear(outlet);

  let applications = [];
  let events = [];
  try {
    await syncFollowUpEvents(adapter);
    applications = await createApplicationsRepo(adapter).list();
    events = await createEventsRepo(adapter).list();
  } catch (err) {
    const message =
      err instanceof StorageError
        ? err.message
        : "Could not load dashboard data from LocalStorage.";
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

  const analytics = computeAnalyticsMetrics(applications, { events });
  const pipeline = summarizeForDashboard(applications, events);
  const eventSummary = summarizeEvents(events);
  const recent = getRecentApplications(applications, 5);
  const todayEvents = getTodaysEvents(events).filter((e) => !e.completed);
  const interviews = getUpcomingByType(events, "interview", 14);
  const deadlines = getUpcomingByType(events, "deadline", 14);
  const overdue = getOverdueEvents(events);
  const completed = getCompletedEvents(events, 5);
  const hasData = applications.length > 0 || events.length > 0;

  const stats = el("div", { className: "stat-grid stat-grid--metrics" }, [
    statCard({
      label: "Total applications",
      value: applications.length ? analytics.total : "—",
      hint: applications.length ? "All saved applications" : "Add an application to begin",
      accent: true,
      iconName: "briefcase",
    }),
    statCard({
      label: "Submitted",
      value: applications.length ? analytics.submitted : "—",
      hint: "Excludes Wishlist (shared Analytics rule)",
      iconName: "file-text",
    }),
    statCard({
      label: "Interviews",
      value: applications.length ? pipeline.interviews : "—",
      hint: "Applications currently in interview",
      iconName: "users",
    }),
    statCard({
      label: "Response rate",
      value: applications.length ? formatMetricValue("responseRate", analytics) : "—",
      hint: "Responses ÷ submitted",
      iconName: "sparkles",
    }),
    statCard({
      label: "Today’s events",
      value: hasData ? eventSummary.today : "—",
      hint: "Open calendar events today",
      iconName: "calendar",
    }),
    statCard({
      label: "Upcoming meetings",
      value: hasData ? eventSummary.interviews : "—",
      hint: "Interview events · next 14 days",
      iconName: "users",
    }),
    statCard({
      label: "Overdue follow-ups",
      value: hasData ? analytics.overdueFollowUps : "—",
      hint: "Shared with Analytics overdue follow-ups",
      iconName: "circle-alert",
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

  function eventsPanel(title, list, emptyTitle, emptyText) {
    return el("section", { className: "panel" }, [
      el("div", { className: "panel__header" }, [
        el("h2", { text: title }),
        el(
          "button",
          {
            className: "btn btn--ghost btn--sm",
            attrs: { type: "button" },
            events: { click: () => navigate("/calendar") },
            text: "Calendar",
          },
        ),
      ]),
      el("div", { className: "panel__body" }, [
        list.length
          ? el(
              "div",
              {},
              list.map((event) => eventRow(event, { navigate })),
            )
          : emptyState({
              icon: "calendar",
              title: emptyTitle,
              text: emptyText,
              secondaryLabel: "Open calendar",
              onSecondary: () => navigate("/calendar"),
            }),
      ]),
    ]);
  }

  if (!hasData) {
    outlet.append(
      el("div", { className: "demo-banner" }, [
        icon("info"),
        el("p", {
          text: "Statistics show dashes until you create applications or calendar events. Nothing here is invented sample data.",
        }),
      ]),
    );
  }

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "In-browser reminders only fire while this tab is open. Use .ics export from an event for Apple/Google/Outlook calendars.",
      }),
    ]),
    stats,
    el("div", { className: "dashboard-grid u-mt-5" }, [
      eventsPanel(
        "Today’s events",
        todayEvents,
        "Nothing scheduled today",
        "Interviews and follow-ups for today will appear here.",
      ),
      eventsPanel(
        "Overdue follow-ups",
        overdue.slice(0, 8),
        "No overdue items",
        "Past-due open events show here until completed or rescheduled.",
      ),
    ]),
    el("div", { className: "dashboard-grid u-mt-4" }, [
      eventsPanel(
        "Upcoming interviews",
        interviews.slice(0, 8),
        "No upcoming interviews",
        "Interview events in the next 14 days will list here.",
      ),
      eventsPanel(
        "Upcoming deadlines",
        deadlines.slice(0, 8),
        "No upcoming deadlines",
        "Deadline events in the next 14 days will list here.",
      ),
    ]),
    el("div", { className: "dashboard-grid u-mt-4" }, [
      recentPanel,
      eventsPanel(
        "Recently completed",
        completed,
        "No completed events yet",
        "Completed events are kept for history and stay out of overdue lists.",
      ),
    ]),
    el("p", { className: "u-text-sm u-text-muted u-mt-4" }, [
      el("a", {
        className: "table-link",
        attrs: { href: "#/analytics" },
        text: "Open Analytics for charts, conversion rates, and filtered reports →",
      }),
    ]),
  );
}

export function renderDashboardActions(container, { adapter, navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: {
          click: () => openEventEditor({ adapter, defaultDate: new Date() }),
        },
      },
      [icon("calendar", { className: "icon icon--sm" }), "Add event"],
    ),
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
