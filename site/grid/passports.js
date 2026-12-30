(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const label = (s) =>
    ({
      "united-states": "Austin, Texas",
      "sao-paulo": "São Paulo",
      turkey: "Türkiye",
    })[s] || s.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const teamName = (t) => (t.id === "racing-bulls" ? "Racing Bulls" : t.name);
  const cache = new Map();
  let data,
    year,
    mode,
    season,
    current,
    photos = {},
    seq = 0;
  const href = (key, id, y = year) =>
    "?" + new URLSearchParams({ year: y, view: key, id });
  const lookup = (key, id) => season[key].find((p) => p.id === id);
  const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.src=target.dataset.portrait;
    }
  }, {rootMargin:"90px"}) : null;
  function avatar(p, large = false) {
    const img = el("img", "portrait");
    img.alt = p.code ? p.name : teamName(p) + " logo";
    img.decoding = "async";
    let thumbnail;
    if (p.code) {
      const src = photos[p.code];
      if (!src) return el("span", "initials", p.code);
      thumbnail=src[2];
      // A 980px team photograph is unnecessary for the small mobile profile.
      const compact=matchMedia("(max-width: 600px)").matches || navigator.connection?.saveData;
      const asset=large && !compact && src[3] ? src[3] : thumbnail;
      if (!observer || large) img.src=asset;
      else {
        img.dataset.portrait=asset;
        observer.observe(img);
      }

      img.classList.add(src[0]);
    } else {
      img.className = "logo";
      const mark = F1TeamLogos.display(p.id, +year);
      if (!mark) return el("span", "initials", p.name.slice(0, 2).toUpperCase());
      if (mark.id === "alphatauri") img.classList.add("logo-contrast");
      img.src = mark.display_url;
    }
    img.onerror = () => {
      if (large && thumbnail && img.getAttribute("src") !== thumbnail)
        img.src = thumbnail;
      else img.replaceWith(el("span", "initials", p.code || p.name));
    };
    return img;
  }
  function profileLink(key, id, cls, y = year) {
    const a = el("a", cls);
    a.href = href(key, id, y);
    a.dataset.profile = "true";
    return a;
  }
  function list() {
    const term = $("filter").value.trim().toLowerCase();
    const parent = $("roster");
    for (const img of parent.querySelectorAll("[data-portrait]")) observer?.unobserve(img);
    parent.replaceChildren();
    const rows = season[mode].filter((p) =>
      [
        p.name,
        p.code,
        p.number,
        p.code ? "" : teamName(p),
        ...(p.teams || []).map((id) => teamName(lookup("teams", id))),
        ...(p.drivers || []).map((id) => lookup("drivers", id).name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
    $("count").textContent =
      rows.length +
      " / " +
      season[mode].length +
      " " +
      mode +
      (season.round ? " · After round " + season.round : " · Championship order");
    // Keep the intentional selection while filtering, without showing a different profile.
    $("passport").hidden = !rows.includes(current);
    if (term) {
      const reset = el("button", "clearFilter", "Clear search");
      reset.type = "button";
      reset.onclick = () => {
        $("filter").value = "";
        list();
        $("filter").focus();
      };
      $("count").append(" ", reset);
    }
    if (!rows.length)
      parent.append(
        el("p", "empty", "No matches. Clear your search to see the full grid."),
      );
    for (const p of rows) {
      const a = profileLink(mode, p.id, "gridRow");
      if (p === current) a.setAttribute("aria-current", "true");
      const face = el("div", "thumb");
      face.setAttribute("aria-hidden", "true");
      face.append(avatar(p));
      const name = el("div", "rosterName");
      name.append(
        el("strong", "", p.code ? p.name : teamName(p)),
        el(
          "small",
          "",
          p.code
            ? p.teams.map((id) => teamName(lookup("teams", id))).join(" / ")
            : p.drivers.map((id) => lookup("drivers", id).code).join(" · "),
        ),
      );
      a.append(
        el("span", "rank", "P" + p.rank),
        face,
        name,
        el("b", "points", p.points + " pts"),
      );
      parent.append(a);
    }
  }
  function stats(labels, values) {
    const dl = el("dl", "stats");
    labels.forEach((k, i) => {
      const cell = el("div");
      cell.append(el("dt", "", k), el("dd", "", values[i]));
      dl.append(cell);
    });
    return dl;
  }
  function detail() {
    const p = current,
      driver = mode === "drivers",
      name = driver ? p.name : teamName(p);
    const root = $("passport");
    for (const img of root.querySelectorAll("[data-portrait]")) observer?.unobserve(img);
    const hero = el("section", "identity" + (driver ? "" : " team"));
    const info = el("div", "identityText"),
      pic = el("div", "portraitBox");
    const rank = p.title
      ? "World champion"
      : "P" + p.rank + " in the championship";
    info.append(
      el("p", "badge", year + " / " + rank),
      el("h2", "", name),
      el(
        "p",
        "bio",
        label(p.country) + " · " + p.rounds + " Grand Prix entries",
      ),
    );
    const partners = el("div", "partners");
    const target = driver ? "teams" : "drivers";
    for (const id of p[target]) {
      const other = lookup(target, id);
      const a = profileLink(target, id, "partner");
      a.append(
        avatar(other),
        el("span", "", driver ? teamName(other) : other.name),
        " ↗",
      );
      partners.append(a);
    }
    info.append(partners);
    if (driver) pic.append(el("span", "raceNumber", p.number));
    pic.append(avatar(p, true));
    hero.append(info, pic);
    const row = el("div", "statHeading");
    row.append(el("h3", "", year + " results"));
    const standings = el("a", "", "Full standings ↗");
    standings.href =
      "../standings/?year=" +
      year +
      "&view=" +
      (driver ? "drivers" : "constructors");
    row.append(standings);
    root.replaceChildren(
      hero,
      row,
      stats(
        ["Points", "GP wins", "Podiums", "Poles", "Fastest laps"],
        [p.points, p.wins.length, p.podiums, p.poles, p.fastest],
      ),
    );
    if (p.wins.length) {
      const wins = el("div", "victories");
      wins.append(el("strong", "", "Won in " + year));
      p.wins.forEach((place) => wins.append(el("span", "", label(place))));
      root.append(wins);
    }
    const analysis = el("div", "analysis"),
      trend = el("section", "trend"),
      career = el("section", "career");
    trend.append(el("h3", "", "Season points"));
    const seasons = Object.entries(data)
      .map(([y, d]) => [y, d[mode].find((x) => x.id === p.id)])
      .filter(([, x]) => x);
    const max = Math.max(1, ...seasons.map(([, x]) => x.points));
    for (const [y, x] of seasons) {
      const a = profileLink(mode, x.id, "trendRow", y);
      const bar = el("span", "track");
      bar.style.setProperty("--value", (x.points / max) * 100 + "%");
      if (y === year) a.setAttribute("aria-current", "true");
      a.append(
        y,
        bar,
        el("strong", "", x.points + " pts"),
        el("span", "", "P" + x.rank),
      );
      trend.append(a);
    }
    career.append(
      el("h3", "", "Career through " + Object.keys(data).at(-1)),
      stats(["Titles", "GP wins", "Podiums", "Poles"], p.career),
    );
    if (driver && photos[p.code]) {
      const link = el("a", "source", "Portrait source ↗");
      link.href = photos[p.code][1];
      if (photos[p.code][3]) {
        const full=el("a", "source", "Full portrait ↗");
        full.href=photos[p.code][3];
        career.append(full);
      }
      career.append(link);
    }
    analysis.append(trend, career);
    root.append(analysis);
    document.title = name + " · " + year + " · Grid passports · F1 Race Intelligence";
  }
  async function load() {
    observer?.disconnect();
    const stamp = ++seq,
      q = new URLSearchParams(location.search);
    const next = q.get("year");
    year = Object.hasOwn(data, next) ? next : Object.keys(data).at(-1);
    mode = q.get("view") === "teams" ? "teams" : "drivers";
    season = data[year];
    document.querySelector(".titleRow .eyebrow").textContent = "THE GRID / " + year;
    const result = $("latest-result");
    result.hidden = !season.winner;
    result.textContent = season.winner
      ? "Round " + season.round + " winner · " + season.winner.driver + " (" + season.winner.team + ")"
      : "";
    current = lookup(mode, q.get("id")) || season[mode][0];
    $("year").value = year;
    for (const k of ["drivers", "teams"])
      $(k).setAttribute("aria-pressed", String(mode === k));
    // Keep the shared Season links in step with profile changes and browser history.
    for (const link of $("season-tools")?.querySelectorAll("[data-grid-view]") || []) {
      const view = link.dataset.gridView;
      link.href = "?view=" + view + "&year=" + year;
      if (view === mode) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    $("filter").value = "";
    photos = cache.get(year) || {};
    $("notice").hidden = true;
    document.querySelector(".directory").hidden = false;
    list();
    detail();
    const active = $("roster").querySelector("[aria-current]");
    if (active) $("roster").scrollTop = active.offsetTop;
    // Future grids use initials until we have verified that year's portraits.
    if (cache.has(year) || Number(year) > 2026) return;
    try {
      const requested=year;
      let response = await fetch("index-" + requested + ".json");
      if (!response.ok) response=await fetch(requested+".json");
      if (!response.ok) throw Error();
      const images = await response.json();
      cache.set(requested, images);
      if (stamp === seq) {
        photos = images;
        list();
        detail();
      }
    } catch {
      if (stamp === seq) {
        $("notice").textContent =
          "Portraits could not load. Choose a profile to retry.";
        $("notice").hidden = false;
      }
    }
  }
  function go(url, focus = false) {
    history.pushState(null, "", url);
    load();
    if (focus) {
      $("passport").focus({ preventScroll: true });
      if (matchMedia("(max-width: 850px)").matches)
        $("passport").scrollIntoView({ block: "start" });
    }
  }
  async function init() {
    const res = await fetch("seasons.json", {cache: "no-cache"});
    if (!res.ok) throw Error();
    data = await res.json();
    for (const y of Object.keys(data).reverse())
      $("year").add(new Option(y, y));
    $("year").onchange = () => go(href(mode, current.id, $("year").value));
    $("drivers").onclick = () => go("?view=drivers&year=" + year);
    $("teams").onclick = () => go("?view=teams&year=" + year);
    $("filter").oninput = list;
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[data-profile], #season-tools a[data-grid-view]");
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(link.href, link.hasAttribute("data-profile"));
    });
    window.addEventListener("popstate", load);
    await load();
  }
  init().catch(() => {
    $("notice").hidden = false;
    $("notice").textContent =
      "Cannot load the grid. Reload this page to retry.";
  });
})();
