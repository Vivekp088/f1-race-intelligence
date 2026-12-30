(() => {
  "use strict";
  if (!window.CSS?.supports("selector(:has(*))")) return;
  const byId = (id) => document.getElementById(id);
  let races = [...document.querySelectorAll('input[name="finish-race"]')].map(
    (input) => {
      const card = byId(input.id.replace("choice-", ""));
      return {
        input,
        id: input.id,
        active: () => input.checked,
        choose: () => {
          input.click();
          input.focus({ preventScroll: true });
        },
        city: input.labels[0].textContent,
        margin: parseFloat(card.querySelector(".finish-number").textContent),
      };
    },
  );
  // Preserve the five editorial cards as a fallback without the full archive.
  if (window.Archive) {
    const container = document.querySelector(".featured");
    const select = byId("finishRace"),
      year = byId("finishYear");
    container.querySelector("summary").textContent =
      "Compare winning margins across seasons";
    container
      .querySelector(".finish-comparison")
      .replaceChildren(byId("finish-tools"));
    const legacy = new Map(races.map((r) => [r.city, r.id]));
    races = window.Archive.races.map((r) => ({
      city: window.Archive.label(r),
      margin: r.drivers[1][4] / 1000,
      id: (r.year === 2025 && legacy.get(r.city)) || String(r.id),
      active: () => +select.value === r.id,
      choose() {
        year.value = r.year;
        year.dispatchEvent(new Event("change"));
        select.value = r.id;
        select.dispatchEvent(new Event("change"));
        select.focus();
      },
    }));
    select.addEventListener("change", () => queueMicrotask(render));
    year.addEventListener("change", () => queueMicrotask(render));
  }
  const selected = () => races.find((r) => r.active());
  const save = byId("save-race");
  const key = "race-intelligence:finishes:2025";
  let saved = [];
  let temporary = false;
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(ids)) saved = races.filter((r) => ids.includes(r.id));
  } catch {
    temporary = true;
  }

  function render() {
    const active = selected();
    if (!active) return;
    save.textContent = saved.includes(active)
      ? "Remove from comparison"
      : "+ Add to comparison";
    const list = byId("saved-finishes");
    list.replaceChildren();
    saved.sort((a, b) => a.margin - b.margin);
    for (const race of saved) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = race.city + " · " + race.margin.toFixed(3) + " s";
      chip.setAttribute("aria-pressed", String(active === race));
      chip.addEventListener("click", () => {
        race.choose();
      });
      list.append(chip);
    }
    const tip =
      saved.length > 1
        ? "Closest win first · " +
          (saved.at(-1).margin - saved[0].margin).toFixed(3) +
          " s between the widest and closest margins."
        : saved.length
          ? "Pick another race and add it to compare winning margins."
          : "Add two or more races to compare winning margins.";
    byId("finish-feedback").textContent =
      active.city +
      " · " +
      active.margin.toFixed(3) +
      " s winning margin. " +
      tip +
      (saved.length
        ? temporary
          ? " Saved for this visit."
          : " Saved in this browser."
        : "");
  }
  save.addEventListener("click", () => {
    const race = selected();
    saved = saved.includes(race)
      ? saved.filter((r) => r !== race)
      : [...saved, race];
    try {
      localStorage.setItem(key, JSON.stringify(saved.map((r) => r.id)));
    } catch {
      temporary = true;
    }
    render();
  });
  byId("random-race").addEventListener("click", () => {
    const others = races.filter((r) => !r.active());
    others[Math.floor(Math.random() * others.length)].choose();
  });
  for (const race of races) race.input?.addEventListener("change", render);
  window.addEventListener("pageshow", render);
  if (window.Archive) queueMicrotask(render);
  else render();
  byId("finish-tools").hidden = false;
})();

if (window.Archive) {
  const A = window.Archive,
    $ = (id) => document.getElementById(id);
  A.bind($("finishYear"), $("finishRace"), (r) => {
    const report = $("pairReport");
    if (report) {
      report.hidden = r.year !== 2026;
      if (!report.hidden) report.href = "season/reports/?season=2026&round=" + Number(r.round);
    }
    const selectors = [$("finishA"), $("finishB")];
    for (const [i, s] of selectors.entries()) {
      s.replaceChildren();
      r.drivers.forEach(([code]) =>
        s.add(new Option(driverNames[code] || code, code)),
      );
      s.selectedIndex = i;
      s.onchange = () => {
        if (selectors[1 - i].value === s.value)
          selectors[1 - i].selectedIndex = s.selectedIndex === 0 ? 1 : 0;
        render();
      };
    }
    function render() {
      const pair = selectors.map((s) =>
        r.drivers.find((d) => d[0] === s.value),
      );
      const time = (d) => (d[2] === "1" ? 0 : d[4]);
      const diff = pair.every((d) => time(d) != null)
        ? time(pair[0]) - time(pair[1])
        : null;
      $("pairGap").textContent =
        diff == null
          ? "Different classifications"
          : diff === 0
            ? "Level on time"
            : pair[diff < 0 ? 0 : 1][0] +
              " ahead by " +
              Math.abs(diff / 1000).toFixed(3) +
              " s";
      $("pairInfo").textContent = pair
        .map(
          (d) =>
            d[0] +
            " · " +
            (/^\d+$/.test(d[2]) ? "P" : "") +
            d[2] +
            " · " +
            d[3] +
            " laps",
        )
        .join("   /   ");
      const lap = Math.min(...pair.map((d) => d[3]));
      const codes = pair.map((d) => d[0]);
      $("pairOpen").href = A.link(r, codes, "moment-heading", Math.max(1, lap));
      $("pairReplay").hidden = !lap;
      $("pairReplay").href =
        "replay.html?session=" +
        r.id +
        "&drivers=" +
        codes.join(",") +
        "&lap=" +
        lap;
      $("pairReplay").textContent = "Replay lap " + lap + " ↗";
      const list = $("finishRows"),
        max = Math.max(1, ...r.drivers.map((d) => d[4] || 0));
      list.replaceChildren();
      for (const d of [
        ...pair,
        ...r.drivers.filter((d) => !pair.includes(d)),
      ]) {
        const row = document.createElement("div");
        row.className = "finishRow" + (pair.includes(d) ? " chosen" : "");
        const title = document.createElement("b"),
          bar = document.createElement("i"),
          gap = document.createElement("span");
        title.textContent = d[2] + "  " + d[0];
        gap.textContent =
          d[2] === "1"
            ? "Winner"
            : d[5]
              ? "+" + d[5] + " lap" + (d[5] === 1 ? "" : "s")
              : time(d) != null
                ? "+" + (time(d) / 1000).toFixed(3) + " s"
                : d[6] || d[2];
        bar.style.setProperty(
          "--gap",
          Math.max(0, (100 * (time(d) || 0)) / max) + "%",
        );
        row.append(title, bar, gap);
        list.append(row);
      }
    }
    render();
  });
}
