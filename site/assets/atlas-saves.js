// Save stable circuit IDs, never calendar positions. A round can change next year.
window.AtlasSaves = function ({races, selected, choose, pause}) {
  const key = "ri-circuits-v1";
  const lap = window.LapResume;
  const save = document.getElementById("saveCircuit");
  const heading = document.querySelector("#atlas .circuit-head");
  const tools = document.createElement("div");
  tools.className = "atlas-library";
  tools.innerHTML = `
    <a id="continueLap" hidden></a>
    <button type="button" id="savedCircuits" aria-haspopup="dialog" aria-controls="atlasSaved">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 6h12v15l-6-4-6 4zM8 2h12v15"/></svg>
      Saved <span></span>
    </button>`;
  heading.append(tools);
  const trigger = tools.querySelector("button");
  const resume = tools.querySelector("a");
  const dialog = document.createElement("dialog");
  dialog.id = "atlasSaved";
  dialog.setAttribute("aria-labelledby", "atlasSavedTitle");
  dialog.innerHTML = `
    <div>
      <div class="nearby-head">
        <h2 id="atlasSavedTitle">Saved circuits</h2>
        <button type="button" aria-label="Close saved circuits">×</button>
      </div>
      <div class="circuit-list"></div>
      <div class="resume-setting">
        <label><input id="keepLap" type="checkbox"> Remember my lap</label>
        <p>Save the driver, camera and position of your last 3D lap in this browser. Turn this off to forget the lap.</p>
        <a hidden></a>
      </div>
      <p class="save-feedback" role="status"></p>
    </div>`;
  document.body.append(dialog);
  const list = dialog.querySelector(".circuit-list");
  const remember = dialog.querySelector("input");
  const notes = dialog.querySelector(".save-feedback");
  const status = document.createElement("span");
  status.className = "save-notice";
  status.setAttribute("role", "status");
  save.after(status);

  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(data)) return new Set(races.map(r=>r.track_id).filter(id=>data.includes(id)));
    } catch { /* A denied storage request must leave the tour usable. */ }
    return new Set();
  }
  let ids = read();
  function syncSelection() {
    const race = races[selected()];
    if (!race) return;
    const saved = ids.has(race.track_id);
    save.setAttribute("aria-pressed", String(saved));
    save.querySelector("span").textContent = saved ? "Saved" : "Save";
    save.setAttribute("aria-label", (saved ? "Saved · Remove " : "Save ") + race.venue);
    trigger.querySelector("span").textContent = ids.size;
    trigger.setAttribute("aria-label", "Saved circuits (" + ids.size + ")");
    status.textContent = "";
  }

  function syncResume() {
    if (!lap) {
      remember.closest(".resume-setting").hidden = true;
      return;
    }
    remember.checked = lap.enabled();
    const last = lap.read();
    for (const link of [resume, dialog.querySelector("a")]) {
      link.hidden = !last;
      if (!last) {
        link.removeAttribute("href");
        link.textContent = "";
        continue;
      }
      link.href = lap.href(last);
      const detail = last.name + " · " + last.driver + " · Lap " + last.lap;
      link.textContent = "Resume " + (link === resume ? last.name : detail) + " →";
      link.setAttribute("aria-label", "Resume " + detail);
    }
  }

  function change(race, add) {
    const next = read();
    if (add) next.add(race.track_id);
    else next.delete(race.track_id);
    try {
      if (next.size) localStorage.setItem(key, JSON.stringify([...next]));
      else localStorage.removeItem(key);
    } catch {
      (dialog.open ? notes : status).textContent = "Allow storage in this browser to save circuits.";
      return false;
    }
    ids = next;
    syncSelection();
    return true;
  }

  function renderList() {
    list.replaceChildren();
    if (!ids.size) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "save-current";
      const race = races[selected()];
      add.textContent = "+ Save " + race.venue;
      add.onclick = () => {
        if (!change(race, true)) return;
        renderList();
        list.querySelector("button").focus();
      };
      list.append(add);
      return;
    }
    races.forEach((race, i) => {
      if (!ids.has(race.track_id)) return;
      const row = document.createElement("div");
      row.innerHTML = `<button type="button"><span></span><strong></strong></button>
        <button type="button">Remove</button>`;
      const [open, remove] = row.querySelectorAll("button");
      open.dataset.venue = i;
      open.querySelector("span").textContent = "R" + String(race.round).padStart(2,"0");
      open.querySelector("strong").textContent = race.venue;
      if (i === selected()) open.setAttribute("aria-current","location");
      open.onclick = () => {
        dialog.close();
        choose(i);
        document.getElementById("earth").focus({preventScroll:true});
        document.getElementById("earth").scrollIntoView({block:"nearest"});
      };
      remove.setAttribute("aria-label", "Remove " + race.venue);
      remove.onclick = () => {
        if (!change(race,false)) return;
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        if (!next) renderList();
        (next || list).querySelector("button").focus();
      };
      list.append(row);
    });
  }

  trigger.onclick = () => {
    pause();
    notes.textContent = "";
    renderList();
    syncResume();
    dialog.showModal();
  };
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  remember.onchange = () => {
    notes.textContent = lap.enable(remember.checked) ? "" : "This browser blocked saving your lap.";
    syncResume();
  };
  save.onclick = () => {
    pause();
    const race = races[selected()];
    change(race,!ids.has(race.track_id));
  };
  function refresh() {
    ids = read();
    syncSelection();
    syncResume();
    if (dialog.open) renderList();
  }
  window.addEventListener("storage", e => {
    if (!e.key || e.key === key || e.key === lap?.key) refresh();
  });
  window.addEventListener("pageshow",refresh);
  syncResume();
  return {syncSelection};
};
