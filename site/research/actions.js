(() => {
  const one = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const article = location.pathname.match(/\/notes\/(bahrain|ferrari|following|tyres|pits)\/$/);
  // Shared comparisons use the article URL for its static social preview.
  // Only known study IDs can route back to the interactive lab.
  if (article && params.get("view") === "lab") {
    const target = new URL("../../", location.href);
    params.delete("view");
    params.set("study", article[1]);
    target.search = params.toString();
    location.replace(target.href);
    return;
  }
  const study = () => one("#studies [aria-current]")?.hash.slice(1) || article?.[1] || "index";

  function track(action) {
    if (location.hostname !== "vivekp088.github.io" ||
        !location.pathname.startsWith("/f1-race-intelligence/") ||
        typeof window.gtag !== "function" || window["ga-disable-G-QLDVV8LLSF"]) return;
    try {
      if (localStorage.getItem("vp-analytics-consent-f1-v3") === "yes")
        window.gtag("event", "research_" + action, {
          send_to: "G-QLDVV8LLSF", study_id: study(),
          page_location: location.origin + location.pathname
        });
    } catch { /* Storage is optional. */ }
  }
  async function copy(text, button, action) {
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied ✓";
      track(action);
      setTimeout(() => { button.textContent = original; }, 1700);
    } catch {
      window.prompt("Copy this text", text);
    }
  }
  document.addEventListener("click", e => {
    const link = e.target.closest("[data-action],#raw a[download]");
    if (link) track(link.dataset.action || "csv");
    const btn = e.target.closest("[data-copy]");
    if (btn) copy(location.origin + location.pathname, btn, "note_link");
  });
  if (!one("#study")) return;

  const controls = () => [...document.querySelectorAll("#controls input,#controls select")];
  function restore(control) {
    const v = params.get(control.id);
    if (v === null) return;
    if (control.tagName === "SELECT") {
      if ([...control.options].some(o => o.value === v)) control.value = v;
    } else if (/^-?\d+(\.\d+)?$/.test(v) && +v >= +control.min && +v <= +control.max) {
      const probe = control.cloneNode();
      probe.value = v;
      if (+probe.value === +v) control.value = v;
    }
  }
  const id = params.get("study");
  if (!location.hash && ids.includes(id)) {
    history.replaceState(null, "", location.pathname + location.search + "#" + id);
    route();
  }
  if (study() === id) {
    controls().forEach(restore);
    one("#controls").dispatchEvent(new Event("input"));
    const scrub = one("#scrub");
    if (scrub) {
      restore(scrub);
      scrub.dispatchEvent(new Event("input"));
    }
    const details = params.get("details");
    if (["method","raw"].includes(details)) {
      one("#" + details).open = true;
      requestAnimationFrame(() => one("#" + details).scrollIntoView());
    }
  }
  function sync() {
    one("#analysis").href = "notes/" + study() + "/";
  }
  sync();
  window.addEventListener("hashchange", () => {
    if (new URLSearchParams(location.search).has("study"))
      history.replaceState(null, "", location.pathname + location.hash);
    sync();
  });

  // Export the plotted samples directly, independently of viewport size or theme.
  function chart() {
    let state = chartState;
    if (study() === "bahrain") {
      state = ["Piastri’s advantage by lap (seconds)", bahrainRows.map(r => r[0]),
        [["Lap difference", "", bahrainRows.map(r => (r[5]-r[1])/1000)]]];
    }
    if (!state) return null;
    const [heading, labels, series] = state;
    const values = series.flatMap(s => s[2]).filter(Number.isFinite);
    const lo = Math.min(...values), hi = Math.max(...values,lo+.01);
    const x = i => 138 + 990*i/(labels.length-1);
    const y = v => 479 - 248*(v-lo)/(hi-lo);
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    function draw(type, attrs, value) {
      const node = document.createElementNS(svg.namespaceURI, type);
      for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
      if (value != null) node.textContent = value;
      svg.append(node);
    }
    svg.setAttribute("width",1200);
    svg.setAttribute("height",630);
    const text = (x,y,v,size=22,fill="#c1cad7",anchor="start") =>
      draw("text",{x,y,fill,"font-size":size,"font-family":"Arial,sans-serif","text-anchor":anchor},v);
    draw("rect",{width:1200,height:630,fill:"#0b0d10"});
    text(54,56,"THE RACE, DECODED    /    RESEARCH LAB    ·    " + one("#story .kicker").textContent);
    const result = one("#result h2").textContent;
    text(54,126,result,Math.min(49,1670/result.length),"white");
    text(54,186,heading,26);
    for (let i=0; i<=4; i++) {
      const v = lo + i*(hi-lo)/4;
      draw("path",{d:"M128 "+y(v)+"H1140",stroke:"#39404e"});
      text(115,y(v)+7,v.toFixed(2),21,"#c1cad7","end");
    }
    const index = one("#scrub") ? +one("#scrub").value : labels.indexOf(+one("#bahrainLap").value);
    draw("path",{d:"M"+x(index)+" 219V490",stroke:"white","stroke-dasharray":"5 5"});
    labels.forEach((l,i) => {
      const skip = Math.ceil(labels.length/11);
      if (i===labels.length-1 || (!(i%skip) && i<=labels.length-1-skip))
        text(x(i),522,l,21,"#c1cad7","middle");
    });
    series.forEach(([name, ,samples],j) => {
      const color = j ? "#ff857b" : "#80c3ff";
      text(661+j*250,186,"● "+name,23,color);
      let last = false;
      samples.forEach((v,i) => {
        if (Number.isFinite(v)) {
          if (last) draw("line",{x1:x(i-1),x2:x(i),y1:y(samples[i-1]),y2:y(v),stroke:color,"stroke-width":4});
          draw("circle",{cx:x(i),cy:y(v),r:i===index?9:4,fill:color});
        }
        last = Number.isFinite(v);
      });
    });
    text(54,588,"OpenF1 timing   /   Vivek Patel");
    text(1146,588,"vivekp088.github.io/f1-race-intelligence",22,"#c1cad7","end");
    return new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"});
  }

  one("#share-study").onclick = () => {
    const url = new URL("notes/" + study() + "/", location.href);
    url.searchParams.set("view", "lab");
    for (const field of [...controls(),one("#scrub")])
      if (field) url.searchParams.set(field.id,field.value);
    const title = one("#story h1").textContent;
    const summary = title + "\n" + one("#result h2").textContent + "\n" + url.href;
    const box = document.createElement("dialog");
    box.id = "share-box";
    box.setAttribute("aria-labelledby","share-title");
    box.innerHTML = `<div><h2 id="share-title">Share this study</h2><button>Close</button></div>
      <img alt="Chart preview"><label>Link with your settings<input readonly></label>
      <div><button class="copy">Copy link</button><button class="summary">Copy summary</button></div>
      <output aria-live="polite"></output>`;
    document.body.append(box);
    const input = box.querySelector("input");
    input.value = url.href;
    input.onfocus = () => input.select();
    box.querySelector("button").onclick = () => box.close();
    box.querySelector(".copy").onclick = e => copy(url.href,e.target,"copy_link");
    box.querySelector(".summary").onclick = e => copy(summary,e.target,"copy_summary");
    const actions = box.querySelector(".copy").parentElement;
    const status = box.querySelector("output");
    if (navigator.share) {
      const share = document.createElement("button");
      share.textContent = "Share…";
      share.onclick = async () => {
        try { await navigator.share({title,url:url.href}); track("share"); }
        catch (e) { if (e.name !== "AbortError") status.textContent = "Use Copy link instead."; }
      };
      actions.append(share);
    }
    const urls = [];
    function download(blob, ext) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      urls.push(a.href);
      a.textContent = ext.toUpperCase()+" ↓";
      a.download = "race-"+study()+"."+ext;
      a.dataset.action = ext;
      actions.append(a);
      return a.href;
    }
    const img = box.querySelector("img");
    const data = chart();
    if (data) {
      img.alt = title+" "+one("#result h2").textContent;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 630;
        canvas.getContext("2d").drawImage(img,0,0);
        canvas.toBlob(blob => { if (blob && box.isConnected) download(blob,"png"); });
      };
      img.src = download(data,"svg");
    } else {
      img.remove();
      status.textContent = "No matching laps to chart. Try a wider selection.";
    }
    box.onclose = () => { urls.forEach(u => URL.revokeObjectURL(u)); box.remove(); };
    box.showModal();
    track("share_open");
  };
})();
