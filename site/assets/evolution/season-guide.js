(() => {
  const select = document.querySelector("#wb-round");
  if (!select) return;
  const update = () => {
    const {dataset, value} = select.selectedOptions[0];
    for (const key of ["title", "date", "format", "plan"]) {
      document.getElementById("wb-" + key).textContent = dataset[key];
    }
    document.querySelector("#wb-map").src = dataset.map;
    document.querySelector("#wb-times").href = "../../calendar.html?round=" + value;
    document.querySelector("#wb-watch").href = "../tracks/#round-" + value;
  };
  select.disabled = false;
  select.addEventListener("change", update);
  update();
  const print = document.querySelector("#wb-print");
  print.hidden = false;
  print.addEventListener("click", () => window.print());
})();
