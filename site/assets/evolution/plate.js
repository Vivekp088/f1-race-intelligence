// Ink and labels are native content. Enhance them with a single accessible reader.
(() => {
  const root = document.querySelector(".mcl-sheet");
  const dialog = root?.querySelector("#fig-reader");
  if (!dialog || !dialog.showModal) return;
  const all = (selector) => Array.from(root.querySelectorAll(selector));
  const notes = all(".fig-note"),
    labels = all("[data-fig]");
  const views = all("[data-projection]"),
    modes = all("[data-proj]");
  const slot = root.querySelector("#fig-slot"),
    list = root.querySelector("#figures");
  const caption = root.querySelector("#fig-label");
  let current = -1,
    returnTo;
  const point = (id) => {
    for (const el of all("[data-point]"))
      el.classList.toggle("picked", el.dataset.point === id);
  };
  function show(n) {
    current = (n + notes.length) % notes.length;
    const note = notes[current];
    slot.replaceChildren(note);
    note.querySelector("img").loading = "eager";
    caption.textContent =
      current +
      1 +
      " / " +
      notes.length +
      " · " +
      note.querySelector("h3").textContent;
    if (!dialog.open) dialog.showModal();
    slot.scrollTop = 0;
    point(String(current));
  }
  function project(mode) {
    for (const view of views) view.hidden = view.dataset.projection !== mode;
    for (const button of modes)
      button.setAttribute("aria-pressed", String(button.dataset.proj === mode));
  }
  function readHash() {
    const n = notes.findIndex((note) => "#" + note.id === location.hash);
    if (n >= 0) {
      if (!dialog.open) returnTo = labels[n];
      show(n);
    } else if (dialog.open) dialog.close();
  }
  function select(n) {
    const note = notes[(n + notes.length) % notes.length];
    history.replaceState(null, "", "#" + note.id);
    readHash();
  }
  for (const label of labels) {
    label.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      select(Number(label.dataset.fig));
    });
    for (const ev of ["pointerenter", "focus"])
      label.addEventListener(ev, () => point(label.dataset.fig));
    for (const ev of ["pointerleave", "blur"])
      label.addEventListener(ev, () => point(null));
  }
  for (const button of all("[data-step]"))
    button.addEventListener("click", () =>
      select(current + Number(button.dataset.step)),
    );
  for (const button of modes)
    button.addEventListener("click", () => project(button.dataset.proj));
  root.querySelector("#fig-close").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (notes.some((note) => "#" + note.id === location.hash))
      history.replaceState(null, "", location.pathname + location.search);
    current = -1;
    returnTo?.focus({ preventScroll: true });
    point(returnTo?.dataset.fig);
  });
  window.addEventListener("hashchange", readHash);
  const print = root.querySelector("#plotPrint");
  print.hidden = false;
  print.addEventListener("click", () => window.print());
  project("cutaway");
  root.querySelector("#projections").hidden = false;
  list.hidden = true;
  readHash();
})();
