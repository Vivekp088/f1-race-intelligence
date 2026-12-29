const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  score,
  pace,
  swing,
  restore,
  terms,
  matches,
  rules,
} = require("../site/learn/lab.js");
const course = require("../site/learn/course.json");
test("Full points apply only to supported seasons and classified ranks", () => {
  for (const year of [2025, 2026]) {
    assert.equal(score(year, "race", 1), 25);
    assert.equal(score(year, "race", 11), 0);
    assert.equal(score(year, "sprint", 8), 1);
    assert.equal(score(year, "sprint", 9), 0);
  }
  assert.equal(score(2027, "race", 1), null);
  assert.equal(score(2025, "race", 21), null);
  assert.equal(score(2026, "race", 22), 0);
  assert.equal(score(2026, "race", -1), null);
  assert.notEqual(rules[2025][1], rules[2026][1]);
});
test("Traffic reverses a call. Tyre crossover happens after lap 12.", () => {
  assert.ok(swing(2, 1, 0) > 0 && swing(2, 1, 1) < 0);
  assert.ok(
    pace(12, true) < pace(12, false) && pace(13, true) > pace(13, false),
  );
});
test("Discard unknown records, migrate old lists and deduplicate", () => {
  assert.deepEqual(restore(["a", "a", "b"], ["a"]), {
    v: 1,
    done: ["a"],
    last: null,
  });
  for (const value of [
    null,
    { v: 2, last: "a", done: ["a"] },
    { v: 1, done: "a" },
  ])
    assert.deepEqual(restore(value, ["a"]), { v: 1, done: [], last: null });
});
test("Every chapter has sources, an activity and valid glossary targets", () => {
  const ids = course.map((c) => c.slug);
  assert.equal(new Set(ids).size, 11);
  for (const l of course) {
    assert.ok(l.sources.length);
    assert.equal(l.interactionId, l.slug);
    for (const t of l.relatedTerms) assert.ok(ids.includes(terms[t][1]));
  }
  assert.ok(matches(" Virtual ", terms.VSC[0]));
});

test("Paddles preserve axle speed, maintain tooth pitch and change RPM in order", async () => {
  const {point,ratio,shift,teeth} = await import("../site/assets/evolution/driveline.mjs");
  assert.equal(shift(1,-1),1);
  assert.equal(shift(8,1),8);
  assert.equal(shift(4,1),5);
  assert.equal(shift(4,-1),3);
  assert.throws(()=>ratio(0),RangeError);
  assert.throws(()=>ratio(9),RangeError);
  const entry=point(1,"engine",500);
  for(let g=1;g<=8;g++) {
    const p=point(g,"engine",500);
    assert(Math.abs(teeth[g-1]*(ratio(g)+1)-50)<1e-10);
    assert.equal(p.wheelOmega,entry.wheelOmega);
    assert(Math.abs(p.torque - 330*ratio(g)*4.5)<1e-8);
    if(g>1)assert(p.rpm<point(g-1,"engine",500).rpm);
  }
});

test("Power stand conserves shaft energy and accounts for conversion losses", async () => {
  const {point,advance} = await import("../site/assets/evolution/driveline.mjs");
  const p=point(4,"engine",500), regen=point(4,"brake",500);
  assert.equal(p.rate,0);
  assert.equal(advance(p,120).next.stored,500);
  assert(regen.torque<0);
  const braking=advance(regen,2);
  assert.equal(braking.next.stored,629.6);
  assert.equal(braking.shaftKJ,-144);
  const motor=point(4,"deploy",braking.next.stored);
  assert.equal(motor.power,p.power+72);
  assert.equal(advance(motor,1).next.stored,549.6);
  const recharge=advance(regen,1);
  const spend=advance(point(4,"deploy",recharge.next.stored),.81);
  assert(Math.abs(spend.next.stored-500)<1e-9);
  assert(Math.abs(spend.shaftKJ-72*.9*.9)<1e-9);
});

test("A step crossing a battery boundary accounts only for available energy", async () => {
  const {point,advance} = await import("../site/assets/evolution/driveline.mjs");
  const full=advance(point(3,"brake",991),1);
  assert.equal(full.next.stored,1000);
  assert.equal(full.next.power,0);
  assert(Math.abs(full.shaftKJ+10)<1e-10);
  const empty=advance(point(3,"deploy",4),10);
  assert.equal(empty.next.stored,0);
  assert.equal(empty.next.power,empty.next.ice);
  assert.equal(empty.shaftKJ,3.6);
  assert.equal(advance(empty.next,3).batteryKJ,0);
  assert.throws(()=>point(4,"invalid",500),RangeError);
  assert.throws(()=>point(4,"brake",NaN),RangeError);
  assert.throws(()=>advance(full.next,-1),RangeError);
});

const model = require("../site/assets/evolution/knowledge.js");
test("constant-temperature air density has the correct limit and direction", () => {
  assert.equal(model.density(0), 1);
  assert(Math.abs(model.density(2200) - 0.76958) < 0.0001);
  for (let i = 100; i <= 3000; i += 100)
    assert(model.density(i) < model.density(i - 100));
});
test("differential preserves mean speed for each phase and closes the split", () => {
  for (const rpm of [700, 900, 1100]) {
    for (let i = 0; i <= 100; i += 5) {
      const [a, b] = model.diff(rpm, i);
      assert(Math.abs((a + b) / 2 - rpm) < 1e-9);
      assert(Math.abs(b - a - rpm * 0.08 * (1 - i / 100)) < 1e-9);
    }
    assert.deepEqual(model.diff(rpm, 100), [rpm, rpm]);
  }
});
test("both wake indices recover and remain bounded", () => {
  for (let gap = 1; gap <= 8; gap += 0.5) {
    const [d, l] = model.wake(gap);
    assert(d < 100 && d > l && l > 0);
    assert(d > model.wake(gap - 0.5)[0] && l > model.wake(gap - 0.5)[1]);
  }
});
test("four corners must be secure before release", () => {
  assert.match(model.pit(0.8), /off/);
  assert.match(model.pit(1.6), /confirm/);
  assert.match(model.pit(1.95), /traffic/);
  assert.match(model.pit(2), /release/);
});

const teamBudget = require("../site/assets/evolution/budget.js");
test("cost assumptions use one integer boundary for both cost views", () => {
  assert.equal(teamBudget(2090,54,23).gap,-6);
  assert.equal(teamBudget(2090,60,24).gap,0);
  assert.equal(teamBudget(2090,102,24).material,false);
  assert.equal(teamBudget(2090,103,24).material,true);
  assert.equal(teamBudget(2090,60,26).cap,2186);
});

test("Engineering browser checks can load their shared private file router", () => {
  assert.equal(typeof require("./staged_files.cjs"), "function");
  assert.ok(require.resolve("./engineering_modules.cjs"));
});
