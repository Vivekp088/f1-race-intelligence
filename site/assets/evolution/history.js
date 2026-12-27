(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const [record, eras] = JSON.parse(el("yearData").textContent);
  const models = new Map(record.map(r => [r.year, r]));
  const select = el("pickModel"), other = el("otherModel");
  const share = r => 100 * r.wins / r.races;
  const text = (tag, content) => {
    const node = document.createElement(tag);
    node.textContent = content;
    return node;
  };
  function renderBar(id, year) {
    const bar = text("span", "");
    bar.style.width = share(year) + "%";
    const track = text("div", "");
    track.append(bar);
    const caption = year.year + " · " + year.team + " · " + year.wins + " wins in " + year.races + " races";
    el(id).replaceChildren(text("span", caption), text("strong", share(year).toFixed(1) + "%"), track);
  }
  function photo(image,panel,credit,season) {
    const img = el(image), info = season.photo;
    el(panel).hidden = false;
    img.alt = season.car;
    img.onerror = () => { el(panel).hidden = true; };
    img.src = "../../assets/car-history/" + info.year + ".jpg";
    const source = text("a", info.author), license = text("a",info.license);
    if(info.file.startsWith("https://commons.wikimedia.org/wiki/File:")) source.href = info.file;
    if(info.url.startsWith("https://creativecommons.org/")) license.href = info.url;
    el(credit).replaceChildren(source, " · Wikimedia Commons · ", license);
  }
  el("secondPhoto").addEventListener("toggle",e=>{
    if(e.currentTarget.open) photo("otherPhoto","otherPanel","otherCredit",models.get(+other.value));
  });
  function update() {
    const r = models.get(+select.value), b = models.get(+other.value);
    el("prevModel").disabled = select.selectedIndex === 0;
    el("nextModel").disabled = select.selectedIndex === record.length - 1;
    for (const item of document.querySelectorAll("[data-pick]")) {
      if (+item.dataset.pick === r.year) item.setAttribute("aria-current", "true");
      else item.removeAttribute("aria-current");
    }
    el("featuredCar").textContent = r.year + " " + r.car;
    el("yearNote").textContent = r.note || r.team + " led the field with " + r.wins + " race wins.";
    photo("seasonPhoto","photoPanel","photoCredit",r);
    el("secondPhoto").querySelector("summary").textContent="Compare photos with the " + b.year + " " + b.car;
    if (el("secondPhoto").open) photo("otherPhoto","otherPanel","otherCredit",b);
    const [,title,story] = eras.filter(([y]) => y <= r.year).at(-1);
    el("seasonStory").replaceChildren(text("h2",title),text("p",story));
    renderBar("primaryBar",r);
    renderBar("otherBar",b);
    const d = share(r) - share(b);
    el("winGap").textContent = Math.abs(d) < 0.05 ? "The same win rate." :
      (d>0?r.year:b.year) + " leads by " + Math.abs(d).toFixed(1) + " percentage points.";
    const byDriver = new Map();
    for (const [round, names] of Object.entries(r.rounds)) {
      const name = names.join(" & ");
      if (!byDriver.has(name)) byDriver.set(name,[]);
      byDriver.get(name).push(round);
    }
    const list = el("winList");
    list.replaceChildren();
    for (const [name, rounds] of byDriver) {
      const entry = text("div","");
      entry.append(text("b",name),text("span", rounds.join(" · ")));
      list.append(entry);
    }
    el("yearResults").href = r.ref;
    const open = el("openCarYear");
    const inGarage = [2016,2020,2023,2025,2026].includes(r.year);
    open.textContent = inGarage ? "Explore in 3D" : "Compare regulations";
    open.href = inGarage ? "../?car=" + r.year + "#assembly" : "../../learn/history/#eras";
    const url = new URL(location.href);
    url.searchParams.set("year",r.year);
    url.searchParams.set("compare",b.year);
    history.replaceState(null,"",url);
  }
  function pick(year) {
    if (!models.has(year)) return;
    if (+other.value===year) other.value=select.value;
    select.value=String(year);
    update();
  }
  const params = new URLSearchParams(location.search);
  select.value = models.has(+params.get("year")) ? String(+params.get("year")) : "1950";
  const alt = +params.get("compare");
  other.value = models.has(alt) && alt!==+select.value ? String(alt) : (select.value==="2026" ? "1950" : "2026");
  for (const control of [select,other]) control.addEventListener("change", () => {
    if (select.value===other.value) {
      const swap = control === select ? other : select;
      const old = new URLSearchParams(location.search);
      swap.value = old.get(control === select ? "year" : "compare");
    }
    update();
  });
  el("prevModel").onclick = () => pick(+select.value-1);
  el("nextModel").onclick = () => pick(+select.value+1);
  for (const a of document.querySelectorAll("[data-pick]")) a.onclick=e=>{
    e.preventDefault(); pick(+a.dataset.pick);
  };
  const filter = el("filterYears"), rows = [...document.querySelectorAll("#yearIndex li")];
  el("filterModels").hidden=false;
  el("yearIndex").querySelector("p").textContent = "Choose a car to compare it above.";
  rows.forEach((row,i)=>{
    const link = row.querySelector("a");
    link.href="?year="+record[i].year;
    link.onclick = e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      pick(record[i].year);
      select.focus({preventScroll:true});
      el("yearLens").scrollIntoView({block:"start"});
    };
  });
  filter.oninput=()=>{
    const key = filter.value.trim().toLowerCase();
    let shown = 0;
    rows.forEach((row,i)=>{
      row.hidden = !(record[i].year+" "+record[i].car).toLowerCase().includes(key);
      if (!row.hidden) shown++;
    });
    el("carCount").textContent = shown ? shown + (shown===1?" season":" seasons") : "No matches. Try a year or team name.";
  };
  update();
  el("yearLens").hidden=false;
})();
