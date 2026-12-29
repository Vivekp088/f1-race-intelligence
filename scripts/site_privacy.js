(function () {
  if (location.hostname !== "vivekp088.github.io" || !location.pathname.startsWith("/f1-race-intelligence/")) return;
  const key = "vp-analytics-consent-f1-v3";
  function read() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  // Only measure navigations that started with consent. A new opt-in applies
  // to the next load, so buffered entries never include a pre-consent period.
  let endVitals = () => {};
  if (read() === "yes" && !document.hidden && !document.prerendering &&
      typeof PerformanceObserver === "function") {
    endVitals = observeVitals();
  }

  function observeVitals() {
    const observers = [];
    const interactions = new Map();
    let stopped = false, lcp, cls, sum = 0, first = 0, last = 0;
    let lastInteraction = Infinity;
    function watch(type, consume, options = {}) {
      if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return false;
      try {
        const observer = new PerformanceObserver(list => {
          if (!stopped) consume(list.getEntries());
        });
        observer.observe({type, buffered: true, ...options});
        observers.push({observer, consume});
        return true;
      } catch { return false; }
    }
    watch("largest-contentful-paint", entries => {
      for (const e of entries) if (e.startTime < lastInteraction) lcp = e.startTime;
    });
    if (watch("layout-shift", entries => {
      for (const e of entries) {
        if (e.hadRecentInput) continue;
        if (e.startTime - last >= 1000 || e.startTime - first >= 5000 || !sum) {
          first = e.startTime;
          sum = 0;
        }
        last = e.startTime;
        sum += e.value;
        cls = Math.max(cls, sum);
      }
    })) cls = 0;
    function record(entries) {
      for (const e of entries) {
        if (!e.interactionId || !Number.isFinite(e.duration)) continue;
        lastInteraction = Math.min(lastInteraction, e.startTime);
        interactions.set(e.interactionId, Math.max(e.duration, interactions.get(e.interactionId) || 0));
        if (interactions.size > 2000) {
          // Bound memory on long-running pages. Omit incomplete INP.
          interactions.clear();
          overflow = true;
          return;
        }
      }
    }
    let overflow = false;
    watch("event", record, {durationThreshold: 16});
    watch("first-input", record);
    function send(metric, value, good, poor) {
      if (!Number.isFinite(value) || value < 0 || read() !== "yes" ||
          typeof window.gtag !== "function" || window["ga-disable-G-QLDVV8LLSF"]) return;
      const band = value <= good ? "good" : value <= poor ? "fair" : "poor";
      window.gtag("event", "ecc_" + metric + "_" + band, {
        send_to: "G-QLDVV8LLSF", non_interaction: true, transport_type: "beacon"
      });
    }
    function finish() {
      if (stopped) return;
      for (const {observer, consume} of observers) consume(observer.takeRecords());
      stop();
      if (!window.__vpAnalyticsStarted || read() !== "yes") return;
      send("lcp", lcp, 2500, 4000);
      send("cls", cls, 0.1, 0.25);
      if (!overflow && interactions.size) {
        const durations = Array.from(interactions.values()).sort((a,b) => b-a);
        const count = performance.interactionCount || durations.length;
        const rank = Math.floor(count / 50);
        send("inp", durations[rank], 200, 500);
      }
      interactions.clear();
    }
    function visibility() { if (document.hidden) finish(); }
    function stop() {
      stopped = true;
      for (const {observer} of observers) observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", finish);
      window.removeEventListener("storage", revoke);
    }
    function revoke(e) {
      if ((!e.key || e.key === key) && read() !== "yes") stop();
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", finish);
    window.addEventListener("storage", revoke);
    return stop;
  }

  function start() {
    if (window.__vpAnalyticsStarted) return;
    window.__vpAnalyticsStarted = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){window.dataLayer.push(arguments);};
    gtag("consent", "default", {analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
    gtag("set", {allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname});
    window.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});
    var tag = document.createElement("script");
    tag.async = true; tag.src = "https://www.googletagmanager.com/gtm.js?id=GTM-PKVLFG48";
    document.head.appendChild(tag);
  }

  // An undecided visitor needs the in-flow panel before the header paints.
  // Saved choices keep their footer control and existing analytics timing.
  if (document.body && !["yes", "no"].includes(read())) mount();
  else document.addEventListener("DOMContentLoaded", mount, {once:true});
  function mount() {
    const host = document.createElement("div");
    host.id = "vp-privacy-host";
    const root = host.attachShadow({mode:"open"});
    root.innerHTML = `
      <style>
        :host { all:initial; display:block; width:100%; color:var(--ink,#f2f4f7);
          background:var(--paper,#0b0d10); font:14px/1.45 system-ui,sans-serif }
        [hidden] { display:none!important }
        section { display:flex; align-items:center; justify-content:center; flex-wrap:wrap;
          gap:0 20px; padding:4px 16px; border-block:1px solid var(--edge,#555) }
        p { margin:0 }
        details { max-width:440px }
        summary,button { cursor:pointer; font:inherit; color:inherit; box-sizing:border-box; min-height:44px }
        summary { padding:12px 0; font-weight:600 }
        details p { padding-bottom:12px }
        div { display:flex; gap:8px; align-items:center }
        button { padding:8px 14px; font-weight:600; border:1px solid currentColor;
          border-radius:10px; background:transparent }
        button:hover,summary:hover { background:color-mix(in srgb,currentColor 9%,transparent) }
        .compact { width:44px; height:44px; display:grid; place-items:center; border:0; padding:0; border-radius:50% }
        #settings { margin:4px 16px 4px auto; background:color-mix(in srgb,currentColor 7%,transparent) }
        #settings:hover { box-shadow:inset 0 0 0 1px }
        span:empty { display:none }
        button:focus-visible,summary:focus-visible { outline:2px solid currentColor; outline-offset:2px }
        @media (max-width:540px) {
          section { justify-content:space-between; gap:0 4px; padding:4px 12px; font-size:13px }
          div { gap:4px }
          div button { padding:6px 10px }
          details[open] { flex:1 0 100% }
          summary { padding:12px 0 }
        }
      </style>
      <button class="compact" id="settings" aria-label="Privacy settings" title="Privacy settings" hidden>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
          <path d="M12 2 3.5 5.5V11c0 5 4.2 9 8.5 11 4.3-2 8.5-6 8.5-11V5.5Z"/>
          <path d="M12 6v11.5c2.8-1.7 5-4 5-7v-3Z" fill="currentColor" stroke="none"/>
        </svg>
      </button>
      <section aria-label="Privacy preferences" hidden>
        <details><summary>Optional analytics</summary>
          <p>Google Analytics measures visits, approximate location, engagement and page performance. Microsoft Clarity provides heatmaps. All features work without analytics. Use the shield at the foot of the page to change your choice.</p>
        </details>
        <div>
          <button id="no">Decline</button><button id="yes">Accept</button>
          <button class="compact" id="minimize" aria-label="Minimize privacy options" title="Minimize privacy options">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>
          </button>
        </div>
        <span role="status"></span>
      </section>`;

    const panel = root.querySelector("section");
    const status = root.querySelector("span");
    const settings = root.getElementById("settings");
    let choice = read();
    function render(focus = false, minimized = false) {
      const known = choice === "yes" || choice === "no";
      if (!host.isConnected) {
        const skip = document.querySelector("body > .skip-link, body > .jumpContent, body > a.skip");
        if (known) { host.dataset.footer = "true"; document.body.append(host); }
        else if (skip) skip.after(host);
        else document.body.prepend(host);
      }
      const collapse = known || minimized;
      const atTop = host.nextElementSibling !== null && !host.dataset.footer;
      panel.hidden = collapse;
      settings.hidden = !collapse;
      if (collapse) {
        root.querySelector("details").open = false;
        if (atTop) { host.dataset.footer = "true"; document.body.append(host); }
      }
      if (focus) {
        // Continue from the masthead after dismissing the first visit notice.
        const next = atTop && document.querySelector("header a[href]");
        (next || settings).focus({preventScroll:true});
      }
    }
    function stop() {
      endVitals();
      window["ga-disable-G-QLDVV8LLSF"] = true;
      if (window.gtag) window.gtag("consent", "update", {analytics_storage:"denied"});
      if (typeof window.clarity === "function") window.clarity("consent", false);
    }
    function choose(value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        if (window.__vpAnalyticsStarted) stop();
        status.textContent = "Your preference couldn’t be saved. Analytics are disabled for this page.";
        return;
      }
      choice = value;
      if (value === "yes") start();
      else if (window.__vpAnalyticsStarted) {
        stop();
        location.reload();
        return;
      }
      render(true);
    }
    settings.onclick = () => {
      panel.hidden = false;
      settings.hidden = true;
      status.textContent = choice === "yes" ? "Analytics on" : choice === "no" ? "Analytics off" : "No choice saved";
      root.getElementById("no").focus();
    };
    root.getElementById("minimize").onclick = () => render(true, true);
    panel.onkeydown = event => {
      if (event.key === "Escape") render(true, true);
    };
    for (const value of ["yes","no"]) root.getElementById(value).onclick = () => choose(value);
    function sync() {
      choice = read();
      if (choice !== "yes" && window.__vpAnalyticsStarted) {
        stop();
        location.reload();
        return;
      }
      if (choice === "yes") start();
      render();
    }
    window.addEventListener("storage", event => { if (!event.key || event.key === key) sync(); });
    window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
    if (choice === "yes") start();
    render();
  }
})();
