import { emit } from "./events.js";

/**
 * @typedef {{
 *   id: string,
 *   path: string,
 *   title: string,
 *   eyebrow?: string,
 *   subtitle?: string,
 *   group?: string,
 *   icon?: string,
 *   render: (ctx: { outlet: HTMLElement, params: Record<string,string>, navigate: Function }) => void | Promise<void>
 * }} Route
 */

/** @type {Route[]} */
let routes = [];
/** @type {(route: Route, params: Record<string,string>) => void} */
let onChange = () => {};

function normalizeHash(hash) {
  let value = (hash || "").replace(/^#/, "");
  if (!value.startsWith("/")) value = `/${value}`;
  if (value === "/") return "/dashboard";
  // Strip query string for route matching; query is parsed separately.
  const pathOnly = value.split("?")[0];
  return pathOnly.replace(/\/+$/, "") || "/dashboard";
}

function parseQuery(hash) {
  const value = (hash || "").replace(/^#/, "");
  const qIndex = value.indexOf("?");
  if (qIndex === -1) return {};
  const search = value.slice(qIndex + 1);
  const query = {};
  new URLSearchParams(search).forEach((v, k) => {
    query[k] = v;
  });
  return query;
}

function matchRoute(pathname) {
  for (const route of routes) {
    const keys = [];
    const pattern = route.path.replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    });
    const re = new RegExp(`^${pattern}$`);
    const match = pathname.match(re);
    if (!match) continue;
    const params = {};
    keys.forEach((key, i) => {
      params[key] = decodeURIComponent(match[i + 1]);
    });
    return { route, params };
  }
  return null;
}

export function createRouter(routeList, handlers = {}) {
  routes = routeList;
  onChange = handlers.onChange || (() => {});

  function navigate(path, { replace = false } = {}) {
    const next = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
    if (replace) location.replace(next);
    else location.hash = next;
  }

  function current() {
    const pathname = normalizeHash(location.hash);
    const query = parseQuery(location.hash);
    const matched = matchRoute(pathname) || {
      route: routes.find((r) => r.id === "not-found") || routes[0],
      params: {},
    };
    return { ...matched, query };
  }

  function handle() {
    const { route, params, query } = current();
    document.title = `${route.title} · Career Tracker`;
    onChange(route, params, query);
    emit("route:changed", { route, params, query });
  }

  window.addEventListener("hashchange", handle);

  return {
    navigate,
    current,
    start() {
      if (!location.hash || location.hash === "#") {
        navigate("/dashboard", { replace: true });
      } else {
        handle();
      }
    },
    routes: () => routes.filter((r) => r.nav !== false),
  };
}
