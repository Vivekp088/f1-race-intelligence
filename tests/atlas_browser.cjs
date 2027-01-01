const extras = require("./atlas_extras.cjs");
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
      p.setDefaultTimeout(20000); // Software WebGL can queue the first high-detail frame.
      p.on("pageerror", (e) => errors.push(e.message)&&console.log(e.message));
      p.on("request", (r) => assets.push(r.url()));
      await p.route("**/*", (r) =>
        require("./staged_files.cjs")(r, base),
      );
      const fit = async () =>
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          width + " " + p.url(),
        );
      const mapSettings = async (open) => {
        const settings = p.locator("#tour .tour-settings");
        if (await settings.evaluate(el => el.open) !== open)
          await settings.locator("summary").click();
        assert.equal(await p.isVisible("#layer"), open);
      };
      const shot = async (name, selector) => {
        if (process.env.SHOTS && [390, 1280].includes(width))
          await p.locator(selector).screenshot({
            path: process.env.SHOTS + "/" + name + "-" + width + ".jpg",
            quality: 72,
            type: "jpeg",
          });
      };
      if (width === 390) {
        await p.goto(base);
        const target = new URL(await p.getAttribute("#circuitLink", "href"), base);
        assert.equal(target.origin, new URL(base).origin);
        assert.equal(target.pathname, "/circuits/");
        assert.match(target.searchParams.get("round"), /^(?:[1-9]|1[0-9]|2[0-4])$/);
      }
      await p.goto(base + "learn/car/#assembly");
      await p.waitForURL("**/car/#assembly");
      assert(!assets.some((url) => url.includes("three.module")));
      assert.equal(await p.innerText("#assembly h1"), "2025 McLaren MCL39");
      assert.equal(await p.locator("#assembly details").count(), 11);
      if (width === 390) await p.tap("#posterCar");
      else if (width < 769) await p.tap("#bootCar");
      else await p.click("#bootCar");
      await p.waitForSelector("#machine:visible");
      await p.waitForTimeout(270);
      await shot("car", "#benchCar");
      assert(await p.locator("#posterCar").isHidden());
      assert(await p.locator(".turntable").isHidden());
      const frame = async () => {
        // Use the same focus target so the focus outline is not part of the comparison.
        await p.focus("#carView");
        await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        return p.locator("#machine").screenshot();
      };
      const baseline = width === 390 ? await frame() : null;
      for (const mode of [
        "exploded",
        "cutaway",
        "systems",
        "showroom",
      ]) {
        await p.selectOption("#carView", mode);
        if (mode === "exploded")
          assert.equal(await p.inputValue("#spread"), "90");
        if (mode === "cutaway") assert(await p.isChecked("#openCar"));
        if (mode === "systems") assert(await p.inputValue("#pickPart"));
        if (mode === "exploded") {
          await p.waitForTimeout(450);
          await shot(mode, ".car-frame");
          if (baseline && mode === "exploded") {
            const parts = await frame();
            assert(!baseline.equals(parts), "Assembly must move the parts");
            await p.click('[data-angle="90"]');
            assert(!parts.equals(await frame()), "Camera must change the rendered view");
            await p.click("#homeCar");
            assert.equal(await p.inputValue("#spread"), "0");
            assert(baseline.equals(await frame()), "Reset must restore the assembled car");
          }
        }
      }
      for (const angle of ["90", "180", "top", "0"])
        await p.click('[data-angle="' + angle + '"]');
      await p.click("#homeCar");
      await p.focus("#machine");
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("=");
      assert.equal(await p.inputValue("#sizeCar"), "110");
      await p.check("#isolate");
      assert.equal(await p.inputValue("#pickPart"), "engine");
      await p.click("#lensToggle");
      assert(!await p.isChecked("#isolate"));
      await p.click("#lensToggle");
      assert(await p.isChecked("#isolate"));
      await p.click("#homeCar");
      assert(!await p.isChecked("#isolate"));
      assert.equal(await p.inputValue("#pickPart"), "");
      await p.check("#openCar");
      assert.equal(await p.locator("#pickPart option").count(),12);
      for (let i = 1; i <= 11; i++) {
        await p.selectOption("#pickPart", { index: i });
        await p.check("#isolate");
        assert((await p.innerText("#inspectPart")).length > 100);
        const fragment = "#" + await p.inputValue("#pickPart");
        assert.equal(await p.getAttribute("#study", "href"), fragment);
        assert.equal(await p.locator(fragment + " .component-study svg").count(), 1);
      }
      await p.click("#study");
      await p.waitForSelector("#safety .component-study");
      await p.click("#homeCar");
      assert.equal(await p.getAttribute("#study", "href"), null);
      await p.focus("#spread");
      await p.keyboard.press("End");
      await p.waitForTimeout(width === 1280 ? 1200 : 160);
      await shot("exploded", "#machine");
      await fit();
      if (width === 390) {
        await p.evaluate(() => {
          const gl = document.getElementById("machine").getContext("webgl2");
          window.loseTest = gl.getExtension("WEBGL_lose_context");
          window.loseTest.loseContext();
        });
        await p.waitForSelector("#posterCar:visible");
        assert(await p.isHidden("#benchCar"));
        await p.evaluate(() => window.loseTest.restoreContext());
        await p.waitForSelector("#machine:visible");
        assert(await p.isHidden("#posterCar"));
        await p.click("#homeCar");
        assert(baseline.equals(await frame()));
      }
      assert.equal(await p.locator("#compounds,.tyre-guide").count(),0);
      await p.goto(base+"learn/tyres/");
      for (const [start, role] of [[1,"Soft"], [2,"Medium"], [3,"Hard"]]) {
        await p.click('[data-start="' + start + '"]');
        assert.equal(await p.getAttribute(".tyres li:nth-child(3)", "data-role"), role);
      }
      await fit();
      await p.goto(base + "studio.html?session=11436&view=dna&pilot=VER&compare=BEA");
      await p.waitForSelector("#pairedChart");
      const widths = await p.locator(".pair section").evaluateAll(items => items.map(e => e.offsetWidth));
      assert.equal(widths.length, 2);
      assert.equal(widths[0], widths[1]);
      assert(await p.locator(".pair .stats b").evaluateAll(items => items.every(e => e.scrollWidth <= e.clientWidth + 1)));
      assert.match(await p.innerText("#profiles"), /1:29.282/);
      assert.equal(await p.locator("#profiles tbody tr").count(), 58);
      await p.focus("#point");
      await p.keyboard.press("ArrowRight");
      assert.match(await p.getAttribute("#openPoint","href"), /lap=2$/);
      await p.selectOption("#scope", "season");
      assert.match(await p.innerText("#profiles"), /Grand Prix finishes through round 23/);
      assert.doesNotMatch(await p.innerText("#profiles"), /Brake on/);
      assert.equal(await p.locator("#profiles tbody tr").count(), 23);
      await p.reload();
      await p.waitForSelector("#pairedChart");
      assert.equal(await p.inputValue("#scope"), "season");
      assert.equal(await p.inputValue("#compare"), "BEA");
      await fit();
      if (width === 390 || width === 1280) {
        await p.goto(base + "replay.html?session=10006&lap=24&drivers=VER,NOR");
        const card = p.locator(".ri-dash").first();
        await card.waitFor();
        assert.equal(await p.locator(".ri-dash").count(), 2);
        async function seek(seconds) {
          await p.locator("#cursor").evaluate((el, time) => {
            el.value = time;
            el.dispatchEvent(new Event("input"));
          }, seconds);
        }
        await seek(0.4);
        assert.equal(await card.locator(".ri-actuator b").innerText(), "Open");
        assert.equal(await card.locator(".ri-speed strong").innerText(), "285");
        assert.equal(await card.locator(".ri-gear strong").innerText(), "7");
        assert.equal(await card.locator(".ri-inputs b").last().innerText(), "On*");
        await p.selectOption("#signal", "drs");
        await seek(7.5);
        assert.equal(await card.locator(".ri-actuator b").innerText(), "Eligible");
        await p.selectOption("#signal", "rpm");
        await seek(45);
        assert.match(await card.locator(".ri-current").innerText(), /S2/);
        await seek(92.5);
        assert.equal(await card.locator(".ri-speed strong").innerText(), "FIN");
        assert.equal(await card.locator(".ri-gear strong").innerText(), "—");
        await fit();
        await p.goto(base + "replay.html?session=11436&lap=24&drivers=VER,PIA,ANT,RUS,NOR");
        await card.waitFor();
        assert.equal(await p.locator(".ri-dash").count(), 5);
        assert.equal(await card.locator(".ri-tire").innerText(), "Medium · stint lap 10");
        // Playwright's accessibility state ignores hidden options. Check both native flags.
        assert.deepEqual(
          await p.locator("#signal option[value=drs]").evaluate((option) => [option.disabled, option.hidden]),
          [true, true],
        );
        assert.equal(await card.locator(".ri-actuator b").innerText(), "Not recorded");
        await seek(7.5);
        const baseSpeed = Number(await card.locator(".ri-speed strong").innerText());
        await p.selectOption("#units", "us");
        assert.equal(await card.locator(".ri-speed span").innerText(), "mph");
        assert.ok(Math.abs(Number(await card.locator(".ri-speed strong").innerText()) - baseSpeed / 1.609344) < 1);
        await p.selectOption("#signal", "accel");
        assert.match(await p.innerText("#unit"), /estimated/);
        await p.click("#sensorImport summary");
        await p.setInputFiles("#sensorFile", {
          name:"test.csv",mimeType:"text/csv",
          buffer:Buffer.from("session,driver,lap,t_s,longitudinal_g,lateral_g\n11436,VER,24,7,-2,1\n11436,VER,24,8,0,0")
        });
        await p.waitForSelector("#sensorReadout:visible");
        assert.equal(await p.inputValue("#signal"),"latG");
        assert.match(await p.innerText("#sensorReadout"), /1.00 g lateral/);
        await p.click("#sensorClear");
        assert.equal(await p.inputValue("#signal"),"accel");
        await p.click("#sensorImport summary");
        await p.click("#expand");
        assert.ok(await p.evaluate(() => document.getElementById("pace").getBoundingClientRect().top >=
          document.getElementById("traceControls").getBoundingClientRect().bottom - 1));
        await p.selectOption("#units", "metric");
        await fit();
      }
      if (width === 390 || width === 1280) {
        await p.goto(base + "studio.html?view=map&venue=23&camera=stationary&tool=unknown");
        await p.waitForSelector("#three");
        assert.equal(await p.inputValue("#camera"), "stationary");
        await p.waitForSelector("#lr-loads");
        assert.equal(await p.locator("#lapRoom [data-tool][aria-expanded=true]").count(), 0,
          "Unknown tools must leave the replay usable with the panel closed");
        assert.match(await p.innerText("#lapInstruments .ri-tire"), /Hard · stint lap 16/);
        await p.waitForSelector("#heightTrace");
        await p.locator("#travel").fill("420");
        await p.waitForFunction(()=>document.querySelector("#heightCursor").getAttribute("transform")!=="translate(0 0)");
        assert.match(await p.innerText("#heightNow"), / m$/);
        await p.waitForFunction(() => document.querySelector(".ri-force")?.textContent.endsWith(" g"));
        await p.click("#rotate");
        await p.waitForFunction(() => document.querySelector("#travel").valueAsNumber > 420);
        await p.click("#rotate");
        await mapSettings(true);
        await p.selectOption("#layer", "asphalt");
        assert.equal(await p.inputValue("#layer"), "asphalt");
        await mapSettings(false);
        await p.waitForSelector("#three");
        await p.selectOption("#camera", "orbit");
        await p.waitForSelector("#three");
        await p.selectOption("#camera", "stationary");
        await p.waitForSelector("#three");
        await p.selectOption("#venue", "5");
        await p.waitForSelector("#lr-loads");
        assert.match(await p.innerText("#heightTrace"), /3.6 m range/);
        // Miami's recorded lap has distinct acceleration and braking peaks.
        // Both instruments must seek to the same signed reading and lap time.
        await p.click("#lr-loads");
        assert.match(await p.innerText("#lrIdentity"), /VER · 2025 L10/);
        for (const [button, value, direction, seconds] of [
          ["#lrAccel", "+1.6 g", "Speeding up", 64.275],
          ["#lrDecel", "−3.7 g", "Slowing down", 79.6],
        ]) {
          await p.click(button);
          await p.waitForFunction(g => document.querySelector("#lrG")?.textContent === g, value);
          assert.equal(await p.textContent("#lapInstruments .ri-force"), value.replace("−", "-"));
          assert.equal(await p.innerText("#lrLoadState"), direction);
          assert(Math.abs(Number(await p.inputValue("#lrLoadSeek")) - seconds) < 0.01);
          assert.equal(await p.innerText("#rotate"), "Play");
        }
        await fit();
        // The jump in Madrid's speed trace at 4.6 s cannot support a G estimate.
        await p.selectOption("#venue", "14");
        await p.waitForSelector("#lrLoadSeek");
        await p.fill("#lrLoadSeek", "4.6");
        await p.waitForFunction(() => document.querySelector("#lrLoadSeek")
          ?.getAttribute("aria-valuetext")?.includes("0:04.600"));
        assert.equal(await p.innerText("#lrLoadState"), "No reading");
        assert.equal(await p.innerText("#lrG"), "—");
        assert.equal(await p.textContent("#lapInstruments .ri-force"), "—");
        await p.click("#lr-loads");
        assert(await p.isHidden("#lrPanel"));
        if (width === 390) {
          await p.tap("#tool-switch");
          assert.equal(await p.getAttribute("#tool-switch", "aria-expanded"), "true");
        }
        await p.click("#tab-director");
        await p.waitForSelector("#tower");
        assert.equal(await p.locator("#units").count(), 1);
        assert(await p.isVisible(".bar #units"));
        await fit();
      }
      if (width === 390 || width === 1280) {
        await extras.globe(p,base);
        await extras.direct(p);
        await extras.resume(p,base);
        await p.goto(base + "explore.html?round=12#atlas");
        assert.equal(await p.inputValue("#stop"), "11");
        const circuit = new URL(await p.getAttribute("#orbitLink","href"), base);
        assert.equal(circuit.searchParams.get("venue"), "11");
        assert.equal(circuit.searchParams.get("view"), "map");
        assert.equal(circuit.searchParams.get("camera"), "fly");
        assert.equal(circuit.searchParams.has("approach"), false);
        assert.equal(circuit.hash, "#tour");
        assert.equal(await p.locator("#atlasMap svg path").count(), 3);
        await p.getByRole("checkbox", {name:"Daylight now"}).check();
        await p.click(".circuit-rail a:nth-child(2)");
        await p.waitForSelector("#passport-track .racingLine");
        assert.equal(await p.inputValue("#passport-race"), "12");
        await p.click("#passportBests .race-bests-row a:nth-child(2)");
        await p.waitForSelector("#heightNow:not(:empty)");
        assert.equal(await p.inputValue("#venue"), "11");
        assert.match(await p.innerText(".ride-hud .tv-mode"), /^S2\b/);
        assert.equal(await p.innerText("#rotate"), "Play");
        await p.fill(".ridge-pick","20000");
        await p.waitForFunction(() => document.querySelector(".ride-hud .tv-mode").textContent.startsWith("S3"));
        const where = await p.inputValue("#travel");
        await mapSettings(true);
        await p.selectOption("#units", "us");
        await p.waitForFunction(() => document.querySelector(".tv-speed small").textContent === "mph");
        assert.equal(await p.inputValue("#travel"),where);
        await p.selectOption("#units", "metric");
        await p.waitForFunction(() => document.querySelector(".tv-speed small").textContent === "km/h");
        await mapSettings(false);
        await p.locator(".ride-moments button").first().click();
        await p.waitForFunction(() => {
          const speed = document.querySelector(".tv-speed strong").textContent;
          const unit = document.querySelector(".tv-speed small").textContent;
          return speed + " " + unit === document.querySelector(".ride-moments b").textContent;
        });
        await fit();
        await p.evaluate(()=>localStorage.setItem("f1-race-intelligence-theme","light"));
        await p.reload();
        await p.waitForSelector("#tab-director", {state:"attached"});
        if (width === 1280) {
          const ink=await p.locator("#tabs").evaluate(el=>getComputedStyle(el).backgroundImage);
          assert(!ink.includes("rgb(23, 27, 33)"),"Light navigation must stay independent of the instrument panel");
          assert.match(ink,/rgb\(255, 255, 255\)/);
        }
        await p.evaluate(()=>localStorage.removeItem("f1-race-intelligence-theme"));
      }
      await p.goto(base + "explore.html");
      assert(await p.isVisible(".earth-controls #focusEarth"));
      assert(await p.isVisible(".earth-controls #stop"));
      await p.selectOption("#stop", "18");
      assert.match(await p.innerText("#place"), /Austin/);
      await p.focus("#earth");
      await p.keyboard.press("ArrowUp");
      await p.keyboard.press("+");
      await fit();
      await p.goto(base + "studio.html?view=globe&seasonTour=2027&stopTour=0");
      await p.waitForSelector("#arrival h2");
      if (width <= 768) {
        await p.tap("#nav-toggle");
        assert(await p.locator("#site-nav").evaluate(nav => nav.clientHeight > 180));
        await p.locator("#site-nav .ri-compact a").last().tap({ trial: true });
        await p.keyboard.press("Escape");
        assert(await p.isHidden("#site-nav"));
      }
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
        await p.goto(base+"car/cockpit/#instruments");
        assert.equal(await p.locator("#instruments svg a").count(),21);
        await p.click('[data-bank="sensor"]');
        await p.click('a[href="#station-09"]');
        assert(await p.isVisible("#station-09 p"));
        await fit();
        for (const year of [2025, 2026]) {
          await p.goto(base + "car/?car=" + year + "&view=tunnel#assembly");
          await p.waitForSelector("#machine:visible");
          await p.waitForSelector("#windNote:visible");
          if(year===2026){
            if (await p.locator("#wingMode").count()) {
                await p.selectOption("#wingMode","straight");
                await p.waitForFunction(()=>document.querySelector("#windNote").state.p.straight);
            }
            await p.selectOption("#flowSpeed","50");
            await p.click("#windSave");
            await p.selectOption("#flowSpeed","30");
            assert.match(await p.innerText("#windDelta"),/-64.0%/);
            await p.selectOption("#flowSlice","wake");
            assert(await p.isChecked("#probeRake"));
            await p.fill("#surveyX","3.5");
            assert.match(await p.innerText("#rakeValue"),/1.00 m/);
            await p.selectOption("#carView","crank");
            await p.click("#crankNext");
            await p.waitForFunction(()=>document.querySelector("#crankAngle").textContent==="180°");
            await p.locator("#components").scrollIntoViewIfNeeded();
            // Manual steps update the labels even while WebGL is paused offscreen.
            const cycle = await p.evaluate(() => Array.from({length:4}, () => {
              document.querySelector("#crankNext").click();
              return [document.querySelector("#crankAngle").textContent,
                document.querySelector("#crankPhase").value,
                document.querySelector("#strokeText").textContent.split(" ")[0]];
            }));
            assert.deepEqual(cycle, [["360°","360","Power"],["540°","540","Exhaust"],
              ["0°","0","Intake"],["180°","180","Compression"]]);
            await p.check("#oneBank");
            await p.click("#crankControls [data-power]");
            await p.waitForSelector("#driveControls:visible");
            await p.click("#driveReset");
            await p.click("#driveBrake");
            await p.click("#driveStep");
            assert.equal(await p.innerText("#driveCharge"),"565 / 1,000 kJ");
            await p.click("#driveDeploy");
            await p.click("#driveStep");
            assert.equal(await p.innerText("#driveCharge"),"485 / 1,000 kJ");
            await p.click("#driveUp");
            assert.equal(await p.innerText("#driveGear"),"5");
            assert.match(await p.innerText("#drivePart"), /Gears/);
            await p.click("#driveStack");
            assert.equal(await p.getAttribute("#driveStack","aria-pressed"),"true");
            await p.click("#driveSpread");
            await p.click("#driveNext");
            assert.match(await p.innerText("#drivePart"), /Differential/);
            await p.click("#driveDown");
            await p.click("#driveExplain");
            assert(await p.isVisible("#driveTheory"));
            await fit();
            await p.selectOption("#carView","sensors");
            assert.equal(await p.locator("#probePick option").count(),21);
            await p.selectOption("#probePick","02");
            assert.equal(await p.getAttribute("#instrumentMore", "href"), "cockpit/#station-02");
            await p.waitForFunction(()=>document.querySelector("#pointerTag").textContent.startsWith("02"));
            await fit();
          }
          assert.equal(new URL(p.url()).searchParams.get("car"), "2025");
          assert.equal(await p.locator("#garage button,#garage a").count(),4);
          assert.equal(await p.getAttribute("#garage a.sheet-link","href"),"blueprint/");
          assert.equal(await p.locator("#carView option[value=blueprint]").count(),0);
          await p.click('[data-explore="anatomy"]');
          await p.waitForSelector("#tourPanel:visible");
          const keys = p.locator("#tourKeys button");
          assert.equal(await keys.count(), 11);
          assert(await keys.evaluateAll(buttons => buttons.every(button => {
            const text = document.createRange();
            text.selectNodeContents(button);
            return button.offsetHeight >= 44 && button.scrollWidth <= button.clientWidth + 1 &&
              text.getClientRects().length === 1;
          })), "Tour controls must keep each name on one line");
          // Changing views must not wait on an offscreen WebGL draw.
          await p.locator("#components").scrollIntoViewIfNeeded();
          await p.selectOption("#carView", "tunnel");
          assert(await p.isVisible("#windNote"));
          await p.selectOption("#carView", "anatomy");
          assert(await p.isHidden("#windNote"));
          assert.equal(await p.locator("#assembly details .component-study svg").count(), 11);
          await p.tap("#brakes summary");
          await p.tap('[data-inspect="brakes"]');
          assert.equal(await p.inputValue("#pickPart"), "brakes");
          assert(await p.isChecked("#isolate"));
          await fit();
        }
        await p.route(/\/formula\.glb(?:\.gz)?(?:\?.*)?$/, (r) => r.abort());
        await p.goto(base + "car/");
        await p.click("#bootCar");
        await p.waitForFunction(() =>
          document.querySelector("#carMessage").textContent.includes("WebGL"),
        );
        assert(await p.isVisible("#posterCar"));
        await p.unroute(/\/formula\.glb(?:\.gz)?(?:\?.*)?$/);
        await p.route("**/three.module.min.js", (route) => route.abort());
        await p.goto(base + "car/");
        await p.click("#bootCar");
        await p.waitForFunction(() =>
          document.querySelector("#carMessage").textContent.includes("WebGL"),
        );
        assert.equal(await p.locator("#assembly details").count(), 11);
        await p.goto(base + "car/?view=drive#benchCar");
        await p.waitForSelector("#driveControls.dr-fallback");
        await p.click("#driveDeploy");
        await p.click("#driveStep");
        assert.equal(await p.innerText("#driveCharge"),"420 / 1,000 kJ");
        assert.equal(await p.isVisible("#driveSound"),false);
        await p.click("#driveBrake");
        await p.click("#driveStep");
        assert.equal(await p.innerText("#driveCharge"),"485 / 1,000 kJ");
        assert(await p.isHidden("#drivePlay"));
        await fit();
        await p.unroute("**/three.module.min.js");
      }
      await p.goto(base + "car/history/?year=1988&compare=2023");
      await p.waitForSelector("#yearLens");
      assert.equal(await p.locator("#yearIndex li").count(), 77);
      assert.match(await p.innerText("#primaryBar"), /15 wins in 16 races/);
      assert.match(await p.innerText("#otherBar"), /21 wins in 22 races/);
      await p.selectOption("#pickModel","2023");
      assert.equal(await p.inputValue("#otherModel"),"1988");
      await p.click("#secondPhoto summary");
      await p.waitForSelector("#otherPhoto[src]");
      await p.locator("#otherPhoto").evaluate(img=>img.decode());
      assert.match(await p.getAttribute("#otherPhoto","src"), /1988\.jpg/);
      await p.fill("#filterYears","RB19");
      assert.equal(await p.locator("#yearIndex li:visible").count(), 1);
      await p.selectOption("#pickModel","1953");
      await p.locator("#seasonPhoto").evaluate(img=>img.decode());
      assert.match(await p.getAttribute("#seasonPhoto","src"), /1952\.jpg/);
      await fit();
      if (width === 390) {
        await p.goto(base+"car/?car=amr23#assembly");
        await p.waitForSelector("#machine");
        await p.selectOption("#carView", "anatomy");
        await p.tap("#fullCar");
        await p.waitForSelector("#displayCase[open]");
        await p.keyboard.press("Escape");
        await p.waitForSelector("#displayCase", { state: "hidden" });
        for (let stop = 1; stop <= 11; stop++) {
          assert.ok((await p.innerText("#tourTitle")).startsWith(stop + " / "));
          await p.tap("#nextPart");
        }
        await p.tap("#homeCar");
        assert.equal(await p.inputValue("#carView"), "showroom");
        assert.match(await p.innerText(".vehicle-title h1"), /McLaren MCL39/);
        await p.selectOption("#pickPart", "arms");
        await p.check("#isolate");
        assert(await p.isChecked("#isolate"));
        await p.tap("#homeCar");
        assert(!(await p.isChecked("#isolate")));
        await fit();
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
