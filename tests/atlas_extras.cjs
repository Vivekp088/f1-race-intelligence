// Exercise the same built assets and selectors as the 3D integration suite.
const assert = require("node:assert/strict");

exports.globe = async function (page, base) {
  const requests = [];
  const capture = req => requests.push(req.url());
  page.on("request", capture);
  await page.goto(base + "explore.html?round=12#atlas");
  await page.waitForSelector("#atlasProfile polyline", {state:"attached"});
  const heights = await page.evaluate(() => {
    const select = document.querySelector("#stop");
    return [...select.options].map(o => {
      select.value = o.value;
      select.dispatchEvent(new Event("change"));
      const line = document.querySelector("#atlasProfile polyline");
      const points = [...line.points].map(p=>p.y);
      return {
        n:points.length, start:points[0], end:points.at(-1),
        valid:points.every(y=>Number.isFinite(y) && y >= 0 && y <= 120),
        label:document.querySelector("#atlasProfile").getAttribute("aria-label"),
        relief:document.querySelector("#relief").textContent,
        venue:new URL(document.querySelector("#orbitLink").href).searchParams.get("venue")
      };
    });
  });
  assert.equal(heights.length,24);
  for (const [id, profile] of heights.entries()) {
    assert.equal(profile.venue,String(id));
    assert.equal(profile.n,121);
    assert.equal(profile.start,profile.end);
    assert(profile.valid);
    assert.match(profile.label,/Peak in sector [123]/);
    assert(profile.label.includes(profile.relief.replace("≈ ","")));
  }
  assert.match(heights[11].relief,/97 m/);
  assert.match(heights[14].relief,/26 m/);
  await page.selectOption("#stop","11");
  await page.click("#saveCircuit");
  assert.equal(await page.getAttribute("#saveCircuit","aria-pressed"),"true");
  await page.selectOption("#stop","7");
  await page.click("#nearbyCircuits");
  assert.equal(await page.locator("#atlasNearby [data-venue]").count(),5);
  await page.keyboard.press("Escape");
  await page.focus("#earth");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#atlasNearby[open]");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.click("#savedCircuits");
  await page.click('#atlasSaved [data-venue="11"]');
  assert.equal(await page.inputValue("#stop"),"11");
  await page.click("#saveCircuit");
  assert.equal(await page.getAttribute("#saveCircuit","aria-pressed"),"false");
  assert(!requests.some(u=>/three\.module|\/ride-\d+\.json|scenery-|pit-times\.json|\/geometry\//.test(u)));
  page.off("request",capture);
};

exports.direct = async function(page) {
  const requests = [];
  const record = req => requests.push(new URL(req.url()).pathname);
  page.on("request",record);
  try {
    const flight = await page.locator("#orbitLink").evaluate(a=>a.href);
    await page.click("#orbitLink");
    await page.waitForSelector("#three");
    await page.waitForSelector(".tv-id");
    await page.waitForSelector(".scene-loading",{state:"detached"});
    assert.equal(await page.inputValue("#venue"),"11");
    assert.equal(await page.inputValue("#camera"),"fly");
    assert.equal(await page.innerText("#rotate"),await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches) ? "Play" : "Pause");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    for (const path of ["/geometry/kit.js", "/geometry/widths.json", "/ride-11.json", "/scenery-2.b64",
                        "/three.module.min.js", "/three.core.min.js", "/layouts.js", "/reference.js"]) {
      assert.equal(requests.filter(u=>u.endsWith(path)).length,1,path);
    }
    assert.equal(requests.filter(u=>u.includes("/geometry/") && u.endsWith(".js")).length,1);
    assert(!requests.some(u=>/approach|city-\d+|pit-times/.test(u)));
    if (page.viewportSize().width === 390) {
      // A registered Studio service worker can handle the lap before a
      // page route sees it. Isolate only this fault injection from the worker.
      const retry = await page.context().browser().newPage({
        viewport:page.viewportSize(), reducedMotion:"reduce", serviceWorkers:"block"
      });
      try {
        const responses = [];
        retry.on("response", r=>{
          if (new URL(r.url()).pathname.endsWith("/ride-11.json")) responses.push(r.status());
        });
        const origin = new URL(".",flight).href;
        await retry.route("**/*", r=>require("./staged_files.cjs")(r,origin));
        await retry.route(/\/ride-11\.json(?:\?.*)?$/, r=>r.fulfill({status:503}), {times:1});
        await retry.goto(flight);
        await retry.waitForSelector("#three");
        await retry.waitForSelector(".tv-id");
        assert.deepEqual(responses,[503,200]);
      } finally {
        await retry.close();
      }
    }
  } finally {
    page.off("request",record);
  }
};

exports.resume = async function(page,base) {
  await page.goto(base+"studio.html?view=map&venue=5&camera=chase&layer=asphalt&at=33.123");
  await page.waitForSelector("#three");
  await page.waitForSelector(".tv-id");
  assert.equal(await page.evaluate(()=>LapResume.read()),null);
  await page.locator("#pickLap").evaluate(d=>{d.open=true;});
  await page.waitForFunction(()=>document.querySelector("#pilot3").options.length>10);
  const norris = await page.locator("#pilot3 option").evaluateAll(options=>options.find(o=>o.text.includes("Norris")).value);
  await page.selectOption("#pilot3",norris);
  await page.waitForFunction(()=>document.querySelector(".tv-id")?.textContent==="NOR" && !document.querySelector("#pits").disabled);
  await page.fill("#travel","358");
  await page.locator(".tour-settings:has(#rememberLap)").evaluate(d=>{d.open=true;});
  await page.click("#rememberLap");
  const lap = await page.evaluate(()=>LapResume.read());
  assert(lap?.custom && lap.driver==="NOR" && lap.camera==="chase" && lap.layer==="asphalt" && lap.at>0);
  await page.goto(base+"explore.html?round=12#atlas");
  await page.click("#continueLap");
  await page.waitForSelector("#three");
  await page.waitForFunction(()=>document.querySelector(".tv-id")?.textContent==="NOR");
  assert.equal(await page.inputValue("#camera"),lap.camera);
  assert.equal(await page.inputValue("#layer"),lap.layer);
  assert.equal(await page.inputValue("#travel"),"358");
  assert.equal(await page.inputValue("#lap3"),String(lap.lap));
  assert.equal(await page.innerText("#rotate"),"Play");
  await page.locator(".tour-settings:has(#rememberLap)").evaluate(d=>{d.open=true;});
  await page.click("#rememberLap");
  assert.equal(await page.evaluate(()=>localStorage.getItem(LapResume.key)),null);
};
