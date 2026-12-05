import { bootstrapStorage } from "./data/storage/migrate.js";
import { initTheme } from "./app/theme.js";
import { initPreferences } from "./app/preferencesStore.js";
import { createRouter } from "./app/router.js";
import { initShell, updateActiveNav, updatePageHeader, getOutlet, setPageTitle } from "./app/shell.js";
import { createApplicationsRepo } from "./data/repositories/applicationsRepo.js";
import { createCompaniesRepo } from "./data/repositories/companiesRepo.js";
import { createContactsRepo } from "./data/repositories/contactsRepo.js";
import { contactDisplayName } from "./domain/entities.js";
import { initToast } from "./components/toast.js";
import { initModal } from "./components/modal.js";
import { clear } from "./lib/dom.js";

import { renderDashboard, renderDashboardActions } from "./views/dashboard/index.js";
import { renderApplications, renderApplicationsActions } from "./views/applications/index.js";
import { renderKanban, renderKanbanActions } from "./views/kanban/index.js";
import { renderCompanies, renderCompaniesActions } from "./views/companies/index.js";
import { renderContacts, renderContactsActions } from "./views/contacts/index.js";
import { renderCalendar, renderCalendarActions } from "./views/calendar/index.js";
import { renderAnalytics, renderAnalyticsActions } from "./views/analytics/index.js";
import { renderSettings, renderSettingsActions } from "./views/settings/index.js";

const routes = [
  {
    id: "dashboard",
    path: "/dashboard",
    title: "Dashboard",
    eyebrow: "Overview",
    subtitle: "Snapshot of your job search workspace.",
    icon: "layout-dashboard",
    group: "main",
    render: renderDashboard,
    renderActions: renderDashboardActions,
  },
  {
    id: "applications",
    path: "/applications",
    title: "Applications",
    eyebrow: "Pipeline",
    subtitle: "Track jobs and internships from wishlist to offer.",
    icon: "briefcase",
    group: "main",
    render: renderApplications,
    renderActions: renderApplicationsActions,
  },
  {
    id: "application-detail",
    path: "/applications/:id",
    title: "Application",
    eyebrow: "Pipeline",
    subtitle: "Application details and status.",
    nav: false,
    resolveTitle: () => "Application",
    render: async (ctx) => {
      await renderApplications(ctx);
      try {
        const app = await createApplicationsRepo(ctx.adapter).getById(ctx.params.id);
        if (app) setPageTitle(app.title);
      } catch {
        /* detail view handles errors */
      }
    },
    renderActions: renderApplicationsActions,
  },
  {
    id: "kanban",
    path: "/kanban",
    title: "Kanban Board",
    eyebrow: "Pipeline",
    subtitle: "Move applications across recruitment statuses.",
    icon: "columns3",
    group: "main",
    render: renderKanban,
    renderActions: renderKanbanActions,
  },
  {
    id: "companies",
    path: "/companies",
    title: "Companies",
    eyebrow: "Network",
    subtitle: "Organize target employers and related notes.",
    icon: "building2",
    group: "network",
    render: renderCompanies,
    renderActions: renderCompaniesActions,
  },
  {
    id: "company-detail",
    path: "/companies/:id",
    title: "Company",
    eyebrow: "Network",
    subtitle: "Company profile, applications, and contacts.",
    nav: false,
    resolveTitle: () => "Company",
    render: async (ctx) => {
      await renderCompanies(ctx);
      try {
        const company = await createCompaniesRepo(ctx.adapter).getById(ctx.params.id);
        if (company) setPageTitle(company.name);
      } catch {
        /* detail view handles errors */
      }
    },
    renderActions: renderCompaniesActions,
  },
  {
    id: "contacts",
    path: "/contacts",
    title: "Contacts",
    eyebrow: "Network",
    subtitle: "Keep recruiter and hiring-manager details local.",
    icon: "users",
    group: "network",
    render: renderContacts,
    renderActions: renderContactsActions,
  },
  {
    id: "contact-detail",
    path: "/contacts/:id",
    title: "Contact",
    eyebrow: "Network",
    subtitle: "Contact details and communication history.",
    nav: false,
    resolveTitle: () => "Contact",
    render: async (ctx) => {
      await renderContacts(ctx);
      try {
        const contact = await createContactsRepo(ctx.adapter).getById(ctx.params.id);
        if (contact) setPageTitle(contactDisplayName(contact));
      } catch {
        /* detail view handles errors */
      }
    },
    renderActions: renderContactsActions,
  },
  {
    id: "calendar",
    path: "/calendar",
    title: "Calendar",
    eyebrow: "Schedule",
    subtitle: "Interviews, deadlines, and follow-ups.",
    icon: "calendar",
    group: "insights",
    render: renderCalendar,
    renderActions: renderCalendarActions,
  },
  {
    id: "analytics",
    path: "/analytics",
    title: "Analytics",
    eyebrow: "Insights",
    subtitle: "Charts and conversion metrics for your search.",
    icon: "chart-column",
    group: "insights",
    render: renderAnalytics,
    renderActions: renderAnalyticsActions,
  },
  {
    id: "settings",
    path: "/settings",
    title: "Settings",
    eyebrow: "Preferences",
    subtitle: "Appearance, privacy notes, and data controls.",
    icon: "settings",
    group: "system",
    render: renderSettings,
    renderActions: renderSettingsActions,
  },
  {
    id: "not-found",
    path: "/404",
    title: "Not found",
    eyebrow: "Error",
    subtitle: "That page is not part of Career Tracker.",
    nav: false,
    render: ({ outlet, navigate }) => {
      clear(outlet);
      const wrap = document.createElement("div");
      wrap.className = "panel";
      const body = document.createElement("div");
      body.className = "panel__body empty-state";
      const title = document.createElement("h3");
      title.className = "empty-state__title";
      title.textContent = "Page not found";
      const text = document.createElement("p");
      text.className = "empty-state__text";
      text.textContent = "Use the sidebar to open a module, or return to the dashboard.";
      const actions = document.createElement("div");
      actions.className = "empty-state__actions";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn--primary";
      btn.textContent = "Go to Dashboard";
      btn.addEventListener("click", () => navigate("/dashboard"));
      actions.append(btn);
      body.append(title, text, actions);
      wrap.append(body);
      outlet.append(wrap);
    },
  },
];

const navGroups = [
  {
    label: "Main",
    items: routes.filter((r) => r.group === "main"),
  },
  {
    label: "Network",
    items: routes.filter((r) => r.group === "network"),
  },
  {
    label: "Insights",
    items: routes.filter((r) => r.group === "insights"),
  },
  {
    label: "System",
    items: routes.filter((r) => r.group === "system"),
  },
];

async function boot() {
  initToast();
  initModal();

  const { adapter, meta } = await bootstrapStorage();
  await initTheme(adapter, meta);
  await initPreferences(adapter, meta);

  const router = createRouter(routes, {
    onChange: async (route, params, query = {}) => {
      const navId =
        route.id === "application-detail"
          ? "applications"
          : route.id === "company-detail"
            ? "companies"
            : route.id === "contact-detail"
              ? "contacts"
              : route.id;
      updateActiveNav(navId);
      updatePageHeader(route, params);
      const outlet = getOutlet();
      if (!outlet) return;
      clear(outlet);
      outlet.classList.remove("view-outlet");
      // force reflow for enter animation
      void outlet.offsetWidth;
      outlet.classList.add("view-outlet");
      await route.render({
        outlet,
        params,
        query,
        navigate: router.navigate,
        adapter,
      });
    },
  });

  initShell(router, navGroups, adapter);
  router.start();
}

boot().catch((err) => {
  console.error(err);
  const outlet = document.getElementById("view-outlet");
  if (outlet) {
    outlet.textContent = "Career Tracker failed to start. Check the browser console for details.";
  }
});
