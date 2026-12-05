import { el, clear, setText } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getThemePreference, setThemePreference, getResolvedTheme } from "./theme.js";
import { on } from "./events.js";
import { showToast } from "../components/toast.js";
import { openModal } from "../components/modal.js";

/** @type {ReturnType<import('./router.js').createRouter> | null} */
let router = null;
/** @type {import('../data/storage/localStorageAdapter.js').createLocalStorageAdapter extends Function ? any : null} */
let storageAdapter = null;

function cycleTheme() {
  const order = ["light", "dark", "system"];
  const current = getThemePreference();
  const next = order[(order.indexOf(current) + 1) % order.length];
  return setThemePreference(next).then((pref) => {
    updateThemeButton();
    const labels = { light: "Light", dark: "Dark", system: "System" };
    showToast(`Theme set to ${labels[pref]}.`, { type: "success" });
  });
}

function updateThemeButton() {
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;
  clear(btn);
  const pref = getThemePreference();
  const resolved = getResolvedTheme();
  const name = pref === "system" ? "monitor" : resolved === "dark" ? "moon" : "sun";
  btn.append(icon(name));
  btn.setAttribute(
    "aria-label",
    `Theme: ${pref}. Click to change.`,
  );
  btn.title = `Theme: ${pref}`;
}

function setSidebarOpen(open) {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  const toggle = document.getElementById("menu-toggle");
  if (!sidebar || !overlay || !toggle) return;

  sidebar.classList.toggle("is-open", open);
  overlay.classList.toggle("is-visible", open);
  overlay.setAttribute("aria-hidden", open ? "false" : "true");
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  document.body.style.overflow = open && window.innerWidth < 1024 ? "hidden" : "";
}

function closeSidebarOnNav() {
  if (window.innerWidth < 1024) setSidebarOpen(false);
}

export function updateActiveNav(routeId) {
  document.querySelectorAll("[data-nav-id]").forEach((link) => {
    const active = link.getAttribute("data-nav-id") === routeId;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

export function updatePageHeader(route, params = {}) {
  const title = document.getElementById("page-title");
  const subtitle = document.getElementById("page-subtitle");
  const eyebrow = document.getElementById("page-eyebrow");
  const actions = document.getElementById("page-actions");

  const resolvedTitle =
    typeof route.resolveTitle === "function" ? route.resolveTitle(params) : route.title;
  const resolvedSubtitle =
    typeof route.resolveSubtitle === "function"
      ? route.resolveSubtitle(params)
      : route.subtitle || "";

  if (title) setText(title, resolvedTitle);
  if (subtitle) setText(subtitle, resolvedSubtitle);
  if (eyebrow) setText(eyebrow, route.eyebrow || "Career Tracker");
  if (actions) {
    clear(actions);
    if (typeof route.renderActions === "function") {
      route.renderActions(actions, {
        router,
        navigate: router?.navigate,
        openModal,
        showToast,
        adapter: storageAdapter,
        params,
        route,
      });
    }
  }
}

export function setPageTitle(text) {
  const title = document.getElementById("page-title");
  if (title) setText(title, text);
}

function buildNav(groups) {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  clear(nav);

  for (const group of groups) {
    const section = el("div", { className: "nav-group" }, [
      el("div", { className: "nav-group__label", text: group.label }),
    ]);
    for (const item of group.items) {
      const link = el(
        "a",
        {
          className: "nav-link",
          attrs: { href: `#/${item.path.replace(/^\//, "")}`, "data-nav-id": item.id },
          events: { click: closeSidebarOnNav },
        },
        [icon(item.icon), el("span", { text: item.title })],
      );
      section.append(link);
    }
    nav.append(section);
  }
}

export function initShell(appRouter, navGroups, adapter = null) {
  router = appRouter;
  storageAdapter = adapter;
  buildNav(navGroups);

  document.getElementById("menu-toggle")?.addEventListener("click", () => {
    const sidebar = document.getElementById("sidebar");
    setSidebarOpen(!sidebar?.classList.contains("is-open"));
  });

  document.getElementById("sidebar-overlay")?.addEventListener("click", () => {
    setSidebarOpen(false);
  });

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    cycleTheme().catch((err) => showToast(err.message, { type: "error" }));
  });

  document.getElementById("notify-btn")?.addEventListener("click", () => {
    showToast(
      "No push notifications in this browser build. Use Calendar follow-ups and .ics export for reminders.",
      { type: "info" },
    );
  });

  const search = document.getElementById("global-search");
  search?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const q = search.value.trim();
      const hash = q
        ? `#/applications?q=${encodeURIComponent(q)}`
        : "#/applications";
      window.location.hash = hash;
      closeSidebarOnNav();
      if (q) {
        showToast(`Searching applications for “${q}”.`, { type: "info" });
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      search?.focus();
    }
    if (event.key === "Escape") {
      const sidebar = document.getElementById("sidebar");
      if (sidebar?.classList.contains("is-open")) {
        setSidebarOpen(false);
      }
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth >= 1024) setSidebarOpen(false);
  });

  on("theme:changed", updateThemeButton);
  updateThemeButton();
}

export function getOutlet() {
  return document.getElementById("view-outlet");
}
