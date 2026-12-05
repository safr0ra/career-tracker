/** Lazy-load Chart.js ESM build from CDN (pinned) and register controllers/scales. */

let chartPromise = null;

export async function loadChartJs() {
  if (typeof window !== "undefined" && window.Chart?.__careerTrackerReady) {
    return window.Chart;
  }
  if (!chartPromise) {
    chartPromise = import("https://cdn.jsdelivr.net/npm/chart.js@4.4.7/+esm")
      .then((mod) => {
        const Chart = mod.Chart || mod.default;
        if (mod.registerables) {
          Chart.register(...mod.registerables);
        }
        Chart.__careerTrackerReady = true;
        if (typeof window !== "undefined") window.Chart = Chart;
        return Chart;
      })
      .catch((err) => {
        chartPromise = null;
        throw err;
      });
  }
  return chartPromise;
}

export function chartThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    text: read("--color-text", "#1c1924"),
    muted: read("--color-text-muted", "#5c5668"),
    border: read("--color-border-subtle", "#e8e5ef"),
    primary: read("--color-primary", "#6b5b95"),
    success: read("--color-success", "#2f6f4e"),
    warning: read("--color-warning", "#8a6d1d"),
    danger: read("--color-danger", "#9b3b3b"),
    info: read("--color-info", "#3d5a80"),
    palette: [
      read("--color-primary", "#6b5b95"),
      read("--color-info", "#3d5a80"),
      read("--color-warning", "#8a6d1d"),
      read("--color-success", "#2f6f4e"),
      read("--color-danger", "#9b3b3b"),
      read("--color-status-in-review-fg", "#5a4b82"),
      read("--color-status-applied-fg", "#3d5a80"),
      "#7a738c",
    ],
  };
}

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
