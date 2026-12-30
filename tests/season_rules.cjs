// Check the comparison from a lesson, from a shared fragment and without JS.
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const files = require("./staged_files.cjs"),
  kind = process.env.TEST_ENGINE || "chromium";
const origin = "https://private-staging.test/",
  index = origin + "learn/engineering/";
assert(process.env.STAGED_FILES);
(async () => {
  const b = await require("playwright")[kind].launch(
    kind === "chromium" ? { executablePath: process.env.LOCAL_CHROME } : {},
  );
  let checks = 0,
    scans = 0;
  try {
    for (const js of [true, false]) {
      const p = await b.newPage({
        javaScriptEnabled: js,
        viewport: { width: 1920, height: 940 },
        colorScheme: "dark",
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await p.route("**/*", (r) => files(r, origin));
      await p.goto(index + "active-aero/");
      const $ = (s) => p.locator(s);
      const bottom = await $("#rules").evaluate((el) => {
        const parent = el.closest(".k-bottom"),
          grid = el.querySelector(".tf-rule-grid");
        return [
          getComputedStyle(parent).borderTopWidth,
          getComputedStyle(el).borderTopWidth,
          grid.lastElementChild.getBoundingClientRect().right >
            innerWidth * 0.88,
        ];
      });
      assert.deepEqual(bottom, ["1px", "0px", true]);
      await $(".tf-rules-link").click();
      await p.waitForURL(index + "#season-rules");
      await $("#se-view-0 img").first().scrollIntoViewIfNeeded();
      await p.waitForFunction(
        () => document.querySelector("#se-view-0 img")?.naturalWidth > 0,
      );
      assert.equal(await $(".se-table tbody tr").count(), 7);
      assert.match(await $(".se-table").textContent(), /726 kg/);
      assert.match(await $(".se-table").textContent(), /724 kg/);
      assert(!(await $(".se-table").textContent()).includes("768 kg"));
      if (js && process.env.AXE_CORE && kind === "chromium")
        await p.addScriptTag({
          content: fs.readFileSync(path.resolve(process.env.AXE_CORE), "utf8"),
        });
      for (const width of js
        ? [320, 390, 600, 768, 990, 1024, 1280, 1440, 2048, 2560]
        : [390, 1440]) {
        await p.setViewportSize({ width, height: 844 });
        if (js)
          await p.emulateMedia({ colorScheme: width % 3 ? "light" : "dark" });
        for (const layer of [1, 2, 0]) {
          await $("#se-" + layer).check();
          const profiles = $("#se-view-" + layer + " img");
          assert.equal(await profiles.count(), 2);
          assert.notEqual(await profiles.first().getAttribute("src"), await profiles.last().getAttribute("src"));
          for (const car of await profiles.all()) {
            await car.scrollIntoViewIfNeeded();
            if (js) await car.evaluate((el) => el.decode());
            else await p.waitForFunction((img) => img.complete && img.naturalWidth > 0, await car.elementHandle());
          }
          await p.waitForFunction(
            (n) =>
              document.querySelector("#se-view-" + n + " img").naturalWidth > 0,
            layer,
          );
          const state = await p.evaluate(() => {
            const read = (selector) =>
              Array.from(document.querySelectorAll(selector))
                .filter((el) => el.offsetWidth > 0)
                .map((el) => el.getBoundingClientRect());
            const r = read(".se-marks b");
            return [
              document.documentElement.scrollWidth <= innerWidth + 1,
              read("#season-rules figure").length,
              r.every((a, i) =>
                r
                  .slice(i + 1)
                  .every(
                    (b) =>
                      b.x >= a.right ||
                      b.right <= a.x ||
                      b.top >= a.bottom ||
                      b.bottom <= a.top,
                  ),
              ),
              r.every((a) => a.left >= 0 && a.right <= innerWidth + 1),
              Array.from(document.querySelectorAll(".se-table tbody th")).every(
                (el) => getComputedStyle(el).position === "static",
              ),
            ];
          });
          assert.deepEqual(
            state,
            [true, 1, true, true, true],
            kind + " " + width + " " + layer + " " + state,
          );
          if (
            js &&
            process.env.AXE_CORE &&
            kind === "chromium" &&
            [390, 1440].includes(width)
          ) {
            const hits = await p.evaluate(async () =>
              (
                await window.axe.run(document.querySelector("#season-rules"), {
                  runOnly: {
                    type: "tag",
                    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
                  },
                })
              ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
            );
            assert.deepEqual(hits, []);
            scans++;
          }
          checks++;
        }
      }
      if (!js) assert(await $("#se-wipe").isHidden());
      if (js) {
        for (const width of [390, 1440]) {
          await p.setViewportSize({ width, height: 900 });
          await $("#se-wipe").click();
          assert.equal(await $("#se-wipe").getAttribute("aria-pressed"), "true");
          for (const layer of [0, 1, 2]) {
            await $("#se-" + layer).check();
            const profile = $("#se-view-" + layer);
            const [a, b] = await profile.locator(".se-car img").evaluateAll(
              imgs => imgs.map(el => el.getBoundingClientRect().toJSON())
            );
            assert(a.width > 180 && a.height > 40);
            assert(Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1);
            assert(Math.abs(a.x + a.width * .216 - b.x - b.width * .233) < 2);
            const range = profile.locator(".se-swipe input");
            assert(await range.isVisible());
            await range.press("ArrowRight");
            assert.match(await range.getAttribute("aria-valuetext"), /^51% of 2025, 49% of 2026$/);
            await range.press("ArrowLeft");
          }
          await $("#se-wipe").click();
          assert(await $(".se-swipe").first().isHidden());
        }
        await p.goto(index + "#module-ideas");
        await p.waitForSelector(".k-modules[hidden]", { state: "attached" });
        await $('a[href="#season-rules"]').first().click();
        await p.waitForSelector("#season-rules", {state:"visible"});
        await p.waitForFunction(
          () =>
            Math.abs(
              document.querySelector("#season-rules").getBoundingClientRect()
                .top,
            ) < 75,
        );
        assert(await $("#season-rules").isVisible());
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log(
      JSON.stringify({
        kind,
        checks,
        scans,
        viaLesson: true,
        viaModule: true,
        withoutScripts: true,
      }),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
