import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createEventsRepo } from "../../data/repositories/eventsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import { on } from "../../app/events.js";
import {
  RANGE_PRESETS,
  filterApplicationsForAnalytics,
  computeAnalyticsMetrics,
  formatMetricValue,
  buildStatusDistribution,
  buildConversionFunnel,
  buildActivitySeries,
  buildMonthlyTrends,
  buildByCountry,
  buildByIndustry,
  buildByWorkMode,
  buildByType,
  buildResponseRateByCountry,
} from "../../domain/analytics.js";
import { APPLICATION_TYPES, WORK_MODES, workModeLabel, typeLabel } from "../../domain/statuses.js";
import { loadChartJs, chartThemeColors, prefersReducedMotion } from "../../lib/chartLoader.js";
import { debounce } from "../../lib/debounce.js";

const KPI_DEFS = [
  { key: "total", label: "Total applications", hint: "All applications in the current filters" },
  { key: "submitted", label: "Submitted", hint: "Excludes Wishlist; uses submitted milestone or non-wishlist status" },
  { key: "responses", label: "Responses received", hint: "responseAt milestone or in-review / interview / offer / rejected" },
  { key: "responseRate", label: "Response rate", hint: "Responses ÷ submitted" },
  { key: "interviewRate", label: "Interview rate", hint: "Interviews ÷ submitted" },
  { key: "offerRate", label: "Offer rate", hint: "Offers ÷ submitted" },
  { key: "rejectionRate", label: "Rejection rate", hint: "Rejections ÷ submitted" },
  { key: "pending", label: "Pending", hint: "Applied + In review + Interview" },
  { key: "averageResponseDays", label: "Avg. response time", hint: "Only records with both submittedAt and responseAt" },
  { key: "completedFollowUps", label: "Completed follow-ups", hint: "Completed follow-up calendar events" },
  { key: "overdueFollowUps", label: "Overdue follow-ups", hint: "Open past-due follow-ups" },
];

function handleError(err) {
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 6000 });
    return;
  }
  showToast(err.message || "Could not load analytics.", { type: "error" });
}

function destroyCharts(charts) {
  charts.forEach((c) => {
    try {
      c.destroy();
    } catch {
      /* ignore */
    }
  });
  charts.length = 0;
}

function dataTable(headers, rows) {
  if (!rows.length) {
    return el("p", { className: "u-text-sm u-text-muted", text: "No rows for the current filters." });
  }
  return el("div", { className: "table-wrap analytics-table-wrap" }, [
    el("table", { className: "table analytics-table", attrs: { "aria-label": "Chart data table" } }, [
      el("thead", {}, [
        el(
          "tr",
          {},
          headers.map((h) => el("th", { text: h })),
        ),
      ]),
      el(
        "tbody",
        {},
        rows.map((row) =>
          el(
            "tr",
            {},
            row.map((cell) => el("td", { text: String(cell) })),
          ),
        ),
      ),
    ]),
  ]);
}

function chartPanel({ title, description, canvasId, table }) {
  return el("section", { className: "panel analytics-chart-panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: title })]),
    el("div", { className: "panel__body" }, [
      el("p", { className: "u-text-sm u-text-muted u-mb-4", text: description }),
      el("div", { className: "chart-frame" }, [
        el("canvas", {
          attrs: { id: canvasId, role: "img", "aria-label": title },
        }),
      ]),
      el("details", { className: "analytics-alt u-mt-4" }, [
        el("summary", { text: "Data table alternative" }),
        table,
      ]),
    ]),
  ]);
}

export async function renderAnalytics(ctx) {
  const { outlet, adapter } = ctx;
  clear(outlet);

  let applications = [];
  let companies = [];
  let events = [];
  try {
    [applications, companies, events] = await Promise.all([
      createApplicationsRepo(adapter).list(),
      createCompaniesRepo(adapter).list(),
      createEventsRepo(adapter).list(),
    ]);
  } catch (err) {
    handleError(err);
    return;
  }

  const companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));
  const charts = [];
  let Chart = null;
  try {
    Chart = await loadChartJs();
  } catch {
    showToast("Chart.js could not be loaded. Tables still work offline.", { type: "error" });
  }

  const filters = {
    range: "all",
    customFrom: "",
    customTo: "",
    country: "",
    company: "",
    industry: "",
    workMode: "",
    type: "",
  };

  const kpiHost = el("div", { className: "stat-grid stat-grid--metrics analytics-kpis" });
  const chartsHost = el("div", { className: "analytics-charts" });
  const emptyHost = el("div");
  const rangeLabel = el("div", { className: "u-text-sm u-text-muted", attrs: { "aria-live": "polite" } });

  const rangeSelect = el(
    "select",
    { className: "select", attrs: { "aria-label": "Date range" } },
    RANGE_PRESETS.map((p) => el("option", { text: p.label, attrs: { value: p.id } })),
  );
  const customFrom = el("input", {
    className: "input",
    attrs: { type: "date", "aria-label": "From date", style: "width:auto;min-height:2.5rem;" },
  });
  const customTo = el("input", {
    className: "input",
    attrs: { type: "date", "aria-label": "To date", style: "width:auto;min-height:2.5rem;" },
  });
  const customWrap = el("div", { className: "toolbar__filters", attrs: { hidden: "true" } }, [
    customFrom,
    customTo,
  ]);

  const countryInput = el("input", {
    className: "input",
    attrs: { type: "text", placeholder: "Country", "aria-label": "Filter by country", style: "width:auto;min-width:8rem;min-height:2.5rem;" },
  });
  const companyInput = el("input", {
    className: "input",
    attrs: { type: "text", placeholder: "Company", "aria-label": "Filter by company", style: "width:auto;min-width:8rem;min-height:2.5rem;" },
  });
  const industryInput = el("input", {
    className: "input",
    attrs: { type: "text", placeholder: "Industry", "aria-label": "Filter by industry", style: "width:auto;min-width:8rem;min-height:2.5rem;" },
  });
  const workModeSelect = el(
    "select",
    { className: "select", attrs: { "aria-label": "Filter by work mode", style: "width:auto;min-width:9rem;min-height:2.5rem;" } },
    [{ id: "", label: "All work modes" }, ...WORK_MODES].map((o) =>
      el("option", { text: o.label, attrs: { value: o.id } }),
    ),
  );
  const typeSelect = el(
    "select",
    { className: "select", attrs: { "aria-label": "Filter by employment type", style: "width:auto;min-width:9rem;min-height:2.5rem;" } },
    [{ id: "", label: "All types" }, ...APPLICATION_TYPES].map((o) =>
      el("option", { text: o.label, attrs: { value: o.id } }),
    ),
  );

  function syncFiltersFromControls() {
    filters.range = rangeSelect.value;
    filters.customFrom = customFrom.value;
    filters.customTo = customTo.value;
    filters.country = countryInput.value;
    filters.company = companyInput.value;
    filters.industry = industryInput.value;
    filters.workMode = workModeSelect.value;
    filters.type = typeSelect.value;
    customWrap.hidden = filters.range !== "custom";
  }

  function resetFilters() {
    rangeSelect.value = "all";
    customFrom.value = "";
    customTo.value = "";
    countryInput.value = "";
    companyInput.value = "";
    industryInput.value = "";
    workModeSelect.value = "";
    typeSelect.value = "";
    paint();
  }

  function makeChart(canvas, config) {
    if (!Chart || !canvas) return null;
    const colors = chartThemeColors();
    const reduced = prefersReducedMotion();
    const chart = new Chart(canvas, {
      ...config,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced ? false : undefined,
        plugins: {
          legend: {
            labels: { color: colors.text },
          },
          tooltip: { enabled: true },
          ...(config.options?.plugins || {}),
        },
        scales: config.options?.scales
          ? Object.fromEntries(
              Object.entries(config.options.scales).map(([key, scale]) => [
                key,
                {
                  ...scale,
                  ticks: { ...(scale.ticks || {}), color: colors.muted },
                  grid: { ...(scale.grid || {}), color: colors.border },
                },
              ]),
            )
          : undefined,
        ...config.options,
      },
    });
    charts.push(chart);
    return chart;
  }

  function paint() {
    syncFiltersFromControls();
    destroyCharts(charts);

    const filtered = filterApplicationsForAnalytics(applications, {
      ...filters,
      companiesById,
    });
    const metrics = computeAnalyticsMetrics(filtered, { events });

    const rangeText =
      filters.range === "custom"
        ? `Custom ${filters.customFrom || "…"} → ${filters.customTo || "…"}`
        : RANGE_PRESETS.find((p) => p.id === filters.range)?.label || "All time";
    rangeLabel.textContent = `${filtered.length} application${filtered.length === 1 ? "" : "s"} · ${rangeText}`;

    clear(kpiHost);
    KPI_DEFS.forEach((def) => {
      kpiHost.append(
        el("article", { className: "stat-card", attrs: { title: def.hint } }, [
          el("div", { className: "stat-card__label", text: def.label }),
          el("div", { className: "stat-card__value", text: formatMetricValue(def.key, metrics) }),
          el("div", { className: "stat-card__hint", text: def.hint }),
        ]),
      );
    });

    clear(emptyHost);
    clear(chartsHost);

    if (!applications.length) {
      emptyHost.append(
        el("div", { className: "panel" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "chart-column",
              title: "No analytics to show",
              text: "Add applications in this browser to populate metrics and charts. Nothing here is invented sample data.",
            }),
          ]),
        ]),
      );
      return;
    }

    if (!filtered.length) {
      emptyHost.append(
        el("div", { className: "panel" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "search",
              title: "No applications match these filters",
              text: "Reset filters or widen the date range.",
              actionLabel: "Reset filters",
              onAction: resetFilters,
            }),
          ]),
        ]),
      );
      return;
    }

    const colors = chartThemeColors();
    const status = buildStatusDistribution(filtered);
    const funnel = buildConversionFunnel(filtered);
    const activity = buildActivitySeries(filtered);
    const monthly = buildMonthlyTrends(filtered);
    const byCountry = buildByCountry(filtered);
    const byIndustry = buildByIndustry(filtered, companiesById);
    const byWork = buildByWorkMode(filtered);
    const byType = buildByType(filtered);
    const responseByCountry = buildResponseRateByCountry(filtered);

    const panels = [
      {
        title: "Application activity over time",
        description: "Applications created and applied counts by week (local dates).",
        id: "chart-activity",
        table: dataTable(
          ["Week", "Created", "Applied"],
          activity.rows.map((r) => [r.label, r.created, r.applied]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "line",
            data: {
              labels: activity.labels,
              datasets: [
                {
                  label: "Created",
                  data: activity.created,
                  borderColor: colors.primary,
                  backgroundColor: colors.primary,
                  tension: 0.25,
                },
                {
                  label: "Applied",
                  data: activity.applied,
                  borderColor: colors.info,
                  backgroundColor: colors.info,
                  tension: 0.25,
                },
              ],
            },
            options: { scales: { x: {}, y: { beginAtZero: true, ticks: { precision: 0 } } } },
          }),
      },
      {
        title: "Status distribution",
        description: "Share of applications in each recruitment stage (current status).",
        id: "chart-status",
        table: dataTable(
          ["Status", "Count"],
          status.rows.map((r) => [r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "doughnut",
            data: {
              labels: status.labels,
              datasets: [{ data: status.values, backgroundColor: colors.palette }],
            },
          }),
      },
      {
        title: "Recruitment conversion funnel",
        description: "Each stage counts unique applications that reached that milestone (or status fallback).",
        id: "chart-funnel",
        table: dataTable(
          ["Stage", "Count"],
          funnel.rows.map((r) => [r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "bar",
            data: {
              labels: funnel.labels,
              datasets: [
                {
                  label: "Applications",
                  data: funnel.values,
                  backgroundColor: colors.palette,
                },
              ],
            },
            options: {
              indexAxis: "y",
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: {} },
            },
          }),
      },
      {
        title: "Applications by country",
        description: "Counts by country field on applications.",
        id: "chart-country",
        table: dataTable(
          ["Country", "Count"],
          byCountry.rows.map((r) => [r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "bar",
            data: {
              labels: byCountry.labels,
              datasets: [{ label: "Applications", data: byCountry.values, backgroundColor: colors.info }],
            },
            options: {
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: {} },
            },
          }),
      },
      {
        title: "Applications by industry",
        description: "Uses linked company industry when available.",
        id: "chart-industry",
        table: dataTable(
          ["Industry", "Count"],
          byIndustry.rows.map((r) => [r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "bar",
            data: {
              labels: byIndustry.labels,
              datasets: [{ label: "Applications", data: byIndustry.values, backgroundColor: colors.primary }],
            },
            options: {
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: {} },
            },
          }),
      },
      {
        title: "Applications by work mode",
        description: "Remote, hybrid, onsite, or unknown.",
        id: "chart-workmode",
        table: dataTable(
          ["Work mode", "Count"],
          byWork.rows.map((r) => [workModeLabel(r.label) || r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "pie",
            data: {
              labels: byWork.labels.map((l) => workModeLabel(l) || l),
              datasets: [{ data: byWork.values, backgroundColor: colors.palette }],
            },
          }),
      },
      {
        title: "Applications by employment type",
        description: "Job, internship, freelance, or other.",
        id: "chart-type",
        table: dataTable(
          ["Type", "Count"],
          byType.rows.map((r) => [typeLabel(r.label) || r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "doughnut",
            data: {
              labels: byType.labels.map((l) => typeLabel(l) || l),
              datasets: [{ data: byType.values, backgroundColor: colors.palette }],
            },
          }),
      },
      {
        title: "Response rates by country",
        description: "Responses ÷ submitted within each country (countries with zero submitted omitted).",
        id: "chart-response-country",
        table: dataTable(
          ["Country", "Response rate", "Submitted", "Responses"],
          responseByCountry.rows.map((r) => [r.label, r.value, r.submitted, r.responses]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "bar",
            data: {
              labels: responseByCountry.labels,
              datasets: [
                {
                  label: "Response rate %",
                  data: responseByCountry.values,
                  backgroundColor: colors.success,
                },
              ],
            },
            options: {
              plugins: { legend: { display: false } },
              scales: {
                y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } },
                x: {},
              },
            },
          }),
      },
      {
        title: "Monthly application trends",
        description: "Applications by activity month (appliedAt, else created date).",
        id: "chart-monthly",
        table: dataTable(
          ["Month", "Count"],
          monthly.rows.map((r) => [r.label, r.value]),
        ),
        build: (canvas) =>
          makeChart(canvas, {
            type: "line",
            data: {
              labels: monthly.labels,
              datasets: [
                {
                  label: "Applications",
                  data: monthly.values,
                  borderColor: colors.warning,
                  backgroundColor: colors.warning,
                  tension: 0.25,
                  fill: false,
                },
              ],
            },
            options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: {} } },
          }),
      },
    ];

    panels.forEach((panel) => {
      const node = chartPanel({
        title: panel.title,
        description: panel.description,
        canvasId: panel.id,
        table: panel.table,
      });
      chartsHost.append(node);
    });

    // Build charts after canvases are in the DOM
    requestAnimationFrame(() => {
      panels.forEach((panel) => {
        const canvas = document.getElementById(panel.id);
        if (canvas) panel.build(canvas);
      });
    });
  }

  const paintDebounced = debounce(paint, 220);
  rangeSelect.addEventListener("change", paint);
  customFrom.addEventListener("change", paint);
  customTo.addEventListener("change", paint);
  countryInput.addEventListener("input", paintDebounced);
  companyInput.addEventListener("input", paintDebounced);
  industryInput.addEventListener("input", paintDebounced);
  workModeSelect.addEventListener("change", paint);
  typeSelect.addEventListener("change", paint);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Metrics use your LocalStorage data only. Wishlist is excluded from submitted rates. Average response time needs both submitted and response milestone dates — missing history is never invented.",
      }),
    ]),
    el("div", { className: "toolbar toolbar--stack analytics-filters print-hide" }, [
      el("div", { className: "toolbar__filters" }, [
        rangeSelect,
        customWrap,
        countryInput,
        companyInput,
        industryInput,
        workModeSelect,
        typeSelect,
        el("button", {
          className: "btn btn--secondary",
          attrs: { type: "button" },
          events: { click: resetFilters },
          text: "Reset filters",
        }),
      ]),
    ]),
    rangeLabel,
    el("div", { className: "u-mt-4" }, [kpiHost]),
    emptyHost,
    chartsHost,
    el("section", { className: "panel u-mt-4 analytics-legend" }, [
      el("div", { className: "panel__header" }, [el("h2", { text: "How metrics are calculated" })]),
      el("div", { className: "panel__body u-text-sm" }, [
        el("ul", { className: "analytics-rules" }, [
          el("li", { text: "Submitted excludes Wishlist; prefers milestones.submittedAt, else non-wishlist status / appliedAt." }),
          el("li", { text: "Responses / interviews / offers use milestone timestamps when present; otherwise current status." }),
          el("li", { text: "Rates use submitted as the denominator; if submitted is 0 the UI shows — (no division by zero)." }),
          el("li", { text: "Average response time only includes rows with both submittedAt and responseAt." }),
          el("li", { text: "Funnel stages count each application at most once per stage." }),
          el("li", { text: "Print report omits contact emails and phone numbers." }),
        ]),
      ]),
    ]),
  );

  paint();

  on("app:data-changed", async (detail) => {
    if (!outlet.isConnected) return;
    if (!detail || ["applications", "companies", "events", "contacts"].includes(detail.entity)) {
      try {
        applications = await createApplicationsRepo(adapter).list();
        companies = await createCompaniesRepo(adapter).list();
        events = await createEventsRepo(adapter).list();
        Object.keys(companiesById).forEach((k) => delete companiesById[k]);
        companies.forEach((c) => {
          companiesById[c.id] = c;
        });
        paint();
      } catch (err) {
        handleError(err);
      }
    }
  });

  on("theme:changed", () => {
    if (outlet.isConnected) paint();
  });
}

export function renderAnalyticsActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--secondary print-hide",
        attrs: { type: "button" },
        events: {
          click: () => {
            document.body.classList.add("print-analytics");
            window.print();
            setTimeout(() => document.body.classList.remove("print-analytics"), 500);
          },
        },
      },
      [icon("download", { className: "icon icon--sm" }), "Print report"],
    ),
  );
}
