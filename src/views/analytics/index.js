import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";

function chartCard(title, description) {
  return el("section", { className: "panel" }, [
    el("div", { className: "panel__header" }, [
      el("h2", { text: title }),
      el("span", { className: "badge badge--neutral", text: "Placeholder" }),
    ]),
    el("div", { className: "panel__body" }, [
      el("p", { className: "u-text-sm u-text-muted u-mb-4", text: description }),
      el("div", {
        className: "chart-placeholder",
        attrs: { role: "img", "aria-label": `${title} chart placeholder` },
        text: "Chart.js visualization will appear here when analytics data is available.",
      }),
      el("p", {
        className: "u-text-xs u-text-muted u-mt-4",
        text: "Accessible alternative: a summary table will accompany each chart in Phase 5.",
      }),
    ]),
  ]);
}

export function renderAnalytics(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const stats = el(
    "div",
    { className: "stat-grid u-mb-4" },
    [
      ["Conversion", "—", "Applied → interview"],
      ["Offer rate", "—", "Interview → offer"],
      ["Active pipeline", "—", "Non-terminal statuses"],
      ["This month", "—", "Applications created"],
    ].map(([label, value, hint]) =>
      el("article", { className: "stat-card" }, [
        el("span", { className: "stat-card__demo", text: "Empty" }),
        el("div", { className: "stat-card__label", text: label }),
        el("div", { className: "stat-card__value", text: value }),
        el("div", { className: "stat-card__hint", text: hint }),
      ]),
    ),
  );

  const charts = el("div", { className: "dashboard-grid" }, [
    chartCard(
      "Status distribution",
      "Share of applications in each recruitment stage. Values stay blank until you add local data.",
    ),
    chartCard(
      "Applications over time",
      "Created or applied volume by week. No sample metrics are shown as real user statistics.",
    ),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Analytics layout only in Phase 2. Calculations and Chart.js wiring are Phase 5.",
      }),
    ]),
    stats,
    charts,
    el("div", { className: "panel u-mt-4" }, [
      el("div", { className: "panel__body" }, [
        emptyState({
          icon: "chart-column",
          title: "No analytics to show",
          text: "Once applications exist in LocalStorage, conversion metrics and charts will populate automatically.",
        }),
      ]),
    ]),
  );
}

export function renderAnalyticsActions() {
  // no primary create action
}
