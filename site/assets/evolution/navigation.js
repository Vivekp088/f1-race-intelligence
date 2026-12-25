(() => {
  const by = (id) => document.getElementById(id);
  const nav = by("site-nav"),
    toggle = by("nav-toggle");
  if (!document.querySelector('script[src*="assets/site.js"]')) {
    toggle.onclick = () => {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        open ? "Close navigation" : "Open navigation",
      );
    };
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
      toggle.focus();
    }
  });
  const search = by("find");
  if (search) {
    const articles = [...document.querySelectorAll(".catalogue a[data-find]")];
    search.oninput = () => {
      const words = search.value.trim().toLowerCase().split(/\s+/);
      let found = 0;
      for (const item of articles) {
        item.hidden = !words.every((w) => item.dataset.find.includes(w));
        if (!item.hidden) found++;
      }
      for (const group of document.querySelectorAll(".catalogue section"))
        group.hidden = !group.querySelector("a:not([hidden])");
      by("matches").textContent = found
        ? found + " matches"
        : "No matches. Try tyre, engine or gap.";
    };
  }
  if (!by("stops")) return;
  const fragments = JSON.parse(by("bookmarks").textContent);
  function forward() {
    const hash = location.hash.slice(1),
      params = new URLSearchParams(location.search);
    let route =
      Object.hasOwn(fragments, hash) && hash !== "hero-title"
        ? fragments[hash]
        : null;
    if (
      !route &&
      !hash &&
      ["round", "city", "zone", "q", "month", "sprint"].some((k) =>
        params.has(k),
      )
    )
      route = "calendar.html";
    // The fragment map can choose a known page. It never supplies a URL.
    for (const page of [
      "calendar.html",
      "explore.html",
      "analyze.html",
      "resources.html",
      "standings/",
    ]) {
      if (page !== route) continue;
      const target = new URL(page, location.href);
      target.search = location.search;
      target.hash = location.hash;
      location.replace(target.href);
      return;
    }
  }
  forward();
  window.addEventListener("hashchange", forward);
  const races = JSON.parse(by("stops").textContent);
  const zone = by("city");
  F1Season.CITIES.forEach((c) => zone.add(new Option(c.city, c.id)));
  function display() {
    const r = F1Season.upcomingRace(races);
    if (!r) {
      by("grandPrix").textContent = "Season complete";
      by("lights").textContent = "";
      by("venue").textContent = "";
      return;
    }
    const city = F1Season.CITIES.find((c) => c.id === zone.value);
    const tz =
      city?.tz ||
      (zone.value === "venue"
        ? r.venue_timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone);
    by("grandPrix").textContent =
      (r.track_id === "austin-1" ? "Austin, Texas" : r.name) + " Grand Prix";
    by("trace").textContent = by("venue").textContent =
      r.venue + (r.sprint ? " · Sprint weekend" : "");
    const track = String(r.track_id);
    if (
      !/^[a-z0-9-]+$/i.test(track) ||
      !Number.isInteger(r.round) ||
      r.round < 1 ||
      r.round > races.length
    )
      return;
    by("outline").src = "assets/tracks/" + encodeURIComponent(track) + ".svg";
    document.documentElement.style.setProperty(
      "--track",
      "url(" + by("outline").src + ")",
    );
    by("lights").dateTime = r.race_start_utc;
    by("lights").textContent = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(r.race_start_utc));
    const dest =
      city?.id ||
      (zone.value === "venue"
        ? "venue"
        : F1Season.CITIES.find((c) => c.tz === tz)?.id);
    by("full").href =
      "calendar.html?round=" +
      Number(r.round) +
      (dest ? "&city=" + encodeURIComponent(dest) : "");
  }
  zone.onchange = display;
  display();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) display();
  });
})();

{
  const boot = document.getElementById("bootCar");
  const moduleUrl = new URL("car.js", document.currentScript.src);
  if (boot) {
    boot.hidden = false;
    boot.onclick = async () => {
      const status = document.getElementById("carMessage");
      boot.disabled = true;
      status.textContent = "Loading the assembly…";
      try {
        const { mount } = await import(moduleUrl);
        await mount();
        boot.hidden = true;
        status.textContent = "";
        document.getElementById("machine").focus();
      } catch {
        boot.disabled = false;
        document.getElementById("posterCar").hidden=false;
        document.getElementById("benchCar").hidden = true;
        status.textContent =
          "The 3D view needs WebGL 2 and local model files. All eleven system guides are available below.";
      }
    };
  }
}
