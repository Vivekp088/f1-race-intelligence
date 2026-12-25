const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:8927/";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const width of [390, 1280, 320, 768, 1024, 1440, 1920]) {
      const p = await b.newPage({
        viewport: { width, height: 850 },
        hasTouch: width <= 768,
        reducedMotion: width === 1280 ? "no-preference" : "reduce",
        colorScheme: width === 390 ? "light" : "dark",
      });
      const errors = [],
        assets = [];
      p.setDefaultTimeout(7000);
      p.on("pageerror", (e) => errors.push(e.message)&&console.log(e.message));
      p.on("request", (r) => assets.push(r.url()));
      await p.route("**/*", (r) =>
        r.request().url().startsWith(base) ? r.continue() : r.abort(),
      );
      const fit = async () =>
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          width + " " + p.url(),
        );
      const shot = async (name, selector) => {
        if (process.env.SHOTS && [390, 1280].includes(width))
          await p.locator(selector).screenshot({
            path: process.env.SHOTS + "/" + name + "-" + width + ".jpg",
            quality: 72,
            type: "jpeg",
          });
      };
      await p.goto(base + "learn/car/#assembly");
      assert(!assets.some((url) => url.includes("three.module")));
      assert.equal(await p.locator("#assembly details").count(), 11);
      if (width < 769) await p.tap("#bootCar");
      else await p.click("#bootCar");
      await p.waitForSelector("#machine:visible");
      await p.waitForTimeout(270);
      await shot("car", "#benchCar");
      assert(await p.locator("#posterCar").isHidden());
      for (const mode of [
        "exploded",
        "cutaway",
        "systems",
        "blueprint",
        "showroom",
      ]) {
        await p.selectOption("#carView", mode);
        if (mode === "exploded")
          assert.equal(await p.inputValue("#spread"), "90");
        if (mode === "cutaway") assert(await p.isChecked("#openCar"));
        if (mode === "systems") assert(await p.inputValue("#pickPart"));
        if (mode === "blueprint") {
          await p.waitForSelector("#drawing circle", { state: "attached" });
          assert(await p.isVisible("#dimension"));
          assert((await p.locator("#drawing text").count()) >= 5);
        }
        if (["blueprint", "exploded"].includes(mode)) {
          await p.waitForTimeout(450);
          await shot(mode, ".car-frame");
        }
      }
      for (const angle of ["90", "180", "top", "0"])
        await p.click('[data-angle="' + angle + '"]');
      await p.click("#homeCar");
      await p.focus("#machine");
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("=");
      assert.equal(await p.inputValue("#sizeCar"), "110");
      await p.check("#openCar");
      for (let i = 1; i <= 11; i++) {
        await p.selectOption("#pickPart", { index: i });
        await p.check("#isolate");
        assert((await p.innerText("#inspectPart")).length > 100);
      }
      await p.click("#homeCar");
      await p.focus("#spread");
      await p.keyboard.press("End");
      await p.waitForTimeout(width === 1280 ? 1200 : 160);
      await shot("exploded", "#machine");
      await fit();
      await p.goto(base + "explore.html");
      await p.selectOption("#stop", "18");
      assert.match(await p.innerText("#place"), /Austin/);
      await p.focus("#earth");
      await p.keyboard.press("ArrowUp");
      await p.keyboard.press("+");
      await fit();
      await p.goto(base + "studio.html?view=globe&seasonTour=2027&stopTour=0");
      await p.waitForSelector("#arrival h2");
      const center = p
        .locator(".screen span")
        .filter({ hasText: "View center" });
      await p.click("#forth");
      await p.click("#forth");
      await p.click("#back");
      await p.waitForFunction(() =>
        document.querySelector(".screen").textContent.includes("21.639°N"),
      );
      assert.match(await p.innerText("#arrival"), /Jeddah/);
      await p.focus("#globe");
      await p.keyboard.press("ArrowUp");
      assert.match(await center.innerText(), /26.639°N/);
      await p.keyboard.press("+");
      await p.getByLabel("Routes", { exact: true }).uncheck();
      await p.keyboard.press("Tab");
      await p.getByRole("button", { name: "Recenter" }).click();
      await p.waitForFunction(() =>
        document.querySelector(".screen").textContent.includes("21.639°N"),
      );
      await shot("tour", ".tour .screen");
      await p.selectOption("#seasonTour", "2025");
      await p.waitForSelector("#stopTour option", { state: "attached" });
      await fit();
      if (width === 390) {
        await p.focus("#globe");
        for (let n = 0; n < 38; n++) await p.keyboard.press("ArrowUp");
        assert.match(await center.innerText(), /90.000°N/);
        for (let n = 0; n < 75; n++) await p.keyboard.press("ArrowRight");
        assert.doesNotMatch(await center.innerText(), /NaN/);
        await p.route("**/formula.glb", (r) => r.abort());
        await p.goto(base + "learn/car/");
        await p.click("#bootCar");
        await p.waitForFunction(() =>
          document.querySelector("#carMessage").textContent.includes("WebGL"),
        );
        assert(await p.isVisible("#posterCar"));
        await p.unroute("**/formula.glb");
        await p.route("**/three.module.min.js", (route) => route.abort());
        await p.goto(base + "learn/car/");
        await p.click("#bootCar");
        await p.waitForFunction(() =>
          document.querySelector("#carMessage").textContent.includes("WebGL"),
        );
        assert.equal(await p.locator("#assembly details").count(), 11);
      }
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, "assembly and tour passed");
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
