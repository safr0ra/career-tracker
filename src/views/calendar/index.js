import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { openModal } from "../../components/modal.js";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function startOfMonthGrid(year, month) {
  // Monday-first grid
  const first = new Date(year, month, 1);
  let day = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - day);
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(d);
  }
  return cells;
}

export function renderCalendar(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  let cursor = new Date();
  cursor = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  let selected = new Date();

  const monthLabel = el("div", { className: "calendar__month" });
  const grid = el("div", {
    className: "calendar__grid",
    attrs: { role: "grid", "aria-label": "Month calendar" },
  });
  const dayPanel = el("div", { className: "panel__body" });

  function formatMonth(date) {
    return date.toLocaleString("en-US", { month: "long", year: "numeric" });
  }

  function renderDayList() {
    clear(dayPanel);
    dayPanel.append(
      el("h3", {
        className: "u-font-display",
        text: selected.toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
        }),
      }),
      emptyState({
        icon: "calendar",
        title: "No events this day",
        text: "Interviews, deadlines, and follow-ups will list here once Calendar CRUD is available in Phase 4.",
      }),
    );
  }

  function paint() {
    monthLabel.textContent = formatMonth(cursor);
    clear(grid);
    DOW.forEach((d) => grid.append(el("div", { className: "calendar__dow", text: d })));

    const cells = startOfMonthGrid(cursor.getFullYear(), cursor.getMonth());
    const today = new Date();
    cells.forEach((date) => {
      const inMonth = date.getMonth() === cursor.getMonth();
      const isToday =
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();
      const isSelected =
        date.getFullYear() === selected.getFullYear() &&
        date.getMonth() === selected.getMonth() &&
        date.getDate() === selected.getDate();

      const btn = el(
        "button",
        {
          className: [
            "calendar__day",
            inMonth ? "" : "is-outside",
            isToday ? "is-today" : "",
            isSelected ? "is-selected" : "",
          ]
            .filter(Boolean)
            .join(" "),
          attrs: {
            type: "button",
            role: "gridcell",
            "aria-label": date.toDateString(),
            "aria-selected": isSelected ? "true" : "false",
          },
          events: {
            click: () => {
              selected = new Date(date);
              if (date.getMonth() !== cursor.getMonth()) {
                cursor = new Date(date.getFullYear(), date.getMonth(), 1);
              }
              paint();
            },
          },
        },
        [el("span", { className: "calendar__day-num", text: String(date.getDate()) })],
      );
      grid.append(btn);
    });
    renderDayList();
  }

  const nav = el("div", { className: "calendar__nav" }, [
    el(
      "button",
      {
        className: "btn btn--icon btn--secondary",
        attrs: { type: "button", "aria-label": "Previous month" },
        events: {
          click: () => {
            cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
            paint();
          },
        },
      },
      [icon("chevron-left")],
    ),
    monthLabel,
    el("div", { className: "u-flex u-gap-2" }, [
      el(
        "button",
        {
          className: "btn btn--secondary btn--sm",
          attrs: { type: "button" },
          events: {
            click: () => {
              const now = new Date();
              cursor = new Date(now.getFullYear(), now.getMonth(), 1);
              selected = now;
              paint();
            },
          },
          text: "Today",
        },
      ),
      el(
        "button",
        {
          className: "btn btn--icon btn--secondary",
          attrs: { type: "button", "aria-label": "Next month" },
          events: {
            click: () => {
              cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
              paint();
            },
          },
        },
        [icon("chevron-right")],
      ),
    ]),
  ]);

  const monthPanel = el("section", { className: "panel" }, [
    el("div", { className: "panel__body" }, [nav, grid]),
  ]);

  const side = el("aside", { className: "panel" }, [
    el("div", { className: "panel__header" }, [el("h2", { text: "Day details" })]),
    dayPanel,
  ]);

  paint();

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Month navigation works now. Event CRUD and Dashboard wiring arrive in Phase 4.",
      }),
    ]),
    el("div", { className: "calendar" }, [monthPanel, side]),
  );
}

export function renderCalendarActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openModal({
              title: "Add event",
              body: "Interview and deadline scheduling will be implemented in Phase 4.",
              confirmLabel: "Got it",
              cancelLabel: "Close",
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add event"],
    ),
  );
}
