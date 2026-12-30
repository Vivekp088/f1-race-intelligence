const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function gallery(failures) {
  const timers = new Map();
  let id = 0;
  const node = () => ({
    events: {}, attrs: {}, classList: { toggle() {} },
    addEventListener(name, fn) { this.events[name] = fn; },
    setAttribute(name, value) { this.attrs[name] = value; },
    toggleAttribute() {}, querySelector() { return node(); }
  });
  const dots = Array.from({length: 4}, node);
  const toggle = node(), back = node(), next = node(), status = {textContent: ''};
  const attempts = [];
  const views = [1, 2, 3].map(index => {
    let image;
    const clone = () => ({
      decode() { attempts.push(index); return failures.has(index) ? Promise.reject(new Error('offline')) : Promise.resolve(); },
      remove() { image = undefined; }
    });
    const frame = {
      querySelector(key) { return key === 'img' ? image : {content: {firstElementChild: {cloneNode: clone}}}; },
      appendChild(img) { return image = img; }
    };
    return {hidden: true, querySelector: () => frame};
  });
  const controls = Object.assign(node(), {
    querySelectorAll: () => dots,
    querySelector: key => ({'#feature-run': toggle, '#feature-back': back, '#feature-next': next}[key])
  });
  const root = Object.assign(node(), {
    querySelectorAll: () => views,
    querySelector: key => ({'.feature-controls': controls, '#feature-status': status, 'figcaption': node()}[key])
  });
  const document = Object.assign(node(), {getElementById: () => root, hidden: false});
  vm.runInNewContext(fs.readFileSync('site/assets/evolution/gallery.js', 'utf8'), {
    document, navigator: {}, window: {}, matchMedia: () => Object.assign(node(), {matches: false}),
    setTimeout(fn) { timers.set(++id, fn); return id; }, clearTimeout(key) { timers.delete(key); }
  });
  return {attempts, dots, toggle, status, timers, async tick() {
    assert.equal(timers.size, 1);
    const [key, fn] = timers.entries().next().value;
    timers.delete(key);
    await fn();
  }};
}
test('automatic reel skips failed images rather than retrying forever', async () => {
  const g = gallery(new Set([1]));
  await g.tick();
  await g.tick();
  assert.deepEqual(g.attempts, [1, 2]);
  assert.equal(g.dots[2].attrs['aria-current'], 'true');
});
test('all images unavailable stops automatic playback; user can retry', async () => {
  const failures = new Set([1, 2, 3]);
  const g = gallery(failures);
  for (let i = 0; i < 3; i++) await g.tick();
  assert.equal(g.timers.size, 0);
  assert.match(g.status.textContent, /unavailable/);
  assert.equal(g.toggle.attrs['aria-label'], 'Play slideshow');
  failures.delete(1);
  g.toggle.events.click();
  await g.tick();
  assert.equal(g.dots[1].attrs['aria-current'], 'true');
  assert.equal(g.status.textContent, '');
});
test('manual image error retains last slide and reports the error', async () => {
  const g = gallery(new Set([1]));
  await g.dots[1].events.click();
  assert.equal(g.dots[0].attrs['aria-current'], 'true');
  assert.match(g.status.textContent, /unavailable/);
  assert.equal(g.timers.size, 0);
});
