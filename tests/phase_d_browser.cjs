// Run against the exact private output. All outside requests are blocked or explicitly stubbed.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const engine = process.env.TEST_ENGINE || "chromium",
  base = "https://private-staging.test/";
const target = process.env.STAGED_FILES,
  full = process.env.F1_ORIGINAL_ZIP,
  shots = process.env.SHOTS;
assert(target && fs.readFileSync(path.join(target, "history.html"), "utf8").includes("race-context.js"));
const axe = process.env.AXE_CORE;
const sample = (date, lat = 26.03, lon = 50.51) => ({
  latitude: lat,
  longitude: lon,
  utc_offset_seconds: 0,
  daily_units: {
    time: "iso8601",
    temperature_2m_min: "°C",
    temperature_2m_max: "°C",
    precipitation_sum: "mm",
  },
  daily: { time: [date], temperature_2m_min: [18], temperature_2m_max: [27], precipitation_sum: [1.2] },
});
(async () => {
  const b = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium"
        ? process.env.LOCAL_CHROME || undefined
        : process.env.TEST_ENGINE_PATH || undefined,
  });
  try {
    console.log(engine, b.version());
    const page = await b.newPage({
      viewport: { width: 1280, height: 950 },
      reducedMotion: "reduce",
      colorScheme: "dark",
    });
    page.setDefaultTimeout(16000);
    const l = (sel) => page.locator(sel),
      errors = [],
      weather = [],
      requests = [];
    let fault = "",
      mode = "good";
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (r) => {
      const url = new URL(r.request().url());
      if (["archive-api.open-meteo.com", "api.open-meteo.com"].includes(url.hostname)) {
        weather.push(url.href);
        assert(!r.request().headers().referer && !r.request().headers().cookie);
        if (mode === "fail") return r.fulfill({ status: 503, body: "Offline" });
        const p = url.searchParams;
        const data = sample(p.get("start_date") || "2027-03-14", +p.get("latitude"), +p.get("longitude"));
        if (mode === "bad") data.daily_units.precipitation_sum = "inch";
        if (mode === "slow") await new Promise((resolve) => setTimeout(resolve, 600));
        return r.fulfill({ json: data, headers: { "access-control-allow-origin": "*" } });
      }
      if (url.origin !== new URL(base).origin) {
        errors.push("outside request " + url.origin);
        return r.abort();
      }
      if (fault && url.pathname.endsWith(fault)) return r.fulfill({ status: 404, body: "Unavailable" });
      if (url.pathname.endsWith(".gz")) requests.push(url.pathname);
      return require("./staged_files.cjs")(r, base);
    });
    const open = async (y = 2024, n = 7) => {
      const before = requests.length;
      await page.goto(base + "history.html?year=" + y + "&round=" + n + "&type=race");
      await l("#event-body").waitFor();
      assert.equal(requests.length - before, 3);
      assert((await l("#standings tr").count()) > 0);
      if (!fault) await l("#weekend").waitFor();
    };
    const fit = async () =>
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    const shot = async (name, selector) => {
      if (!shots || engine !== "chromium") return;
      const file = path.join(shots, name + ".png");
      if (selector) await l(selector).screenshot({ path: file, animations: "disabled", timeout: 15000 });
      else await page.screenshot({ path: file, animations: "disabled" });
    };
    const scan = async (label) => {
      if (!axe || engine !== "chromium") return;
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axe });
      const report = await page.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        });
        return {
          fails: r.violations.map((x) => [
            x.id,
            x.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
          ]),
          pass: r.passes.length,
          manual: r.incomplete.map((x) => x.id),
        };
      });
      console.log(label, "axe", JSON.stringify(report));
      assert.deepEqual(report.fails, []);
    };
    await open();
    console.log("Imola", await l("#measured").innerText());
    assert.match(await l("#measured").innerText(), /25.4 °C air · 45.3 °C track/);
    assert.match(await l("#finding").innerText(), /5\.299/);
    assert.equal(weather.length, 0);
    await shot("Imola-desktop");
    const widthList =
      engine === "chromium" ? [320, 390, 768, 844, 1024, 1280, 1440, 1920] : [320, 390, 768, 1280];
    for (const width of widthList) {
      await page.setViewportSize({ width, height: 900 });
      await l("#schedule-panel").evaluate((el) => (el.open = true));
      await fit();
      assert(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
      if (width === 390) await shot("mobile-calendar", "#schedule-panel");
      await l("#schedule-panel").evaluate((el) => (el.open = false));
    }
    console.log("Reduced motion, no overflow", widthList.join(","));
    await page.setViewportSize({ width: 1280, height: 970 });
    await open(2020, 15);
    const gp = await l("#geometry").getAttribute("d");
    assert(gp.length > 200);
    assert.match(await l("#schematic").innerText(), /bahrain-1/);
    assert.match(await l("#historic").innerText(), /Historical estimate/);
    await shot("Bahrain-GP", "#weekend");
    await l("#other-track").focus();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/*round=16*");
    await l("#weekend").waitFor();
    const outer = await l("#geometry").getAttribute("d");
    assert(outer.length > 200 && outer !== gp);
    assert.match(await l("#schematic").innerText(), /bahrain-3/);
    assert.match(await l("#venue").innerText(), /3.543/);
    await shot("Sakhir-outer", "#weekend");
    await l("#schedule-panel summary").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    assert(await l("#future-race").evaluate((e) => document.activeElement === e));
    const times = () => l("#utc-times tr:last-child time").allTextContents();
    assert.deepEqual(await times(), ["14 Mar\n15:00", "14 Mar\n18:00", "14 Mar\n11:00"]);
    await l("#clock-zone").selectOption("Asia/Kolkata");
    assert.deepEqual(await times(), ["14 Mar\n15:00", "14 Mar\n18:00", "14 Mar\n20:30"]);
    assert.match(await l("#forecast").innerText(), /unavailable/);
    await shot("2027-schedule", "#schedule-panel");
    await scan("Weekend");
    for (let i = 1; i <= 24; i++) {
      await l("#future-race").selectOption(String(i));
      assert.equal(await l("#utc-times tr").count(), 5);
      if (i === 22) assert.deepEqual((await times()).slice(0, 2), ["21 Nov\n04:00", "20 Nov\n20:00"]);
    }
    console.log("Bahrain, Sakhir, keyboard, T06, 24 rounds, Las Vegas rollover OK");
    await open(2023, 1);
    const pick = async (name) => {
      const i = await l("#crew").evaluate(
        (e, name) => [...e.options].find((o) => o.text.includes(name))?.value,
        name,
      );
      assert(i !== undefined, name);
      await l("#crew").selectOption(i);
    };
    await pick("Fernando Alonso");
    assert.match(await l("#car-description").innerText(), /AMR23[\s\S]*M14/);
    await shot("Alonso-2023", "#weekend");
    await pick("· Test");
    assert.match(await l("#car-description").innerText(), /Test driver/);
    await open(1950, 1);
    const crew = await l("#crew option").allTextContents();
    assert.equal(new Set(crew).size, crew.length);
    await pick("Fred Agabashian · Kurtis Kraft");
    assert.match(await l("#car-description").innerText(), /KK1000[\s\S]*KK3000[\s\S]*3.0 L4 S[\s\S]*4.5 L4/);
    await shot("Options-1950", "#weekend");
    await open(1996, 10);
    assert.match(await l("#schematic").innerText(), /Exact variant unavailable/);
    await open(2026, 16);
    assert.match(await l("#schematic").innerText(), /sepang-1/);
    await open(2024, 5);
    assert.match(await l("#schematic").innerText(), /shanghai-1/);
    await page.evaluate(() =>
      window.RaceContext.render(
        { year: 1950, round: 1, turns: 8, name: "Test", place: "UK", date: "1950-05-13" },
        [null],
      ),
    );
    assert(await l("#garage-heading").isHidden());
    assert(await l("#track-heading").isVisible());
    await page.evaluate(() =>
      window.RaceContext.render(
        { year: 1950, round: 1, turns: 8, name: "Test", place: "UK", date: "1950-05-13" },
        undefined,
      ),
    );
    assert.match(await l("#schematic").innerText(), /unavailable/);
    assert.match(await l("#car-description").innerText(), /No season/);
    assert.match(await l("#historic").innerText(), /unavailable/);
    assert((await l("#standings tr").count()) > 0);
    fault = "race-context.js";
    await open();
    assert(await l("#weekend").isHidden());
    assert.match(await l("#finding").innerText(), /5\.299/);
    fault = "";
    console.log("Role, options, missing context module and missing fields OK");
    await open(2024, 7);
    assert.equal(weather.length, 0);
    const hist = l("#historic button"),
      info = l("#historic p");
    await hist.click();
    await page.waitForFunction(() => document.querySelector("#historic p").textContent.includes("checked"));
    assert.match(await info.innerText(), /18–27 °C/);
    assert.equal(weather.length, 1);
    await open();
    assert.match(await info.innerText(), /saved/);
    assert.equal(weather.length, 1);
    await page.evaluate(() => {
      const k = "ri-weather-v1",
        arr = JSON.parse(localStorage.getItem(k));
      arr[0].time -= 31 * 86400000;
      localStorage.setItem(k, JSON.stringify(arr));
    });
    await open();
    assert.match(await info.innerText(), /stale/);
    mode = "fail";
    await hist.click();
    await page.waitForFunction(() =>
      document.querySelector("#historic p").textContent.includes("unavailable"),
    );
    assert.match(await info.innerText(), /stale/);
    await shot("Stale-outage", "#weekend");
    mode = "bad";
    await open(2023, 1);
    await hist.click();
    await page.waitForFunction(() =>
      document.querySelector("#historic p").textContent.includes("unavailable"),
    );
    assert.doesNotMatch(await info.innerText(), /18–27/);
    mode = "slow";
    await hist.click();
    await l("#season").selectOption("1950");
    await page.waitForFunction(() => document.querySelector("#venue").textContent.includes("1950"));
    await page.waitForTimeout(650);
    assert.match(await info.innerText(), /1950-05-13/);
    mode = "good";
    await page.clock.setFixedTime(new Date("2027-03-01T01:00:00Z"));
    await open();
    await l("#schedule-panel summary").click();
    await l("#forecast button").click();
    await page.waitForFunction(() => document.querySelector("#forecast p").textContent.includes("checked"));
    assert.match(await l("#forecast").innerText(), /Forecast · Sakhir · 2027-03-14/);
    assert.match(weather.at(-1), /api\.open-meteo\.com\/v1\/forecast/);
    console.log(
      "No automatic requests, cache hit, stale outage, bad units, race switch, in-window forecast with fixtures OK",
    );
    if (full && engine === "chromium") {
      await open(1988, 1);
      await l("#zip").setInputFiles(full);
      await l("#review").waitFor({ timeout: 45000 });
      await l("#review summary").click();
      assert.equal(await l("#variants tr").count(), 119);
      assert.match(await l("#evidence-summary").innerText(), /43 of 119/);
      await l("#first").fill("1");
      await l("#last").fill("60");
      await l("#use-review").click();
      assert.match(await l("#finding").innerText(), /9\.873/);
      await l("#use-review").click();
      assert.doesNotMatch(await l("#finding").innerText(), /9\.873/);
      await l("#review summary").scrollIntoViewIfNeeded();
      await shot("Brazil-1988");
      await page.setViewportSize({ width: 320, height: 760 });
      await fit();
      await scan("Local review");
      await l("#season").selectOption("1989");
      await page.waitForFunction(() =>
        document.querySelector("#evidence-summary").textContent.includes("57 of 153"),
      );
      assert.equal(await l("#use-review").getAttribute("aria-pressed"), "false");
      console.log("Original ZIP, 272 disputed keys, 100 optional durations, comparison reversal OK");
    }
    await page.addInitScript(() => {
      for (const k of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, k, {
          get() {
            throw new DOMException("Denied", "SecurityError");
          },
        });
    });
    await open();
    await hist.click();
    await page.waitForFunction(() => document.querySelector("#historic p").textContent.includes("checked"));
    await fit();
    assert.deepEqual(errors, []);
    console.log("Storage blocked, no uncaught page errors OK");
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
