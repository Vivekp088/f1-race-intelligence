// Use only a private build. No server, third-party analytics or provider requests.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const base = "https://private-staging.test/",
  root = process.env.STAGED_FILES;
assert(root && fs.readFileSync(path.join(root, "robots.txt"), "utf8").includes("Disallow: /"));
const engine = process.env.TEST_ENGINE || "chromium";
(async () => {
  const b = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium"
        ? process.env.LOCAL_CHROME || undefined
        : process.env.TEST_ENGINE_PATH || undefined,
  });
  try {
    console.log(engine, b.version());
    const p = await b.newPage({
      viewport: { width: 320, height: 760 },
      hasTouch: true,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    const l = (s) => p.locator(s),
      errors = [];
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => errors.push(e.message));
    let delay = 0,
      missing = false;
    await p.route("**/*", async (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== new URL(base).origin) {
        errors.push(url.origin);
        return r.abort();
      }
      if (url.pathname.endsWith(".gz")) {
        if (missing) return r.fulfill({ status: 503, body: "Temporarily unavailable" });
        if (delay) await new Promise((res) => setTimeout(res, delay));
      }
      return require("./staged_files.cjs")(r, base);
    });
    const fit = async () =>
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.goto(
      base +
        "studio.html?session=9515&view=director&drivers=NOR%2CVER&lap=54&t=4322.9&driver=NOR&cam=all&speed=30&labels=focus&tail=1",
    );
    await l("#tower button").first().waitFor();
    await p.waitForFunction(() => document.querySelector("#readout").textContent.includes("Lap 54"));
    assert.match(await l("#readout").innerText(), /Norris/i);
    assert((await l("#race-history").boundingBox()).height >= 44);
    assert.match(await l("#race-history").getAttribute("href"), /year=2024&round=7/);
    await fit();
    console.log("Saved link, lap 54, Norris, archive return link OK");
    delay = 350;
    await p.goto(base + "history.html?year=1950&round=1&type=race");
    await l("#event-body").waitFor();
    assert(await l("#analysis").isHidden());
    assert.equal(await l("#standings tr").count(), 23);
    const source = l(".ctx-links a:visible").first();
    await source.waitFor();
    assert((await source.boundingBox()).height >= 44);
    await fit();
    console.log("1950 results only at 320, delay 350 ms per archive request OK");
    missing = true;
    await l(".shortcuts a[href*='year=2024']").tap();
    await l("#failed").waitFor();
    assert.equal(await l("#standings tr").count(), 0);
    missing = false;
    delay = 0;
    await l("#retry").tap();
    await l("#event-body").waitFor();
    assert.match(await l("#finding").innerText(), /5\.299/);
    assert(
      await l("#standings")
        .innerText()
        .then((s) => s.includes("+0.725")),
    );
    assert((await l(".finish thead th").count()) === 4);
    await fit();
    console.log("Touch retry after 503, no stale result, Imola comparison OK");
    await l("#season").focus();
    await p.keyboard.press("Tab");
    assert(await l("#event").evaluate((e) => e === document.activeElement));
    if (!process.env.PREVIOUS) {
      await l("#schedule-panel summary").tap();
      await l("#future-race").waitFor();
      await fit();
      await p.setViewportSize({ width: 640, height: 950 });
      await p.addStyleTag({ content: "html{zoom:200%}" });
      await fit();
      assert(await l("#schedule-panel").evaluate((e) => e.open));
      assert.equal(await l("#utc-times tr").count(), 5);
      const overflow = await p.evaluate(() =>
        [...document.querySelectorAll("#history table")]
          .filter((e) => e.offsetWidth > 0 && e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.id || e.parentElement.className),
      );
      assert.deepEqual(overflow, []);
      console.log("Keyboard focus, touch schedule, 200% CSS zoom at 640 and table fit OK");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
