import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";

function statCard({ label, value, hint, accent, iconName, demo }) {
  const card = el("article", {
    className: `stat-card${accent ? " stat-card--accent" : ""}`,
  });
  if (demo) {
    card.append(el("span", { className: "stat-card__demo", text: "Demo layout" }));
  }
  card.append(
    el("div", { className: "stat-card__icon" }, [icon(iconName)]),
    el("div", { className: "stat-card__label", text: label }),
    el("div", { className: "stat-card__value", text: value }),
    el("div", { className: "stat-card__hint", text: hint }),
  );
  return card;
}

export function renderDashboard(ctx) {
  const { outlet, navigate } = ctx;
  clear(outlet);

  const stats = el("div", { className: "stat-grid" }, [
    statCard({
      label: "Active applications",
      value: "—",
      hint: "No personal data yet",
      accent: true,
      iconName: "briefcase",
      demo: true,
    }),
    statCard({
      label: "Interviews",
      value: "—",
      hint: "Scheduled interviews appear here",
      iconName: "calendar",
      demo: true,
    }),
    statCard({
      label: "Offers",
      value: "—",
      hint: "Track outcomes over time",
      iconName: "sparkles",
      demo: true,
    }),
    statCard({
      label: "Upcoming deadlines",
      value: "—",
      hint: "Next 7 days",
      iconName: "circle-alert",
      demo: true,
    }),
  ]);

  const recent = el("section", { className: "panel" }, [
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
      emptyState({
        icon: "file-text",
        title: "No applications yet",
        text: "When you add applications in Phase 3, your latest activity will show here. Layout preview only — no invented statistics.",
        actionLabel: "Go to Applications",
        onAction: () => navigate("/applications"),
      }),
    ]),
  ]);

  const chartPanel = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [
      el("h2", { text: "Activity overview" }),
      el("span", { className: "badge badge--neutral", text: "Chart placeholder" }),
    ]),
    el("div", { className: "panel__body" }, [
      el("div", {
        className: "chart-placeholder",
        attrs: { role: "img", "aria-label": "Chart placeholder for application activity" },
        text: "Charts will render with Chart.js in Phase 5 once you have real local data.",
      }),
    ]),
  ]);

  const upcoming = el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [
      el("h2", { text: "Upcoming" }),
    ]),
    el("div", { className: "panel__body" }, [
      emptyState({
        icon: "calendar",
        title: "Nothing scheduled",
        text: "Interviews and deadlines from the Calendar module will appear in this list.",
        secondaryLabel: "Open Calendar",
        onSecondary: () => navigate("/calendar"),
      }),
    ]),
  ]);

  const grid = el("div", { className: "dashboard-grid" }, [recent, upcoming]);

  outlet.append(
    el("div", {
      className: "demo-banner",
    }, [
      icon("info"),
      el(
        "p",
        {
          text: "Phase 2 foundation: empty workspace with labeled placeholders. Statistics stay blank until you add your own data in later phases.",
        },
      ),
    ]),
    stats,
    grid,
    el("div", { className: "u-mt-4" }, [chartPanel]),
  );
}

export function renderDashboardActions(container, { navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: { click: () => navigate("/applications") },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add application"],
    ),
  );
}
