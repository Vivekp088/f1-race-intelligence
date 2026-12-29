(() => {
  const study = document.getElementById("hw-study");
  if (!study) return;
  const face = study.querySelector("#hw-face");
  const pick = study.querySelector("#hw-pick");
  const notes = Array.from(study.querySelector("#hw-notes").children);
  const n = notes.length;
  function show(value) {
    const key = String(value);
    if (!notes[value - 1]) return;
    pick.value = key;
    face.querySelector("#hw-index").textContent = key.padStart(2,"0");
    face.querySelector("#hw-title").textContent = notes[value-1].querySelector("h3").textContent.split(" · ").pop();
    notes.forEach((note, i) => { note.hidden = i !== value - 1; });
    for (const part of face.querySelectorAll("[data-key]")) {
      part.classList.toggle("hw-lit", part.dataset.key === key);
    }
    study.querySelector("#hw-count").textContent = key.padStart(2, "0") + " / " + n;
  }
  pick.addEventListener("change", () => show(Number(pick.value)));
  study.querySelector("#hw-back").onclick = () => show((pick.selectedIndex + n - 1) % n + 1);
  study.querySelector("#hw-next").onclick = () => show((pick.selectedIndex + 1) % n + 1);
  face.addEventListener("click", e => {
    const control = e.target.closest("[data-key]");
    if (control) show(Number(control.dataset.key));
  });
  study.classList.add("hw-enabled");
  show(6);
  study.querySelector(".hw-tools").hidden = false;
})();
