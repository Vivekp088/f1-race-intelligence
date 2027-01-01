// Each selected track has its own north-up outline in the same Web Mercator
// crop as the photograph. Never fetch a season-wide geometry bundle.
const captures = ["20261224", "20261126", "20261222", "20261222", "20261130", "20260926", "20261120", "20261204", "20261209", "20261129", "20261006", "20261127", "20261114", "20261206", "20261213", "20261011", "20261217", "20261031", "20261204", "20261218", "20261103", "20261210", "20261104", "20261206"];
export function openApproach(index, globe, [title, region, line], race, satellite = false) {
  const capture = captures[index];
  const captured = new Date(Date.UTC(2026,+capture.slice(4,6)-1,+capture.slice(6))).toLocaleDateString("en-GB", {
    day:"numeric", month:"short", year:"numeric", timeZone:"UTC"
  });
  if (race?.round !== index + 1) throw new Error("Missing calendar round");
  // A Saturday evening in Las Vegas is already Sunday in UTC.
  const date = new Date(race.end_date + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
  });
  const [, , distance, turns] = window.venues[index];
  const [x,y] = line.slice(1).split(" ",1)[0].split(",");
  const dialog = document.createElement("dialog");
  dialog.className = satellite ? "approach satellite" : "approach city";
  const tile = new URL(`assets/${satellite ? "approach" : "city"}-${index}.webp`, document.baseURI);
  dialog.style.setProperty("--tile", `url("${tile.href}")`);
  dialog.setAttribute("aria-label", "Flying to " + title);
  dialog.innerHTML = `
    <div class="flight-art" aria-hidden="true">
      <div class="flight-zoom">
        <svg viewBox="0 0 768 768">
          <image href="assets/${satellite ? "approach" : "city"}-${index}.webp" width="768" height="768"/>
          <path class="route-shadow"/>
          <path class="route-line" pathLength="1"/>
          <circle r="4.5" fill="#ff493b" stroke="white" stroke-width="2"/>
        </svg>
      </div>
    </div>
    <div class="flight-header"><span>Circuit tour  /  2027</span><button autofocus>Skip animation</button></div>
    <div class="flight-name"><small>Round ${String(race.round).padStart(2,"0")} <b> / </b> ${date}${race.sprint ? " <em>Sprint</em>" : ""}</small>
      <strong></strong><div class="flight-region"></div>
      <span>${distance.toFixed(3)} km <i></i> ${turns} turns</span>
      </div>
    <footer><span role="status">Approaching circuit</span>
      <div class="imagery-credit">
        ${satellite ? `Sentinel-2 · ${captured}<br>Contains modified Copernicus Sentinel data 2026` :
          `<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>
          <br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>`}
        <br><a href="assets/approach-license.txt" target="_blank" rel="noopener">Map and circuit credits</a>
      </div>
    </footer>`;
  document.body.append(dialog);
  dialog.querySelector(".flight-name strong").textContent = title;
  dialog.querySelector(".flight-region").textContent = region;
  dialog.querySelectorAll("path").forEach(path => path.setAttribute("d", line));
  const marker = dialog.querySelector("circle");
  marker.setAttribute("cx", x);
  marker.setAttribute("cy", y);
  if (globe) {
    const snapshot = document.createElement("canvas");
    snapshot.width = globe.width;
    snapshot.height = globe.height;
    snapshot.getContext("2d").drawImage(globe, 0, 0);
    const bounds=globe.getBoundingClientRect();
    snapshot.style.width=Math.min(bounds.width,bounds.height)+"px";
    snapshot.style.left=(bounds.left+bounds.width/2)+"px";
    snapshot.style.top=(bounds.top+bounds.height/2)+"px";
    dialog.prepend(snapshot);
    dialog.classList.add("from-globe");
  }
  dialog.showModal();
  const start = performance.now();
  let skipped = false, timer, wake, waiting = true;
  const close = () => {
    waiting = false;
    clearTimeout(timer);
    dialog.close();
    dialog.remove();
  };
  const skip = () => {
    skipped = true;
    close();
    wake?.(true);
    wake = null;
  };
  dialog.querySelector("button").onclick = skip;
  dialog.oncancel = skip;
  timer = setTimeout(() => {
    dialog.querySelector("[role=status]").textContent = "Loading circuit…";
  }, 3500);
  return {
    skip,
    get waiting() { return waiting; },
    finish(enter) {
      if (skipped || !waiting) return;
      clearTimeout(timer);
      wake = enter;
      timer = setTimeout(() => {
        wake = null;
        waiting = false;
        dialog.classList.add("landing");
        enter();
        timer = setTimeout(close, 830);
      }, Math.max(0, 2850 - (performance.now() - start)));
    }
  };
}
