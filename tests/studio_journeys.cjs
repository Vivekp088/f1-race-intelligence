// Serve dist/pages on port 8927. Uses only the saved OpenF1 snapshots.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const origin = "http://127.0.0.1:8927/";
  const browser = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (let width of [390, 1280]) {
      const p = await browser.newPage({
        viewport: { width, height: 900 },
        serviceWorkers: "block",
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      const errors = [];
      p.on("pageerror", (e) => {
        console.log(e.message);
        errors.push(e.message);
      });
      p.setDefaultTimeout(8000);
      await p.route("**/*", (r) =>
        r.request().url().startsWith(origin) ? r.continue() : r.abort(),
      );
      const fit = async () =>
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
        );
      await p.goto(
        origin +
          "studio.html?session=10014&lap=14&drivers=RUS,PIA&view=director",
      );
      await p.waitForSelector("#tower button");
      await fit();
      assert.match(await p.innerText("#readout"), /Lap 14/);
      await p.selectOption("select[aria-label='Seek to event']", { index: 1 });
      if (width <= 760) await p.click("#tool-switch");
      await p.click("#tab-strategy");
      await p.waitForSelector(".gap-window");
      await fit();
      const first = await p.innerText("#answer");
      const pit = await p.inputValue("#pit");
      await p.fill("#pit", "0");
      assert.match(await p.innerText("#answer"), /valid whole/);
      await p.fill("#pit", pit);
      assert.equal(await p.innerText("#answer"), first);
      assert.equal(await p.locator("#answer meter").count(), 10);
      const link = new URL(await p.locator("#answer a").getAttribute("href"));
      assert.equal(link.origin + link.pathname, origin + "studio.html");
      assert.deepEqual(Object.fromEntries(link.searchParams), {
        view: "heat",
        session: "10014",
        drivers: [await p.inputValue("#car"), await p.inputValue("#rival")].join(","),
        lap: pit,
      });
      await p.evaluate(() => {
        const car = document.querySelector("#car");
        car.append(new Option("Unknown", "UNK", true, true));
        car.dispatchEvent(new Event("input", {bubbles:true}));
      });
      assert.equal(await p.locator("#answer a").count(), 0);
      assert.match(await p.innerText("#answer"), /valid whole/);
      if (width <= 760) await p.click("#tool-switch");
      await p.click("#tab-heat");
      await p.fill("#rowFilter", "RUS");
      assert.equal(await p.locator("#grid tbody tr:visible").count(), 1);
      await p.click("#grid tbody tr:visible button");
      await p.waitForSelector("#tower button");
      await p.goto(origin + "replay.html?session=11436&drivers=VER,PIA&lap=24");
      await p.click("#load");
      await p.waitForSelector("#signal");
      await p.selectOption("#traceZoom", "2");
      for (const channel of ["throttle", "brake", "n_gear", "speed"]) {
        await p.selectOption("#signal", channel);
        await p.click("#pace");
      }
      await fit();
      assert.match(await p.innerText("#traceValue"), /VER .*km\/h at .*PIA /);
      if (await p.locator("#toLab:not([data-soon])").count()) {
          const transfer = new URL(await p.getAttribute("#toLab", "href"), origin);
          assert.equal(transfer.searchParams.get("venue"),"yas");
          assert.equal(transfer.searchParams.get("reference"),"VER");
          assert.equal(transfer.searchParams.get("comparison"),"PIA");
      }
      const before=Number(await p.inputValue("#cursor"));
      await p.locator("#cursor").press("ArrowRight");
      assert(Number(await p.inputValue("#cursor")) > before);
      await p.locator("#cursor").press("ArrowLeft");
      assert(Number(await p.inputValue("#cursor")) <= before + .01);
      await p.click("#paceTrends summary");
      await p.waitForSelector("#stintGraphs svg");
      assert.equal(await p.locator("#stintGraphs svg").count(),2);
      assert.equal(await p.inputValue("#trendLap"),"24");
      await p.locator("#trendLap").press("ArrowLeft");
      assert.match(await p.innerText("#trendNumber"),/^23 /);
      assert.match(await p.innerText("#stintGraphs"),/\d+\.\d{3} s/);
      await fit();
      if (await p.locator("#toLab:not([data-soon])").count()) {
          await p.click("#toLab");
          await p.waitForFunction(() => document.querySelector("#figureTitle")?.textContent.includes("Yas Marina"));
          assert.equal(await p.inputValue("[name=reference]"), "VER");
          assert.equal(await p.inputValue("[name=comparison]"), "PIA");
          await p.locator('#next a[href*="replay.html"]').click();
          await p.waitForSelector("#traceValue");
          await p.fill("#lap", "23");
          assert.match(await p.innerText("#toLab"), /different lap in Labs · Suzuka/);
      }
      await p.fill("#lap", "24");
      await p.click("#load");
      await p.waitForSelector("#traceValue");
      await p.click("#toStrategy");
      await p.waitForSelector(".gap-window");
      assert.equal(await p.inputValue("#car"), "VER");
      assert.equal(await p.inputValue("#rival"), "PIA");
      assert.match(await p.locator(".race-context").innerText(), /Lap 24/);
      await p.route("**/assets/notices.json", (r) => r.abort());
      await p.goto(origin + "studio.html?view=map");
      await p.waitForSelector("#three");
      assert(
        await p.evaluate(() => document.querySelector("#three").width > 100),
      );
      await p.evaluate(() =>
        document
          .querySelector("#three")
          .dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
      );
      await p.waitForSelector("#stage svg");
      assert.equal(await p.inputValue("#camera"), "2d");
      await p.selectOption("#camera", "orbit");
      await p.waitForSelector("#three");
      await p.route("**/three.module.min.js", (r) => r.abort());
      await p.reload();
      await p.waitForSelector("#stage svg");
      await p.waitForSelector("#out[aria-busy=false]");
      assert.equal(await p.inputValue("#camera"), "2d");
      assert.deepEqual(errors, []);
      console.log(
        width,
        "context, strategy, heatmap, channels and both failure paths OK",
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
