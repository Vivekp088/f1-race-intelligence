// Pin collisions depend on the projection and zoom. The Nearby button instead
// compares real circuit coordinates, even when a venue is behind the globe.
window.AtlasNearby = function ({canvas, races, places, selected, choose, pause}) {
  const dialog = document.createElement("dialog");
  if (!dialog.showModal) return { openCluster: () => false };
  dialog.id = "atlasNearby";
  dialog.setAttribute("aria-labelledby", "nearbyTitle");
  dialog.innerHTML = `
    <div>
      <div class="nearby-head">
        <h2 id="nearbyTitle"></h2>
        <button type="button" aria-label="Close circuit picker">×</button>
      </div>
      <div class="nearby-list"></div>
    </div>`;
  const heading = dialog.querySelector("h2");
  const list = dialog.querySelector(".nearby-list");
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
  document.body.append(dialog);

  const trigger = document.createElement("button");
  trigger.id = "nearbyCircuits";
  trigger.type = "button";
  trigger.textContent = "Nearby";
  trigger.setAttribute("aria-label", "Nearby circuits");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);
  document.getElementById("zoomIn").after(trigger);

  function option({i, km}) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.venue = i;
    const race = races[i];
    const round = document.createElement("span");
    round.textContent = "R" + String(race.round).padStart(2, "0");
    const name = document.createElement("strong");
    name.textContent = race.venue;
    button.append(round, name);
    const detail = document.createElement("span");
    if (i === selected()) {
      button.setAttribute("aria-current", "location");
      detail.textContent = "Selected";
    } else if (km != null) {
      detail.textContent = Math.round(km).toLocaleString() + " km";
    } else {
      detail.textContent = "→";
      detail.setAttribute("aria-hidden", "true");
    }
    button.append(detail);
    button.onclick = () => {
      dialog.close();
      choose(i);
    };
    return button;
  }

  function open(title, rows, opener) {
    if (dialog.open || !rows.length) return;
    pause();
    heading.textContent = title;
    list.replaceChildren(...rows.map(option));
    list.firstElementChild.autofocus = true;
    list.scrollTop = 0;
    dialog.onclose = () => opener.focus({preventScroll:true});
    dialog.showModal();
  }

  dialog.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = list.children;
    const i = Array.prototype.indexOf.call(buttons, event.target);
    let next;
    switch (event.key) {
      case "Home": next = 0; break;
      case "End": next = buttons.length - 1; break;
      case "ArrowUp": next = i > 0 ? i - 1 : buttons.length - 1; break;
      case "ArrowDown": next = (i + 1) % buttons.length; break;
      default: return;
    }
    event.preventDefault();
    buttons[next].focus();
  };

  function nearest(opener) {
    const current = selected();
    if (!places[current]) return;
    const rows = places.map((point, i) => ({
      i, km: 6371 * RaceGeo.geoDistance(places[current], point)
    })).filter(row => row.i !== current).sort((a,b) => a.km - b.km);
    open("Closest to " + races[current].venue, rows.slice(0, 5), opener);
  }
  trigger.onclick = () => nearest(trigger);
  canvas.setAttribute("aria-label", canvas.getAttribute("aria-label") + " Enter lists nearby circuits.");
  canvas.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    nearest(canvas);
  });

  function openCluster(event, pins, hit) {
    const width = canvas.clientWidth;
    const scale = width / 540;
    const touch = event.pointerType === "touch" || matchMedia("(pointer: coarse)").matches;
    const radius = touch ? 22 : 15;
    const rows = [];
    for (const {i, x, y} of pins) {
      // Projected points can fall outside the canvas after zooming.
      if (x < 0 || x > 540 || y < 0 || y > 540) continue;
      const distance = Math.hypot(x * scale - event.offsetX, y * scale - event.offsetY);
      if (distance < radius) rows.push({i, distance});
    }
    if (rows.length < 2 || !rows.some(row => row.i === hit)) return false;
    rows.sort((a,b) => a.distance - b.distance);
    open("Choose a circuit", rows, canvas);
    return true;
  }
  return {openCluster};
};
