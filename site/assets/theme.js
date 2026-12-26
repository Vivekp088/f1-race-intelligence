/* One accessible Light/Dark switch shared by every public page.
   Preference is local only; no network calls, cookies, or account required. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.F1Theme = api;
  if (typeof document !== "undefined") api.init();
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const KEY = "f1-race-intelligence-theme";

  // The old version supported System. Migrate it once to its resolved theme.
  function choose(stored, systemDark) {
    const value = stored === "light" ? "light" :
      stored === "dark" ? "dark" :
      stored === "auto" ? (systemDark ? "dark" : "light") : "dark";
    return {value, resolved: value};
  }
  function read() {
    try { return localStorage.getItem(KEY); } catch (_) { return null; }
  }
  function persist(value) {
    try { localStorage.setItem(KEY, value); } catch (_) {}
  }
  function systemDark() {
    return typeof window === "undefined" || !window.matchMedia ||
      window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function apply(value) {
    const result = choose(value, systemDark());
    document.documentElement.dataset.theme = result.resolved;
    document.documentElement.dataset.themePreference = result.value;
    document.documentElement.style.colorScheme = result.resolved;
    const switchInput = document.getElementById("f1-theme-toggle");
    if (switchInput) {
      switchInput.checked = result.value === "light";
      switchInput.setAttribute("aria-checked", String(switchInput.checked));
    }
    const stateLabel = document.getElementById("f1-theme-state");
    if (stateLabel) stateLabel.textContent = result.value === "light" ? "Light" : "Dark";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", result.value === "light" ? "#f1f5f9" : "#0c1420");
    return result;
  }
  function createControls() {
    const nav = document.querySelector("#ri-top .ri-actions") || document.querySelector(".site-nav, .passport-nav, .standings-nav, .demo-nav");
    if (!nav || document.getElementById("f1-theme-toggle")) return;
    const control = document.createElement("label");
    control.className = "f1-theme-control";
    control.setAttribute("for", "f1-theme-toggle");
    const text = document.createElement("span");
    text.className = "f1-theme-label";
    text.textContent = "THEME";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = "f1-theme-toggle";
    input.className = "f1-theme-input";
    input.setAttribute("role", "switch");
    input.setAttribute("aria-label", "Light theme");
    const track = document.createElement("span");
    track.className = "f1-theme-track";
    track.setAttribute("aria-hidden", "true");
    const moon = document.createElement("span");
    moon.className = "f1-theme-moon";
    moon.textContent = "☾";
    const sun = document.createElement("span");
    sun.className = "f1-theme-sun";
    sun.textContent = "☼";
    const thumb = document.createElement("span");
    thumb.className = "f1-theme-thumb";
    track.append(moon, sun, thumb);
    const value = document.createElement("span");
    value.id = "f1-theme-state";
    value.className = "f1-theme-state";
    control.append(text, input, track, value);
    input.addEventListener("change", () => {
      const next = input.checked ? "light" : "dark";
      persist(next);
      apply(next);
    });
    nav.append(control);
    apply(read());
  }
  function init() {
    apply(read());
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", createControls);
    else createControls();
  }
  return {choose, init};
});
