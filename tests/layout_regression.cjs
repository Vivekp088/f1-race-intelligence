// Reproduce the beginner banner and wind tunnel layouts in the deployed build.
const assert = require("node:assert/strict");
const files = require("./staged_files.cjs");
const host = "https://private-staging.test/";
const engine = process.env.TEST_ENGINE || "chromium";
const widths = [320, 390, 768, 1200, 1210, 1440, 2048];
(async () => {
  assert(process.env.STAGED_FILES);
  const browser = await require("playwright")[engine].launch(
    engine === "chromium"
      ? {
          executablePath: process.env.LOCAL_CHROME || undefined,
          args: ["--enable-unsafe-swiftshader"],
        }
      : {},
  );
  try {
    const p = await browser.newPage({
      reducedMotion: "reduce",
      hasTouch: true,
      colorScheme: "light",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (route) => files(route, host));
    await p.addInitScript(() => {
      localStorage.setItem("ri-reading-v1", "simple");
      localStorage.setItem("f1-race-intelligence-theme", "light");
      localStorage.setItem("vp-analytics-consent-f1-v3", "no");
    });
    const resize = async (width) => {
      await p.setViewportSize({ width, height: 940 });
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
    };
    const shot = async (name, selector, width) => {
      if (
        process.env.LAYOUT_SHOTS &&
        engine === "chromium" &&
        [390, 1440, 2048].includes(width)
      )
        await p
          .locator(selector)
          .screenshot({
            path: process.env.LAYOUT_SHOTS + "/" + name + "-" + width + ".png",
          });
    };
    for (const page of [
      "replay.html",
      "replay.html?guide=1&session=9693",
      "studio.html",
    ]) {
      await p.goto(host + page);
      const band = p.locator(".guideBand");
      await band.waitFor();
      for (const width of widths) {
        await resize(width);
        const [h, overflow] = await band.evaluate((el) => [
          el.offsetHeight,
          el.scrollWidth - el.clientWidth,
        ]);
        assert(
          h < (width >= 1200 ? 145 : 270) && overflow <= 1,
          JSON.stringify({ page, width, h, overflow }),
        );
        if (page === "replay.html") await shot("tips", ".guideBand", width);
        console.log(page, width, h);
      }
      await band.locator("button").click();
      assert(await band.isHidden());
      const corner = p.locator(".tips-corner");
      await corner.click();
      assert(await band.isVisible());
      await p.keyboard.press("Escape");
      assert(await corner.isVisible());
    }
    await p.goto(host + "car/?car=2025&view=tunnel#assembly");
    await p.locator("#windNote").waitFor();
    const model = await p.locator("#machine").isVisible();
    for (const width of widths) {
      await resize(width);
      const box = await p.locator(".rigLinks").evaluate((node) => {
        const link = node.querySelector('[href*="AERO-03"]');
        const range = document.createRange();
        range.selectNodeContents(link);
        return {
          lines: new Set(
            Array.from(range.getClientRects(), (r) => Math.round(r.top)),
          ).size,
          label: link.textContent,
          fit: [node, ...node.children].every(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
          badge: link.dataset.soon,
          dir: getComputedStyle(link).flexDirection,
        };
      });
      assert.equal(box.label.trim(), "Aero upgrades");
      assert(box.fit && box.lines <= 2, JSON.stringify({ width, box }));
      if (box.badge) assert.equal(box.dir, "column");
      if (model) {
        const [caption, heading, select] = await Promise.all(
          ["#inspectPart", "#components", ".system-pick"].map((s) =>
            p.locator(s).boundingBox(),
          ),
        );
        assert(
          caption && heading && caption.y + caption.height <= heading.y + 1,
        );
        if (width >= 1210)
          assert(
            Math.abs(caption.x - select.x) < 5,
            "Help belongs with the component picker",
          );
        await shot("instructions", "#inspectPart", width);
      }
      await shot("tunnel", ".rigLinks", width);
      console.log("tunnel", width, model ? "3D" : "2D", box.lines, "lines");
    }
    if (model) {
      const slider = p.locator("#spread");
      await slider.hover();
      await p.waitForTimeout(450);
      const hint = p.locator("#viewerHint");
      if (await hint.isVisible()) {
        const t = await hint.boundingBox(),
          links = await p.locator(".rigLinks").boundingBox();
        assert(t.x + t.width < links.x);
      }
      await slider.tap();
      assert(await hint.isHidden());
      assert.match(
        await slider.getAttribute("aria-describedby"),
        /spread-explained/,
      );
      await resize(390);
      await slider.hover();
      await p.waitForTimeout(420);
      assert(await hint.isHidden());
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
