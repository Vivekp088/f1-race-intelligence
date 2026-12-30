// Acoustic illustration of a common-pin V6. No samples, network, or microphone.
// The display runs in slow motion. The engine and exhaust use real-time RPM.
export function firingHz(rpm) {
  return rpm / 20; // six events over two crank revolutions
}

// Two exhaust pulses per 240 degrees. Slightly different bank amplitudes,
// a fast pressure rise and a slower negative tail, band-limited by Web Audio.
function manifold(ctx) {
  const re = new Float32Array(49), im = new Float32Array(49);
  for (let n = 1; n < re.length; n++) {
    const delay = 2 * Math.PI * n * 90 / 240;
    const roll = Math.atan(.28 * n) + Math.atan(.091 * n);
    const amp = 1 / Math.hypot(1, .24 * n) / Math.hypot(1, .072 * n);
    re[n] = amp * (Math.cos(roll) + .92 * Math.cos(roll + delay));
    im[n] = amp * (Math.sin(roll) + .92 * Math.sin(roll + delay));
  }
  return ctx.createPeriodicWave(re, im);
}

function makeVoice(ctx, rpm) {
  const sources = [], nodes = [];
  function pipe(source, ...chain) {
    return chain.reduce((a,b) => {a.connect(b); return b;},source);
  }
  function gain(level) {
    const g = ctx.createGain();
    g.gain.value = level;
    return g;
  }
  function filter(type, frequency, Q, level = 0) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.gain.value = level;
    return f;
  }
  const master = gain(0), output = gain(.72), mix = gain(1);
  const load = gain(0), outlet = filter("lowpass", 2300, .65);
  // The pipe and intake resonances stay put as the engine orders sweep past.
  pipe(load, filter("highpass", 68, .7), filter("peaking", 405, 1.3, 3.4),
       filter("peaking", 1190, 2, 4.2), outlet, mix);
  pipe(mix, master, output, ctx.destination);
  // Quiet, very short early reflections. No regenerating feedback loop.
  const wall = ctx.createDelay(.05);
  wall.delayTime.value = .0137;
  pipe(mix, wall, filter("lowpass", 1800, .6), gain(.13), master);

  // Seeded, seamless white noise. Separate filtered branches model exhaust
  // turbulence, intake rush and small correlated variations in crank speed.
  const noise = ctx.createBufferSource();
  noise.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.73), ctx.sampleRate);
  const channel = noise.buffer.getChannelData(0);
  let seed = 8167;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    channel[i] = seed / 2147483648 - 1;
  }
  noise.loop = true;
  sources.push(noise);
  const wander = pipe(noise, filter("lowpass", 31, .72), gain(167));
  const jet = filter("bandpass", 1550, .72);
  const spool = gain(0), relief = gain(0), drivetrain = gain(.04);
  pipe(noise, jet, gain(.26), load);
  pipe(noise, filter("bandpass", 4200, 1.25), relief, mix);
  pipe(noise, filter("bandpass", 380, .86), gain(.22), load);
  pipe(spool, mix);
  pipe(drivetrain, mix);
  function voice(order, level, type, to) {
    const osc = ctx.createOscillator();
    if (type === "pulse") osc.setPeriodicWave(manifold(ctx));
    else osc.type = type;
    osc.frequency.value = firingHz(rpm) * order;
    wander.connect(osc.detune);
    pipe(osc, gain(level), to);
    nodes.push({osc, order});
    sources.push(osc);
  }
  voice(.5, 1.15, "pulse", load);
  voice(1/3, 1, "triangle", drivetrain); // crank rotation
  voice(1, .15, "triangle", load);       // collector
  voice(3.4, 1, "sine", spool);           // turbo has its own time constant
  for (const source of sources) source.start();
  master.gain.setTargetAtTime(.19, ctx.currentTime, .012);
  return {ctx, master, output, sources, nodes, load, outlet, jet, spool, relief, drivetrain};
}

// Interruptible scheduling keeps fast slider changes and repeated shifts smooth.
function hold(param, now) {
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  return param;
}

export function engineSound(button) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const volume = button.parentElement?.querySelector('input[type="range"]');
  let voice;
  const indicate = on => {
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? "Sound on" : "Sound off";
    if (volume) volume.parentElement.hidden = !on;
  };
  const unavailable = () => {
    button.disabled = true;
    button.textContent = "Audio unavailable";
  };
  if (!Audio) unavailable();
  if (volume) volume.oninput = () => {
    if (voice) voice.output.gain.setTargetAtTime(volume.valueAsNumber / 100, voice.ctx.currentTime, .01);
  };
  function stop() {
    if (!voice) return;
    const {ctx,master,sources} = voice;
    voice = undefined;
    indicate(false);
    const now = ctx.currentTime;
    hold(master.gain, now).setTargetAtTime(0, now, .008);
    for (const src of sources) src.stop(now + .055);
    setTimeout(() => ctx.close().catch(() => {}), 90);
  }
  function follow(rpm, shift = 0, coast = false) {
    if (!voice) return;
    const {ctx,nodes,load,outlet,jet,spool,relief,drivetrain} = voice;
    const now = ctx.currentTime, pulse = firingHz(rpm);
    const speed = Math.min(1, Math.max(0, (rpm - 4000) / 10000));
    for (const {osc,order} of nodes) {
      const f = hold(osc.frequency, now);
      if (order === 3.4) {
        f.setTargetAtTime((coast ? 580 : 980) + speed * (coast ? 360 : 990), now, coast ? .21 : .095);
        continue;
      }
      const target = pulse * order;
      if (shift < 0) f.exponentialRampToValueAtTime(target * 1.045, now + .061);
      f.exponentialRampToValueAtTime(target, now + (shift < 0 ? .142 : shift > 0 ? .078 : .042));
    }
    const g = hold(load.gain, now);
    const brightness = hold(outlet.frequency, now);
    const target = coast ? .26 : .78 + .19 * speed;
    if (shift > 0) {
      g.linearRampToValueAtTime(.08, now + .012);
      g.setValueAtTime(.08, now + .048);
    } else if (shift < 0) {
      g.linearRampToValueAtTime(1.05, now + .032);
      brightness.linearRampToValueAtTime(4800, now + .038);
    }
    g.linearRampToValueAtTime(target, now + (shift ? .132 : .05));
    brightness.linearRampToValueAtTime(coast ? 850 + pulse : 1800 + pulse * 4.4, now + (shift ? .15 : .054));
    hold(drivetrain.gain,now).setTargetAtTime(coast ? .062 : .089, now, .038);
    hold(jet.frequency,now).setTargetAtTime(630 + pulse * 2.3, now, .043);
    hold(spool.gain,now).setTargetAtTime(coast ? .004 : .008 + .013 * speed, now, .094);
    const release = hold(relief.gain, now);
    if (shift || (coast && voice.coast === false)) {
      release.linearRampToValueAtTime(shift > 0 ? .18 : .106, now + .016);
      release.setTargetAtTime(.002, now + .021, .061);
    } else release.setTargetAtTime(.002, now, .028);
    voice.coast = coast;
  }
  function toggle(rpm, coast = false) {
    if (voice) return stop();
    if (!Audio || document.hidden) return;
    let ctx;
    try {
      ctx = new Audio();
      voice = makeVoice(ctx, rpm);
      if (volume) voice.output.gain.value = volume.valueAsNumber / 100;
      ctx.resume().catch(() => {if (voice?.ctx === ctx) {stop(); unavailable();}});
      indicate(true);
      follow(rpm, 0, coast);
    } catch {
      if (ctx) ctx.close().catch(() => {});
      voice = undefined;
      indicate(false);
      unavailable();
    }
  }
  return {toggle, stop, follow};
}
