const test = require("node:test"),
  assert = require("node:assert/strict");
const aero = import("../site/labs/aero.mjs");
test("AERO-01 · force, balance, power and zero flow", async () => {
  const { force, base } = await aero;
  const idle = force({ ...base, speed: 0 }),
    fast = force({ ...base, speed: 60 }),
    corner = force(base),
    straight = force({ ...base, straight: true });
  assert.equal(idle.drag + idle.load + idle.power, 0);
  assert.equal(idle.balance, null);
  assert.equal(corner.q, 540);
  for (const k of ["drag", "load", "front", "rear"])
    assert.equal(fast[k], 4 * corner[k]);
  assert.equal(fast.power, 8 * corner.power);
  assert.ok(
    straight.drag < corner.drag &&
      straight.load < corner.load &&
      straight.balance > corner.balance,
  );
  assert.throws(() => force({ ...base, area: -1 }), RangeError);
});
test("AERO-02 · nondimensional deficit, symmetry, yaw shift and downstream decay", async () => {
  const { base, section } = await aero;
  const f = section(base),
    aft = section({ ...base, station: 3.8 }),
    left = section({ ...base, yaw: -5 }),
    right = section({ ...base, yaw: 5 });
  assert.equal(section({ ...base, speed: 0 })(0, 0), 0);
  assert.ok(f(0.76, 0.4) > aft(0.76, 0.4));
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const z = (1.35 * i) / 20,
        h = (1.6 * j) / 20;
      assert.ok(f(z, h) >= 0 && f(z, h) < 1);
      assert.ok(Math.abs(left(z, h) - right(-z, h)) < 1e-12);
      assert.equal(f(z, h), f(-z, h));
    }
});
