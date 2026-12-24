const assert = require("node:assert/strict"),
  path = require("node:path"),
  fs = require("node:fs");
const engine = process.env.LEARN_BROWSER || "chromium";
const base = "https://vivekp088.github.io/f1-race-intelligence/";
const root = path.resolve(__dirname, "../dist/pages");
const course = require("../site/learn/course.json");
(async () => {
  const browser = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium" ? process.env.LOCAL_CHROME || undefined : undefined,
  });
  try {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 830 },
        colorScheme: width === 390 || width === 1024 ? "light" : "dark",
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(6500);
      await page.route("**/*", async (r) => {
        const u = r.request().url();
        if (!u.startsWith(base)) {
          if (/googletagmanager|clarity\.ms|google-analytics/.test(u))
            errors.push("unexpected analytics");
          return r.abort();
        }
        const file = new URL(u).pathname.slice(new URL(base).pathname.length);
        const asset = path.resolve(
          root,
          file + (!file || file.endsWith("/") ? "index.html" : ""),
        );
        if (!asset.startsWith(root + path.sep) || !fs.existsSync(asset)) {
          if (file.startsWith("learn/")) errors.push(file);
          return r.abort();
        }
        await r.fulfill({ path: asset });
      });
      async function fit(name) {
        await page.evaluate(() => document.fonts.ready);
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert.ok(extra <= 1, width + " " + name + " overflow " + extra);
        if (process.env.SHOTS && [320, 1440].includes(width))
          await page.screenshot({
            path: process.env.SHOTS + "/" + name + width + ".png",
          });
        if (process.env.AXE && width === 390) {
          await page.addScriptTag({ path: process.env.AXE });
          const violations = await page.evaluate(async () =>
            (await axe.run(document.querySelector("main"))).violations.map(
              (v) => [v.id, v.nodes[0].target],
            ),
          );
          if (violations.length)
            console.log("axe", name, JSON.stringify(violations));
        }
      }
      await page.goto(base + "learn/");
      await page.waitForSelector(".list a");
      await fit("learn");
      assert.equal(await page.locator(".list a").count(), 11);
      await page.fill("input[type=search]", "pit wall");
      assert.equal(await page.locator(".list a:visible").count(), 1);
      await page.click("#mode");
      for (const slug of [
        "glossary",
        ...course.map((l) => l.slug),
        "watch-along",
      ]) {
        await page.goto(base + "learn/" + slug + "/");
        if (slug === "glossary") await page.waitForSelector(".list");
        else {
          await page.waitForSelector(".bench select,.bench input");
          assert.equal(
            await page.getAttribute("#mode", "aria-pressed"),
            "true",
          );
          if (slug === "first-race") {
            await page.locator(".bench button").first().focus();
            await page.keyboard.press("Enter");
            assert.match(await page.innerText(".read:not(:empty)"), /P3/);
            await page.getByText("Mark reviewed", { exact: true }).click();
          }
          if (slug === "engineer") {
            await page.waitForSelector("textarea");
            await page.fill("textarea", "Risk of traffic");
            const download = page.waitForEvent("download");
            await page.getByText("Download call").click();
            const f = await download;
            assert.match(
              fs.readFileSync(await f.path(), "utf8"),
              /Risk of traffic/,
            );
          }
          if (slug === "telemetry")
            assert.match(await page.innerText(".bench"), /RPM/);
          if (slug === "watch-along")
            await page.waitForSelector(".bench details");
        }
        await fit(slug);
      }
      if (width === 320 || width === 1440) {
        for (const id of [10014, 9693, 10006]) {
          await page.selectOption(".bench select", String(id));
          await page.waitForSelector(".bench details");
          await page.getByText("Guided replay", { exact: true }).click();
          await page.waitForSelector("#jump option", { state: "attached" });
          await page.selectOption("#jump", { label: "Lap 22" });
          await page.waitForFunction(() =>
            document.querySelector("#watchNote").textContent.includes("Lap 22"),
          );
          await fit("replay" + id);
          await page.getByText("Back to Watch along").click();
          await page.waitForSelector(".bench details");
          assert.equal(await page.inputValue(".bench select"), String(id));
        }
      }
      await page.goto(base + "learn/");
      await page.waitForSelector(".list");
      assert.match(await page.innerText(".start"), /1 \/ 11/);
      assert.deepEqual(errors, []);
      console.log(engine, width, "passed");
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
