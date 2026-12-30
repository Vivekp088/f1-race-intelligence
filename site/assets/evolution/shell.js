(() => {
  // Respect data-saving and low-memory devices without hiding content or controls.
  const connection = navigator.connection;
  const conserve = () => document.documentElement.classList.toggle("ri-conserve",
    !!connection?.saveData || (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2));
  conserve();
  connection?.addEventListener?.("change", conserve);
  const bar = document.querySelector("#ri-top"),
    menu = document.querySelector("#site-nav"),
    button = document.querySelector("#nav-toggle");
  const dialog = document.querySelector("#ri-dialog"),
    open = document.querySelector("#ri-open"),
    find = document.querySelector("#ri-search"),
    results = document.querySelector("#ri-results");
  const feedback = document.getElementById("ri-feedback");
  const trigger = document.getElementById("ri-feedback-open");
  if (trigger && feedback?.showModal) {
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", feedback.id);
    trigger.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      feedback.showModal();
    });
  }
  if (!bar) return;
  // Keep every compact destination one tap from the open menu. Filtering
  // stays on the device and never changes the desktop disclosure contents.
  const compact = window.matchMedia("(max-width: 1160px)");
  const menuFilter = document.createElement("input");
  menuFilter.type = "search";
  menuFilter.id = "ri-filter";
  menuFilter.autocomplete = "off";
  menuFilter.placeholder = "Filter menu · try brakes or tires";
  menuFilter.setAttribute("aria-label", "Filter menu links");
  const empty = document.createElement("span");
  empty.id = "ri-empty";
  empty.setAttribute("role", "status");
  empty.hidden = true;
  empty.textContent = "No matches. Try a shorter name.";
  menu.prepend(menuFilter, empty);
  const topics = [...menu.querySelectorAll(".ri-group")];
  function wordsOf(text) {
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\btyre/g, "tire").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function narrow() {
    const query = wordsOf(menuFilter.value).split(" ");
    let any = false;
    for (const topic of topics) {
      const name = topic.querySelector("a").textContent.toLowerCase();
      let shown = query.every(w => name.includes(w));
      for (const link of topic.querySelectorAll(".ri-compact a")) {
        const label = link.closest("section")?.querySelector("strong")?.textContent || "";
        const text = wordsOf(name + " " + label + " " + link.textContent + (name === "circuits" ? " explore" : ""));
        link.hidden = !query.every(w => text.includes(w));
        shown ||= !link.hidden;
      }
      for (const section of topic.querySelectorAll(".ri-compact section")) {
        section.hidden = !section.querySelector("a:not([hidden])");
      }
      topic.hidden = !shown;
      any ||= shown;
    }
    empty.hidden = any;
    menu.scrollTop = 0;
  }
  function clearFilter() {
    // Escape can clear a native search input without firing another
    // input event once the menu is hidden. Restore the links explicitly.
    menuFilter.value = "";
    empty.hidden = true;
    for (const item of menu.querySelectorAll(".ri-group[hidden], .ri-compact [hidden]")) {
      item.hidden = false;
    }
  }
  menuFilter.addEventListener("input", narrow);
  compact.addEventListener("change", close);
  button.addEventListener("click", () => { clearFilter(); menu.scrollTop = 0; });
  const groups = [...menu.querySelectorAll("details")];
  function collapse(except) {
    for (const d of groups) if (d !== except) d.open = false;
  }
  function close() {
    clearFilter();
    collapse();
    menu.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "Open navigation menu");
  }
  for (const d of groups)
    d.addEventListener("toggle", () => {
      if (d.open) collapse(d);
    });
  if (!document.querySelector('script[src*="assets/site.js"]'))
    button.onclick = () => {
      const show = menu.classList.toggle("is-open");
      button.setAttribute("aria-expanded", String(show));
      button.setAttribute(
        "aria-label",
        show ? "Close navigation menu" : "Open navigation menu",
      );
    };
  document.addEventListener("click", (e) => {
    if (!bar.contains(e.target) || e.target.closest("a")) close();
  });
  document.addEventListener("focusin", (e) => {
    if (!bar.contains(e.target)) close();
    else collapse(e.target.closest("details"));
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !dialog.open) {
        const d = groups.find((d) => d.open);
        if (d) {
          e.stopImmediatePropagation();
          d.open = false;
          d.querySelector("summary").focus();
        } else if (menu.classList.contains("is-open")) {
          close();
          button.focus();
        }
      }
    },
    true,
  );
  // Reuse the same links, button handlers and race context in both layouts.
  // Without scripting the original navigation stays expanded.
  const tools = document.querySelector(".studio-tools, .section-tabs");
  if (tools) {
    const phone = matchMedia("(max-width: 760px)");
    const switcher = document.createElement("button");
    switcher.type = "button";
    switcher.className = "ri-switch";
    switcher.id = "tool-switch";
    switcher.setAttribute("aria-controls", tools.id);
    const hint = document.createElement("span");
    const current = document.createElement("strong");
    hint.textContent = { "garage-tools": "Garage", "season-tools": "Season" }[tools.id] || "View";
    switcher.append(hint, current);
    const selected = () => tools.querySelector('[aria-current="page"],[aria-current="location"],[aria-pressed="true"]');
    const actions = new Map([
      ["Race director","Watch the field"], ["Workspace","Study a race"],
      ["Telemetry","Compare traces"], ["Replay","Follow a battle"],
      ["Circuit 3D","Ride a lap"], ["Lap heatmap","Spot pace changes"],
      ["Strategy","Test a pit stop"], ["Driver DNA","Compare drivers"],
      ["Championship","Rescore a season"], ["World tour","Tour the tracks"],
      ["Race detective","Investigate a gap"], ["My passport","Review visits"],
    ]);
    function sync() {
      if (tools.classList.contains("studio-tools")) {
        for (const control of tools.querySelectorAll("a,button")) {
          const hint=actions.get(control.textContent.trim());
          if (hint && control.dataset.purpose!==hint) {
            control.dataset.purpose=hint;
            control.setAttribute("aria-description",hint);
            if (!control.title) control.title=hint;
          }
        }
      }
      const label = selected()?.textContent.trim() || tools.getAttribute("aria-label");
      if (current.textContent !== label) current.textContent = label;
    }
    function fold() {
      switcher.setAttribute("aria-expanded", "false");
    }
    fold();
    sync();
    tools.before(switcher);
    new MutationObserver(sync).observe(tools, {
      childList: true, subtree: true, attributeFilter: ["aria-pressed", "aria-current"],
    });
    switcher.onclick = () => {
      if (switcher.getAttribute("aria-expanded") === "true") return fold();
      switcher.setAttribute("aria-expanded", "true");
      if (switcher.matches(":focus-visible")) selected()?.focus({preventScroll:true});
    };
    tools.addEventListener("click", (e) => {
      if (!phone.matches || !e.target.closest("a,button")) return;
      fold();
      switcher.focus({preventScroll:true});
    });
    const outsideTools = (event) => {
      if (!switcher.contains(event.target) && !tools.contains(event.target)) fold();
    };
    document.addEventListener("click", outsideTools);
    document.addEventListener("focusin", outsideTools);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || switcher.getAttribute("aria-expanded") !== "true") return;
      fold();
      switcher.focus();
    });
    phone.addEventListener("change", () => {
      const focus = document.activeElement;
      fold();
      if (phone.matches && tools.contains(focus)) switcher.focus();
      if (!phone.matches && focus === switcher) selected()?.focus();
    });
  }

  const pages = new Map();
  const entrances = new Map();
  const upcoming = new Set([...document.querySelectorAll("a[data-soon]")].map(a=>a.href));
  const released = new Set('@@OPEN_IDS@@'.split(","));
  const terms = new Map();
  const index = (href, label, extra = "") => {
    pages.set(href, label);
    terms.set(href, wordsOf((terms.get(href) || "") + " " + label + " " + extra));
  };
  for (const group of topics) {
    const parent = group.querySelector("a");
    const section = parent.textContent;
    entrances.set(parent.href, section);
    index(parent.href, section);
    for (const a of group.querySelectorAll(".ri-compact a")) {
      const field = a.closest("section")?.querySelector("strong")?.textContent || "";
      index(a.href, a.textContent, section + " " + field);
    }
  }
  const base = new URL("../../", document.currentScript.src);
  // Consolidated destinations still match familiar search terms.

  for (const [path,name] of [
    ["labs/","Engineering Labs · all experiments"],
    ["grid/?view=teams","Team profiles"],
    ["learn/tyres/#compounds","Tire lab and history"],
    ["car/blueprint/","Car blueprint"],
    ["car/checks/#cost-cap","FIA team cost cap, financial rules and penalties"],
    ["car/?car=2025&view=tunnel#benchCar","Virtual wind tunnel and pressure"],
    ["labs/?lab=TEL-01","Lap delta and mini-sectors"],
    ["labs/?lab=TEL-02","Braking zones and corner speeds"],
    ["labs/?lab=TEL-03","Lift and coast detector"],
    ["labs/?lab=TEL-04","Tire degradation fit"],
    ["labs/?lab=TEL-05","Fuel sensitivity"],
    ["labs/?lab=DYN-02","Braking physics simulator"],
    ["learn/engineer/#tunnel","Wind tunnel and CFD allowances"],
    ["learn/history/#eras","Winning cars • W07 W11 RB19 MCL39 W17"],
    ["learn/telemetry/#data-link","Sensor data from car to pit wall"],
    ["learn/strategy/#simulation","Pit window simulation"],
    ["car/history/","Car history • 1950 to 2026"],
    ["car/?car=2025#assembly","McLaren MCL39 anatomy"],
    ["learn/tyres/#stint-lab","Bahrain tire age and pit comparison"],
    ["learn/research/#rules","R&D • FIA regulation changes, car development"],
    ["learn/facts/","F1 fun facts and history"],
    ["car/#components","Car anatomy and components"]
  ]) index(new URL(path,base).href, name);
  for (const [link, aliases] of [
    ["explore.html#atlas", "explore globe atlas circuits world map"],
    ["analyze.html#race-files", "analyze race results"],
    ["circuits/", "passport track profiles"],
    ["replay.html", "g force g-force acceleration speed trace"],
    ["learn/tyres/", "compound slick wet degradation"],
    ["car/checks/", "scrutineering weight plank inspection penalties"],
    ["car/cockpit/", "steering wheel onboard cameras"],
    ["learn/pit-wall/", "pit lane pit stop"],
    ["learn/play/", "lights out box box reaction time braking pit stop"],
    ["app/", "historical race data reports"],
    ["learn/practice-runs/", "aero rake flow vis"],
    ["labs/?lab=DYN-03", "friction ellipse"],
    ["labs/?lab=DS-02", "machine learning prediction"],
  ]) {
    const key = new URL(link, base).href;
    if (pages.has(key)) terms.set(key, terms.get(key) + " " + aliases);
  }
  let loaded = false;
  function filter() {
    const query = wordsOf(find.value);
    const words = query.split(" ");
    const hits = query ? [...pages].filter(([href]) =>
      words.every(word => terms.get(href).includes(word))) : [...entrances];
    // Rank exact names ahead of section or synonym matches.
    if (query) {
      const rank = ([, name]) => {
        const label = wordsOf(name);
        return label === query ? 0 : label.startsWith(query) ? 1 : label.includes(query) ? 2 : 3;
      };
      hits.sort((a,b) => rank(a) - rank(b));
    }
    results.replaceChildren();
    for (const [href, name] of hits) {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = name;
      const dest = new URL(href);
      if ((upcoming.has(href) || (dest.pathname.endsWith("/labs/") && dest.searchParams.has("lab") &&
          !released.has(dest.searchParams.get("lab")))) && !name.includes("Coming soon")) a.dataset.soon="Coming soon";
      a.onclick = () => dialog.close();
      results.append(a);
    }
    if (!hits.length) results.textContent = "No matches. Try strategy or telemetry.";
    results.scrollTop = 0;
  }
  find.onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing && results.firstElementChild) {
      event.preventDefault();
      results.firstElementChild.click();
    }
  };
  find.oninput = filter;
  open.hidden = false;
  open.onclick = async () => {
    close();
    dialog.showModal();
    find.value = "";
    filter();
    find.focus();
    if (loaded) return;
    try {
      const data = await (
        await fetch(new URL("learn/articles.json", base))
      ).json();
      for (const [key, item] of Object.entries(data))
        if (/^[a-z0-9-]+$/.test(key)) {
          const url = new URL("learn/" + key + "/", base).href;
          if (typeof item?.title === "string") index(url, pages.get(url) || item.title, "Learn " + item.title);
        }
      loaded = true;
      if (dialog.open && find.value && document.activeElement === find) filter();
    } catch {
      /* Primary destinations are also searchable offline. */
    }
  };
})();
