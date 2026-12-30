// Render the same graph offline so level, lift, shift and mute can be measured.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const route = require("./staged_files.cjs");
const base = "https://private-staging.test/";
(async () => {
  assert(process.env.STAGED_FILES);
  const browser = await chromium.launch({executablePath: process.env.LOCAL_CHROME});
  try {
    const page = await browser.newPage();
    await page.route("**/*",r=>route(r,base));
    await page.goto(base+"car/");
    const readings = await page.evaluate(async () => {
      const {engineSound} = await import("/assets/evolution/engine-audio.mjs");
      const rate = 48000;
      const offline = new OfflineAudioContext(1, rate * 3, rate);
      // The real-time controls call resume on first gesture.
      const resume = offline.resume.bind(offline);
      window.AudioContext = function() {
        offline.resume = () => Promise.resolve();
        return offline;
      };
      const button = document.querySelector("#crankSound");
      const volume = document.querySelector("#crankVolume");
      volume.value = 100;
      const audio = engineSound(button);
      audio.toggle(4000);
      const changes = [
        [.35,()=>audio.follow(10200)],
        [.8,()=>audio.follow(10200,0,true)],
        [1.2,()=>audio.follow(10200)],
        [1.65,()=>audio.follow(7600,1)],
        [2.04,()=>audio.follow(10200,-1)],
        [2.4,()=>audio.follow(14000)],
        [2.71,()=>{volume.value=0; volume.dispatchEvent(new Event("input"));}],
      ];
      for(const [t,change] of changes) offline.suspend(t).then(()=>{change();return resume();});
      const samples = (await offline.startRendering()).getChannelData(0);
      const rms = (t,len=.13)=>{
        const part=samples.subarray(Math.round(t*rate),Math.round((t+len)*rate));
        return Math.sqrt(part.reduce((s,x)=>s+x*x,0)/part.length);
      };
      return {
        peak: samples.reduce((v,x)=>Math.max(v,Math.abs(x)),0),
        low: rms(.18), power: rms(.55), lift: rms(.98), cut: rms(1.678,.017),
        up: rms(1.86), blip: rms(2.078,.035), high: rms(2.54), muted: rms(2.86)
      };
    });
    console.log(JSON.stringify(readings));
    assert(Object.values(readings).every(Number.isFinite));
    assert(readings.peak < .98 && readings.peak > .01);
    assert(readings.power > 1.6 * readings.lift);
    assert(readings.up > 1.5 * readings.cut);
    assert(readings.blip > 2 * readings.cut);
    assert(readings.high > .01 && readings.low > .01);
    assert(readings.muted < .00001);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
