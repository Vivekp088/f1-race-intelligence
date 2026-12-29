// TEL-07. Fixed-size, local acoustic exercises. Never upload, fetch or execute user data.
export const LIMIT = 2 * 1024 * 1024;
export function wav(bytes) {
  const dv = new DataView(bytes),
    n = bytes.byteLength;
  const u32 = (i) => dv.getUint32(i, true),
    u16 = (i) => dv.getUint16(i, true);
  const tag = (i) => String.fromCharCode(...new Uint8Array(bytes, i, 4));
  if (
    n > LIMIT ||
    n < 44 ||
    tag(0) !== "RIFF" ||
    tag(8) !== "WAVE" ||
    u32(4) + 8 !== n
  )
    throw Error("Choose an uncompressed 16-bit PCM WAV under 2 MiB.");
  let rate, channels, pos, size;
  for (let i = 12; i + 8 <= n;) {
    const kind = tag(i),
      len = u32(i + 4);
    i += 8;
    if (i + len > n) throw Error("Truncated WAV.");
    if (kind === "fmt ") {
      if (rate || len < 16 || u16(i) !== 1 || u16(i + 14) !== 16)
        throw Error("Use 16-bit PCM audio.");
      channels = u16(i + 2);
      rate = u32(i + 4);
      if (
        ![1, 2].includes(channels) ||
        rate < 8000 ||
        rate > 48000 ||
        u16(i + 12) !== channels * 2 ||
        u32(i + 8) !== rate * channels * 2
      )
        throw Error("Use mono or stereo PCM at 8 to 48 kHz.");
    }
    if (kind === "data") {
      if (pos) throw Error("Choose a single data chunk.");
      pos = i;
      size = len;
    }
    i += len + (len & 1);
  }
  const count = size / (2 * channels);
  if (
    !rate ||
    !pos ||
    !Number.isInteger(count) ||
    count > 8 * rate ||
    count < 0.35 * rate
  )
    throw Error("Use a clip between 0.35 and 8 seconds.");
  const signal = new Float32Array(count);
  for (let i = 0; i < count; i++)
    for (let c = 0; c < channels; c++)
      signal[i] +=
        dv.getInt16(pos + 2 * (i * channels + c), true) / (32768 * channels);
  return { signal, rate };
}
export function pulses({ scene, rpm, cylinders }) {
  const rate = 12000,
    signal = new Float32Array(4 * rate);
  let angle = 0;
  for (let i = 0; i < signal.length; i++) {
    const t = i / rate;
    const speed =
      scene === 0
        ? rpm * (t < 2 ? 0.68 + 0.16 * t : 0.69 + 0.135 * (t - 2))
        : rpm;
    angle += (Math.PI * 2 * speed * cylinders) / (120 * rate);
    signal[i] =
      scene === 3
        ? 0
        : 0.44 * Math.sin(angle) +
          (scene === 2 ? 0.44 : 0.105) * Math.sin(2 * angle) +
          0.024 * Math.sin(3 * angle);
  }
  return { signal, rate };
}
function fft(x, y) {
  const n = x.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    while (j & b) {
      j ^= b;
      b >>= 1;
    }
    j ^= b;
    if (i < j) {
      const t = x[i];
      x[i] = x[j];
      x[j] = t;
    }
  }
  for (let length = 2; length <= n; length *= 2) {
    const d = (-2 * Math.PI) / length,
      cr = Math.cos(d),
      ci = Math.sin(d);
    for (let start = 0; start < n; start += length) {
      let wr = 1,
        wi = 0;
      for (let k = start; k < start + length / 2; k++) {
        const j = k + length / 2,
          u = x[j] * wr - y[j] * wi,
          v = x[j] * wi + y[j] * wr;
        x[j] = x[k] - u;
        y[j] = y[k] - v;
        x[k] += u;
        y[k] += v;
        const tmp = wr * cr - wi * ci;
        wi = wr * ci + wi * cr;
        wr = tmp;
      }
    }
  }
}
export function analyze({ signal, rate }, { cylinders, order }) {
  if (
    ![4, 6, 8, 10, 12].includes(cylinders) ||
    ![1, 2, 3].includes(order) ||
    !(rate >= 8000 && rate <= 48000) ||
    signal.length > rate * 8 ||
    signal.length < rate * 0.35
  )
    throw Error("Signal outside the supported range.");
  const n = 2 ** Math.round(Math.log2(rate * 0.165)),
    hop = Math.round(0.032 * rate),
    df = rate / n;
  const hann = Float64Array.from(
    { length: n },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)),
  );
  const bands = 192,
    ceiling = 2400,
    rows = [],
    image = [],
    x = new Float64Array(n),
    y = new Float64Array(n);
  let max = 0;
  for (let start = 0; start + n <= signal.length; start += hop) {
    for (let j = 0; j < n; j++) x[j] = signal[start + j] * hann[j];
    y.fill(0);
    fft(x, y);
    let peak = 0,
      idx = 0,
      total = 0;
    const pow = [],
      cols = Array(bands).fill(0);
    for (let k = 0; k <= Math.ceil(ceiling / df) + 1; k++) {
      const a = x[k] * x[k] + y[k] * y[k];
      pow.push(a);
      if (k * df < 60 || k * df > ceiling) continue;
      const band = Math.min(
        bands - 1,
        Math.floor(((k * df) / ceiling) * bands),
      );
      cols[band] = Math.max(cols[band], a);
      total += a;
      if (a > peak) {
        peak = a;
        idx = k;
      }
    }
    max = Math.max(peak, max);
    image.push(cols);
    const t = (start + n / 2) / rate;
    if (peak < 1e-10 || peak / total < 0.035) {
      rows.push([t, null, null, null, false]);
      continue;
    }
    const [lo, mid, hi] = pow
      .slice(idx - 1, idx + 2)
      .map((v) => Math.log(v + 1e-16));
    const hz =
      (idx +
        Math.min(
          0.5,
          Math.max(-0.5, (0.5 * (lo - hi)) / (lo - 2 * mid + hi || 1)),
        )) *
      df;
    const rival = pow.some(
      (v, k) =>
        k * df >= 60 &&
        k * df <= ceiling &&
        Math.abs(k - idx) > 3 &&
        v > peak * 0.42,
    );
    rows.push([
      t,
      hz,
      rival ? null : (hz * 120) / cylinders / order,
      rival ? "Ambiguous" : peak / total > 0.23 ? "Clear" : "Weak",
      false,
    ]);
  }
  // Mark a single downward transition. Shifts cannot be proven by a spectrum alone.
  let last = -1;
  for (let i = 3; i < rows.length - 1; i++) {
    const a = rows[i - 3][2],
      b = rows[i][2],
      after = rows[i + 1][2];
    if (
      a &&
      b &&
      after &&
      b < a * 0.85 &&
      after < a * 0.87 &&
      rows[i][0] - last > 0.32
    ) {
      rows[i][4] = true;
      last = rows[i][0];
    }
  }
  return {
    rows,
    image: image.map((col) =>
      col.map((v) =>
        Math.min(
          1,
          Math.max(0, 1 + (10 * Math.log10((v + 1e-20) / (max || 1))) / 58),
        ),
      ),
    ),
    rate,
    n,
    df,
    hop,
    ceiling,
  };
}
if (
  typeof WorkerGlobalScope !== "undefined" &&
  self instanceof WorkerGlobalScope
) {
  self.onmessage = (e) => {
    try {
      const { settings, bytes } = e.data;
      self.postMessage(
        analyze(bytes ? wav(bytes) : pulses(settings), settings),
      );
    } catch (err) {
      self.postMessage({ error: err.message });
    }
  };
}
