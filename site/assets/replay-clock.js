(function (root) {
  "use strict";
  // Preserve the original float, even when a lap starts between tenths.
  // Old shared links used a one-decimal t. Correct only a rounding error
  // at the requested driver's own crossing, never a deliberate earlier seek.
  function restoreClock(model, driver, lap, stamp) {
    const raw = Number(stamp);
    const car = model.cars.find((c) => c.code === driver);
    const target = car?.byLap.get(lap);
    if (target && stamp === null) return Math.max(0, target.start - model.start);
    if (!Number.isFinite(raw) || raw < 0) return 0;
    if (target && /^\d+\.\d$/.test(stamp)) {
      const crossing = target.start - model.start;
      if (raw < crossing && crossing.toFixed(1) === stamp) return crossing;
    }
    return Math.min(model.span, raw);
  }
  if (typeof module !== "undefined") module.exports = restoreClock;
  else root.restoreReplayClock = restoreClock;
})(globalThis);
