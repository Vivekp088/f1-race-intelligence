// Integrated private staging checks using the real renderer and Web Audio.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const route = require("./staged_files.cjs");
const base = "https://private-staging.test/";
assert(process.env.STAGED_FILES);
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1366, height: 924 },
      colorScheme: "dark",
      reducedMotion: "reduce",
    });
    const errors = [],
      requests = [];
    p.setDefaultTimeout(20000);
    p.on("request", (r) => requests.push(r.url()));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) => route(r, base));
    await p.addInitScript(() => {
      // Observe real nodes without substituting the renderer or the audio graph.
      window.graphs = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...args) {
          super(...args);
          this.voices = [];
          window.graphs.push(this);
        }
        createOscillator() {
          const o = super.createOscillator();
          this.voices.push(o);
          return o;
        }
      };
    });
    await p.goto(base + "car/#components");
    const intro = p.locator("#components + p");
    assert(await intro.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1));
    const cards = p.locator(".guide-grid details");
    assert.equal(await cards.count(), 11);
    for (const card of await cards.all()) {
      assert.equal(await card.getAttribute("open"), null);
      const cover = card.locator("summary img");
      await cover.scrollIntoViewIfNeeded();
      assert(await cover.evaluate(async (img) => {
        await img.decode();
        return img.currentSrc.includes("/studies/") && img.naturalWidth > 0;
      }));
      assert.match(await card.locator(".bp-plate img").getAttribute("src"), /[/]plates[/]/);
    }
    await cards.first().locator("summary").click();
    assert(await cards.first().locator(".bp-plate").isVisible());
    await cards.first().locator("summary").click();
    await p.goto(base + "car/?piece=plank#assembly");
    await p.waitForSelector("#machine:visible");
    const $ = (s) => p.locator(s),
      btn = async (s) => $(s).click();
    const read = async (s) => $(s).innerText();
    const act = async (s, v) => $(s).selectOption(v);
    const draw = async () =>
      p.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
    assert.match(await read("#pieceSize"), /2[,.]?538 × 250 × 16 mm/);
    await act("#assemblyPiece", "skids");
    assert.match(await read("#pieceSize"), /10 mm thick/);
    for (const [id, expected] of [
      ["roof", 217],
      ["tyre-lf", 365],
      ["tyre-rr", 455],
    ]) {
      await act("#assemblyPiece", id);
      assert((await read("#pieceSize")).includes(" × " + expected + " × "));
    }
    await btn("#homeCar");
    const capture = async () => {
      await $("#machine").scrollIntoViewIfNeeded();
      await draw();
      return $("#machine").screenshot();
    };
    const dimensions=()=>$("#machine").evaluate(c=>[c.width,c.height]);
    // Give the picker and canvas the same scroll path as every change.
    // Earlier card responses can finish late. Measure request starts instead.
    await $("#carColors").scrollIntoViewIfNeeded();
    await $("#machine").scrollIntoViewIfNeeded();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForLoadState("networkidle");
    const start = await capture();
    const studioDimensions=await dimensions();
    const images = [start];
    const before = requests.length;
    for (const k of ["gulf","chrome","senna","stealth","mp48","heritage","vodafone","papaya"]) {
      await act("#carColors", k);
      const image = await capture();
      if (k === "papaya")
        assert(start.equals(image), "Papaya pixels changed on return");
      else {
        assert(!images.some((x) => x.equals(image)), k);
        images.push(image);
      }
      assert.equal(await $("#paintChip").getAttribute("data-scheme"), k);
      assert.equal(await $("#carView").inputValue(), "showroom");
    }
    // Full Chrome can revalidate the document icon after a history update.
    // Account for that specific, already loaded asset separately from the viewer.
    const mark = await $('link[rel="icon"]').evaluate(el => el.href);
    assert.equal(mark, base + "assets/mark.svg");
    assert(requests.slice(0, before).includes(mark));
    const during = requests.slice(before);
    console.log("Document icon requests during the run:", during.filter(url => url === mark).length);
    assert.deepEqual(during.filter(url => url !== mark), [], "Unexpected fetch while switching liveries");
    await btn("#studioLight");
    assert(!(await capture()).equals(start), "Studio reflections should respond");
    await btn("#studioLight");
    const restored = await capture();
    assert.deepEqual(await dimensions(),studioDimensions);
    assert(restored.equals(start), "Studio finish was not restored");
    await btn('[data-angle="bottom"]');
    assert(!(await capture()).equals(start));
    console.log(
      "Dimensions, underside and eight distinct paint schemes passed. Pixel-identical return, zero viewer requests per switch.",
    );
    assert.equal(await p.evaluate(() => graphs.length), 0);
    await act("#carView", "crank");
    assert.equal(await read("#crankRun"), "Play cycle");
    await btn("#crankSound");
    const measure = async (rpm) => {
      await p.waitForFunction(() => graphs.at(-1)?.state === "running");
      await p.waitForTimeout(380);
      const spectrum = await p.evaluate(() =>
        graphs.at(-1).voices.map((o) => o.frequency.value),
      );
      assert.equal(spectrum.length, 4);
      assert(Math.abs(spectrum[0] - rpm / 40) < 0.1, rpm + " vs " + spectrum);
      console.log(rpm + " rpm, paired pulse " + spectrum[0].toFixed(2) + " Hz");
    };
    const muted = async () =>
      p.waitForFunction(() => graphs.every((g) => g.state === "closed"));
    await measure(10200);
    await $("#crankSpeed").focus();
    await p.keyboard.press("Home");
    await measure(4000);
    await btn("#crankRun");
    await muted();
    await btn("#crankSound");
    await act("#carView", "drive");
    await muted();
    assert.equal(await read("#drivePlay"), "Play");
    await btn("#driveSound");
    const revs = async () =>
      Number((await read("#driveRpm")).replace(/\D/g, ""));
    const first = await revs();
    await measure(first);
    await btn("#driveUp");
    const next = await revs();
    assert(next < first);
    await measure(next);
    await btn("#driveDown");
    assert.equal(await revs(), first);
    await measure(first);
    await btn("#drivePlay");
    await muted();
    await btn("#driveSound");
    await btn("#driveReset");
    await muted();
    await btn("#driveSound");
    await act("#carView", "showroom");
    await muted();
    await act("#carView", "drive");
    await btn("#driveSound");
    await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await muted();
    console.log(
      "Real Web Audio, reduced motion, downshift, upshift, pause, reset, exit and pagehide passed",
    );
    await p.goto(base + "car/?piece=roof#assembly");
    await p.waitForSelector("#machine:visible");
    for (const w of [320, 390, 768, 1200, 1210, 1440, 2048]) {
      await p.setViewportSize({ width: w, height: 875 });
      await draw();
      const clipped = await p.evaluate(() => {
        const result = [];
        for (const el of document.querySelectorAll(
          "#benchCar button,#paintTools,#pieceSize,#paintHint,#benchCar .poses,#benchCar .part-detail",
        )) {
          if (!el.offsetWidth) continue;
          const r = el.getBoundingClientRect();
          if (
            el.scrollWidth > el.clientWidth + 2 ||
            r.left < 0 ||
            r.right > innerWidth + 1
          )
            result.push(el.id || el.textContent.slice(0, 35));
        }
        return result;
      });
      assert.deepEqual(clipped, [], "Width " + w + " " + clipped.join(","));
    }
    assert.deepEqual(errors, []);
    console.log("Mounted car controls fit at all 7 widths. No browser errors.");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
