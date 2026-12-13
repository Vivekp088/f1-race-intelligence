(() => {
  "use strict";
  if (!window.CSS?.supports("selector(:has(*))")) return;
  const byId = id => document.getElementById(id);
  const races = [...document.querySelectorAll('input[name="finish-race"]')].map(input => {
    const card = byId(input.id.replace("choice-", ""));
    return {input, city: input.labels[0].textContent,
      margin: parseFloat(card.querySelector(".finish-number").textContent)};
  });
  const selected = () => races.find(r => r.input.checked);
  const save = byId("save-race");
  const key = "race-intelligence:finishes:2025";
  let saved = [];
  let temporary = false;
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(ids)) saved = races.filter(r => ids.includes(r.input.id));
  } catch { temporary = true; }

  function render() {
    const active = selected();
    save.textContent = saved.includes(active) ? "Remove from comparison" : "+ Add to comparison";
    const list = byId("saved-finishes");
    list.replaceChildren();
    saved.sort((a, b) => a.margin - b.margin);
    for (const race of saved) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = race.city + " · " + race.margin.toFixed(3) + " s";
      chip.setAttribute("aria-pressed", String(active === race));
      chip.addEventListener("click", () => {
        race.input.click();
        race.input.focus({preventScroll: true});
      });
      list.append(chip);
    }
    const tip = saved.length > 1
      ? "Closest win first · " + (saved.at(-1).margin - saved[0].margin).toFixed(3) + " s between the widest and closest margins."
      : saved.length ? "Pick another race and add it to compare winning margins." : "Add two or more races to compare winning margins.";
    byId("finish-feedback").textContent = active.city + " selected. " + tip +
      (saved.length ? (temporary ? " Saved for this visit." : " Saved in this browser.") : "");
  }
  save.addEventListener("click", () => {
    const race = selected();
    saved = saved.includes(race) ? saved.filter(r => r !== race) : [...saved, race];
    try { localStorage.setItem(key, JSON.stringify(saved.map(r => r.input.id))); }
    catch { temporary = true; }
    render();
  });
  byId("random-race").addEventListener("click", () => {
    const others = races.filter(r => !r.input.checked);
    others[Math.floor(Math.random() * others.length)].input.click();
  });
  for (const race of races) race.input.addEventListener("change", render);
  window.addEventListener("pageshow", render);
  render();
  byId("finish-tools").hidden = false;
})();
