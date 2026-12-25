(function () {
  if (location.hostname !== "vivekp088.github.io" || !location.pathname.startsWith("/f1-race-intelligence/")) return;
  const key = "vp-analytics-consent-f1-v3";
  function read() {
    try { return localStorage.getItem(key); } catch { return null; }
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
        :host { all:initial; display:block; width:100%; background:#131316; color:white; }
        section,button { color:white; font:14px/1.45 system-ui,sans-serif; box-sizing:border-box }
        section:not([hidden]) { display:flex; align-items:center; justify-content:center;
          flex-wrap:wrap; gap:6px 20px; padding:10px 16px; border-bottom:1px solid #414148 }
        p { margin:0; color:#eee }
        div { display:flex; flex-wrap:wrap; justify-content:center; gap:8px }
        summary { cursor:pointer; padding:12px 0 }
        details[open] { max-width:440px }
        button { min-height:44px; padding:8px 14px; font-weight:600; cursor:pointer;
          border:1px solid #888; background:#26262b; border-radius:7px }
        #settings { margin:6px 12px; font-size:13px; min-width:44px; width:auto;
          max-width:calc(100% - 24px); border-radius:7px; white-space:nowrap }
        span:empty { display:none }
        button:focus-visible,summary:focus-visible { outline:2px solid white; outline-offset:2px }
      </style>
      <button id="settings" aria-label="Privacy settings" title="Privacy settings" hidden>Privacy settings</button>
      <section aria-label="Privacy preferences" hidden>
        <strong>Help improve this website</strong>
        <p>Allow optional analytics to help me understand how this site is used. You can use every feature without accepting.</p>
        <div><button id="no">Decline</button><button id="yes">Accept</button></div>
        <details><summary>Privacy details</summary>
          <p>Google Analytics measures visits, approximate location and engagement. Microsoft Clarity provides heatmaps to help improve the site. You can change your choice anytime in Privacy settings.</p>
        </details>
        <span role="status"></span>
      </section>`;

    const panel = root.querySelector("section");
    const status = root.querySelector("span");
    const settings = root.getElementById("settings");
    let choice = read();
    function render(focus = false) {
      const known = choice === "yes" || choice === "no";
      if (!host.isConnected) {
        const skip = document.querySelector("body > .skip-link, body > .jumpContent");
        if (known) document.body.append(host);
        else if (skip) skip.after(host);
        else document.body.prepend(host);
      }
      panel.hidden = known;
      settings.hidden = !known;
      if (focus) (known ? settings : root.getElementById("no")).focus();
    }
    function stop() {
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
      status.textContent = choice === "yes" ? "Current preference: Analytics accepted." : "Current preference: Analytics declined.";
      root.getElementById("no").focus();
    };
    panel.onkeydown = event => { if (event.key === "Escape") render(true); };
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
