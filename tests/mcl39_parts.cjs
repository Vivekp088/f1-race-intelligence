// Check all named draw groups, the poster fallback, deep links and repeatability.
const pw = require("playwright"),
  assert = require("node:assert/strict");
const path = require("node:path"),
  fs = require("node:fs");
const base = "https://private-staging.test/",
  route = base + "car/",
  kind = process.argv[2] || "chromium";
assert(process.env.STAGED_FILES);
(async () => {
  const browser = await pw[kind].launch(
    kind === "chromium"
      ? {
          executablePath: process.env.LOCAL_CHROME,
          args: ["--enable-unsafe-swiftshader"],
        }
      : {},
  );
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 820 },
      reducedMotion: "reduce",
      hasTouch: true,
    });
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() > 399) errors.push(r.status() + " " + r.url());
    });
    p.on("request", (r) => requests.push(new URL(r.url()).pathname));
    p.setDefaultTimeout(20000);
    await p.route("**/*", (r) => require("./staged_files.cjs")(r, base));
    await p.goto(route + "blueprint/#brake");
    await p.waitForSelector("#fig-reader[open]");
    const ids = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".fig-lookup a"), (l) =>
        new URL(l.href).searchParams.get("piece"),
      ),
    );
    assert.equal(new Set(ids).size, 34);
    assert(!requests.some((s) => s.endsWith(".glb")));
    await p.tap('#fig-slot .fig-lookup [href*="piece=caliper-lf"]');
    await p.waitForURL(/\/car\/\?piece=caliper-lf/);
    await p.waitForFunction(
      () =>
        !document.querySelector("#benchCar")?.hidden ||
        /WebGL|3D is unavailable/.test(
          document.querySelector("#carMessage")?.textContent ?? "",
        ),
    );
    if (!(await p.isVisible("#machine"))) {
      assert.match(await p.innerText("#carMessage"), /WebGL|3D is unavailable/);
      assert(await p.isVisible("a.sheet-link"));
      assert.equal(
        await p.locator("#assembly .guide-grid details").count(),
        11,
      );
      assert.deepEqual(errors, []);
      console.log(
        kind,
        browser.version(),
        "illustrated fallback",
        await p.innerText("#carMessage"),
      );
      return;
    }
    assert.equal(await p.inputValue("#assemblyPiece"), "caliper-lf");
    await p.locator("#machine").scrollIntoViewIfNeeded();
    const result = await p.evaluate(
      async ({ ids, full }) => {
        const q = (s) => document.querySelector(s),
          sel = q("#assemblyPiece");
        const issue = [],
          active = [...sel.options].filter((o) => o.value),
          names = new Set(active.map((o) => o.label));
        const frame = () =>
          new Promise((d) =>
            requestAnimationFrame(() => requestAnimationFrame(d)),
          );
        const picks = full
          ? active
          : active.filter((o) => ids.includes(o.value));
        let signatures = new Set();
        for (const o of picks) {
          sel.value = o.value;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          await frame();
          const lens = q("#lensTitle");
          if (
            lens.textContent !== o.label ||
            !q("#isolate").checked ||
            !q("#pickPart").value ||
            !q("#spread").disabled ||
            new URL(location.href).searchParams.get("piece") !== o.value
          )
            issue.push(o.value);
          if (full) {
            // A composited `drawImage` copy would be empty after swap on many GPUs.
            // Measure one frame synchronously after the viewer paints instead.
            const canvas = q("#machine"),
              copy = document.createElement("canvas");
            copy.width = 96;
            copy.height = 64;
            const ctx = copy.getContext("2d", { willReadFrequently: true });
            canvas.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "ArrowRight",
                bubbles: true,
              }),
            );
            await new Promise((resolve) =>
              requestAnimationFrame(() => {
                ctx.drawImage(canvas, 0, 0, 96, 64);
                resolve();
              }),
            );
            const pixels = ctx.getImageData(0, 0, 96, 64).data;
            let ink = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) ink++;
            if (ink < 2) issue.push([o.value, "no pixels", ink]);
            signatures.add(copy.toDataURL());
          }
        }
        return {
          issues: issue,
          available: active.length,
          labels: names.size,
          verified: picks.length,
          targets: ids.every((v) => active.some((o) => o.value === v)),
          frames: signatures.size,
        };
      },
      { ids, full: kind === "chromium" },
    );
    console.log(kind, JSON.stringify(result).slice(0, 1050));
    assert.equal(result.available, 137);
    assert.equal(result.labels, 137);
    assert(result.targets);
    assert.deepEqual(result.issues, []);
    await p.selectOption("#assemblyPiece", "gear-3");
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("#assemblyPiece")?.value === "gear-3",
    );
    await p.tap("#lensToggle");
    assert(!(await p.isChecked("#isolate")));
    await p.tap("#homeCar");
    assert.equal(await p.inputValue("#assemblyPiece"), "");
    assert.equal(await p.inputValue("#carView"), "showroom");
    const img = async () => {
      await p.focus("#carView");
      await p.evaluate(
        () =>
          new Promise((d) =>
            requestAnimationFrame(() => requestAnimationFrame(d)),
          ),
      );
      return p.locator("#machine").screenshot();
    };
    const start = await img();
    for (let i = 0; i < 20; i++) {
      await p.selectOption("#carView", "exploded");
      await p.evaluate(
        () =>
          new Promise((d) =>
            requestAnimationFrame(() => requestAnimationFrame(d)),
          ),
      );
      await p.tap("#homeCar");
    }
    assert(start.equals(await img()), "assembled pose changed after cycling");
    assert.deepEqual(errors, []);
    console.log(
      kind,
      browser.version(),
      "deep link, reload, show car and pixel-identical reset after 20 cycles passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
