(() => {
  const bar = document.querySelector("#ri-top"),
    menu = document.querySelector("#site-nav"),
    button = document.querySelector("#nav-toggle");
  const dialog = document.querySelector("#ri-dialog"),
    open = document.querySelector("#ri-open"),
    find = document.querySelector("#ri-search"),
    results = document.querySelector("#ri-results");
  if (!bar) return;
  // Keep every compact destination one tap from the open menu. Filtering
  // stays on the device and never changes the desktop disclosure contents.
  const compact = window.matchMedia("(max-width: 1160px)");
  const menuFilter = document.createElement("input");
  menuFilter.type = "search";
  menuFilter.id = "ri-filter";
  menuFilter.autocomplete = "off";
  menuFilter.placeholder = "Filter menu · try Labs or tires";
  menuFilter.setAttribute("aria-label", "Filter menu links");
  const empty = document.createElement("span");
  empty.id = "ri-empty";
  empty.setAttribute("role", "status");
  empty.hidden = true;
  empty.textContent = "No matches. Try a shorter name.";
  menu.prepend(menuFilter, empty);
  const topics = [...menu.querySelectorAll(".ri-group")];
  function narrow() {
    const query = menuFilter.value.trim().toLowerCase();
    let any = false;
    for (const topic of topics) {
      const name = topic.querySelector("a").textContent.toLowerCase();
      let shown = name.includes(query);
      for (const link of topic.querySelectorAll(".ri-compact a")) {
        const label = link.closest("section")?.querySelector("strong")?.textContent || "";
        link.hidden = !(name + " " + label + " " + link.textContent).toLowerCase().includes(query);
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
  const pages = new Map(
    [...menu.querySelectorAll("a")].map((a) => [a.href, a.textContent]),
  );
  const base = new URL("../../", document.currentScript.src);
  for (const [path,name] of [
    ["labs/","Engineering Labs · all experiments"],
    ["car/?car=2026&view=tunnel#benchCar","Active wings and virtual wind tunnel"],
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
    ["car/?car=amr23#assembly","Aston Martin AMR23 anatomy"],
    ["learn/tyres/#stint-lab","Bahrain tire age and pit comparison"],
    ["learn/research/#rules","R&D • FIA regulation changes, car development"],
    ["learn/facts/","F1 fun facts and history"],
    ["car/#components","Car anatomy and components"]
  ]) pages.set(new URL(path,base).href,name);
  let loaded = false;
  function filter() {
    const words = find.value.trim().toLowerCase().replace(/\btyre/g, "tire").split(/\s+/);
    results.replaceChildren();
    for (const [href, name] of pages)
      if (words.every((w) => name.toLowerCase().includes(w))) {
        const a = document.createElement("a");
        a.href = href;
        a.textContent = name;
        a.onclick = () => dialog.close();
        results.append(a);
      }
    if (!results.childElementCount)
      results.textContent = "No matches. Try strategy or telemetry.";
  }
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
          if (typeof item?.title === "string" && !pages.has(url))
            pages.set(url, item.title);
        }
      loaded = true;
      filter();
    } catch {
      /* Primary destinations are also searchable offline. */
    }
  };
})();
