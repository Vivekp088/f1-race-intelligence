(() => {
  const select = document.querySelector("#wb-round");
  if (!select) return;
  const update = () => {
    // The calendar lists every round in order. Build links from the numeric
    // position and leave the previous selection intact if the list is invalid.
    const round = select.selectedIndex + 1;
    if (round < 1 || String(round) !== select.value) return;
    const {dataset} = select.options[round - 1];
    for (const key of ["title", "date", "format", "plan"]) {
      document.getElementById("wb-" + key).textContent = dataset[key];
    }
    document.querySelector("#wb-map").src = dataset.map;
    document.querySelector("#wb-times").href = "../../calendar.html?round=" + round;
    document.querySelector("#wb-watch").href = "../tracks/#round-" + round;
  };
  select.disabled = false;
  select.addEventListener("change", update);
  update();
  const print = document.querySelector("#wb-print");
  print.hidden = false;
  print.addEventListener("click", () => window.print());
})();
