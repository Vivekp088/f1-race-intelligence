// A static, linkable directory. Choose a different figure without running WebGL.
(() => {
  const byId = (id) => document.getElementById(id);
  const pages = byId("pi-pages"),
    list = byId("pi-list");
  if (!pages || !list) return;
  const rows = [...list.querySelectorAll("a")];
  const cards = new Map(rows.map((row) => [row, byId(row.hash.slice(1))]));
  const system = byId("pi-filter"),
    search = byId("pi-search"),
    prev = byId("pi-prev"),
    next = byId("pi-next"),
    empty = byId("pi-empty");
  const simple = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  let current,
    shown = rows;
  // A held arrow key can change selection much faster than the browser
  // accepts History API writes. Draw every selection and persist the last.
  let lastWrite = -Infinity,
    pending;
  function bookmark() {
    const hash = current?.hash || "";
    if (hash === location.hash) return;
    try {
      history.replaceState(
        null,
        "",
        location.pathname + location.search + hash,
      );
      lastWrite = performance.now();
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
    }
  }
  function select(row, update = true) {
    if (current) {
      current.removeAttribute("aria-current");
      cards.get(current).classList.remove("is-current");
    }
    current = row;
    empty.hidden = !!row;
    list.hidden = !row;
    prev.disabled = next.disabled = shown.length < 2;
    if (row) {
      row.setAttribute("aria-current", "true");
      const card = cards.get(row);
      card.classList.add("is-current");
      const y = row.getBoundingClientRect(),
        box = list.getBoundingClientRect();
      if (y.top < box.top || y.bottom > box.bottom)
        list.scrollTop += y.top - box.top - (list.clientHeight - y.height) / 2;
    }
    const out = byId("pi-count");
    const speech = document.createElement("span");
    speech.className = "pi-spoken";
    speech.textContent = row
      ? " · " + cards.get(row).querySelector("h2").textContent
      : "";
    out.replaceChildren(
      shown.length + " " + (shown.length === 1 ? "part" : "parts"),
      speech,
    );
    clearTimeout(pending);
    if (update) {
      const wait = 400 - (performance.now() - lastWrite);
      if (wait > 0) pending = setTimeout(bookmark, wait);
      else bookmark();
    }
  }
  function filter() {
    const query = search.value.trim().split(/\s+/).map(simple);
    shown = rows.filter((row) => {
      const match =
        (!system.value || row.dataset.system === system.value) &&
        query.every((term) => simple(row.textContent).includes(term));
      row.hidden = !match;
      return match;
    });
    select(shown[0]);
  }
  function step(d) {
    if (shown.length)
      select(shown[(shown.indexOf(current) + d + shown.length) % shown.length]);
  }
  function restore() {
    search.value = "";
    system.value = "";
    shown = rows;
    for (const row of rows) row.hidden = false;
    select(rows.find((row) => row.hash === location.hash) || rows[0], false);
  }
  for (const row of rows)
    row.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      select(row);
    });
  list.addEventListener("keydown", (e) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "Home" || e.key === "End")
      select(e.key === "Home" ? shown[0] : shown[shown.length - 1]);
    else step(e.key === "ArrowDown" ? 1 : -1);
    current?.focus({ preventScroll: true });
  });
  search.oninput = filter;
  system.onchange = filter;
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  empty.querySelector("button").onclick = () => {
    search.value = "";
    system.value = "";
    filter();
    search.focus();
  };
  window.addEventListener("hashchange", restore);
  pages.dataset.ready = "true";
  document.querySelector(".pi-tools").hidden = false;
  restore();
})();
