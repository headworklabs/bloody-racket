// Pinch's sound engine. Plain JavaScript, no page code.
// A sound is { v, e, t, s, m, k }: recipe version, engine, type, seed, mutations, and eight knobs (null while they sit where the roll put them).
// The same seed always makes the same sound from the same sample. Never edit a recipe once someone has voted on it: add a version.
const PINCH = (() => {
  const SR = 44100, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const rng = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const ratio = (st) => Math.pow(2, st / 12), NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const noteName = (m) => { m = Math.round(m); return NOTES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 2); };   // Ableton's names: C3 is 60

  //== Knobs and Types ========================================================
  const lin = (name, lo, hi, unit = 'pct') => ({ name, lo, hi, unit }), exp = (name, lo, hi, unit) => ({ name, lo, hi, unit, kind: 'exp' }), int = (name, lo, hi, unit) => ({ name, lo, hi, unit, kind: 'int' });
  const CHORDS = [['One', [0]], ['Octave', [0, 12]], ['5th', [0, 7]], ['5th + oct', [0, 7, 12]], ['sus2', [0, 2, 7]], ['sus4', [0, 5, 7]], ['m', [0, 3, 7]], ['m7', [0, 3, 7, 10]], ['m9', [0, 3, 10, 14]], ['m11', [0, 3, 10, 17]], ['b9', [0, 1, 7]]];
  const TIMES = [['1/16', .25], ['1/8T', 1 / 3], ['1/8', .5], ['1/8D', .75], ['1/4', 1], ['1/4D', 1.5]];   // in beats
  const TUNE = int('Tune', -12, 12, 'note'), SHARED = [lin('Bite', 0, 100), lin('Clang', 0, 100), lin('Fizz', 0, 100), lin('Dirt', 0, 100)];
  const ENGINES = [
    { name: 'Synth', own: [TUNE, int('Chord', 0, CHORDS.length - 1, 'chord'), lin('Snap', 0, 100), lin('Detune', 0, 100)], extra: [exp('Decay', 20, 4000, 'ms')], types: ['Rave', 'Reese', 'Hoover', 'Organ', 'Detroit'] },
    { name: 'Chop', soon: 1, types: ['Stutter', 'Skip', 'Riff', 'Rush', 'Flip'] },
    { name: 'Bend', own: [TUNE, { name: 'Reach', lo: 1, hi: 36, unit: 'st', kind: 'exp' }, lin('Curve', 1, -1, 'curve'), exp('Glide', 150, 4000, 'ms')], types: ['Dive', 'Lift', 'Brake', 'Swoop', 'Warble'] },
    { name: 'Dub', own: [TUNE, int('Time', 0, TIMES.length - 1, 'time'), int('Repeats', 1, 16, 'n'), { name: 'Drift', lo: -12, hi: 12, unit: 'drift', kind: 'bi' }], types: ['Throw', 'Squawk', 'Melt', 'Spiral', 'Runaway'] },
    { name: 'Loop', soon: 1, types: ['Buzz', 'Jungle', 'Pulse', 'Sway', 'Rust'] },
    { name: 'Drone', soon: 1, types: ['Freeze', 'Wash', 'Choir', 'Undertow', 'Shimmer'] },
  ];
  for (const e of ENGINES) if (e.own) e.knobs = [...e.own, ...SHARED, ...(e.extra || [])];   // Synth's Decay is rolled too, so it rides along as a ninth
  const LIVE = ENGINES.map((e, i) => e.soon ? -1 : i).filter((i) => i >= 0);
  /** A knob's 0 to 1 position as a real value, and back. Drift spends most of its travel near zero, then clicks to whole semitones. */
  const real = (d, v) => d.kind === 'int' ? Math.round(lerp(d.lo, d.hi, v)) : d.kind === 'exp' ? d.lo * Math.pow(d.hi / d.lo, v)
    : d.kind === 'bi' ? (() => { const x = v * 2 - 1, y = Math.sign(x) * x * x * d.hi; return Math.abs(x) < .06 ? 0 : Math.abs(y) < .95 ? Math.round(y * 10) / 10 : Math.round(y); })() : lerp(d.lo, d.hi, v);
  const place = (d, x) => clamp(d.kind === 'exp' ? Math.log(x / d.lo) / Math.log(d.hi / d.lo) : d.kind === 'bi' ? (Math.sign(x) * Math.sqrt(Math.abs(x) / d.hi) + 1) / 2 : (x - d.lo) / (d.hi - d.lo));

  // Detune is in cents at the edges: a fine start, and a wide, beating end. Each Type starts from its own spread.
  const cents = (d) => 60 * d * d / 1e4, spread = (c) => 100 * Math.sqrt(c / 60);
  const DETUNE = [(x) => x[3] < .4 ? 9 : 0, (x) => 11 + x[1] * 9, (x) => 9 + x[1] * 9, () => 0, () => 5];
  // Where each Type's knobs may land. On Synth the fourth is how long the sound lasts, which Decay shows. A list in [] with pick:1 is a choice, anything else is a range.
  const pick = (...a) => ({ pick: a });
  const RECIPES = {
    '0-0': [0, pick(6, 7, 7, 7, 8, 5), [30, 72], [160, 480], [62, 92], [0, 18], [0, 18], [18, 48]],
    '0-1': [0, pick(0, 0, 0, 2, 6), [5, 35], [380, 1100], [24, 52], [0, 12], [0, 8], [20, 55]],
    '0-2': [0, pick(0, 0, 2, 6), [10, 45], [280, 800], [58, 88], [0, 22], [0, 14], [22, 60]],
    '0-3': [0, pick(0, 0, 2, 6, 5), [30, 75], [90, 260], [50, 82], [0, 15], [0, 8], [0, 22]],
    '0-4': [0, pick(8, 8, 9, 5, 7), [20, 62], [260, 850], [36, 66], [0, 16], [0, 14], [5, 28]],
    '2-0': [0, pick(12, 12, 19, 24, 7), [-.1, .7], [420, 1700], [55, 95], [0, 25], [0, 15], [0, 35]],
    '2-1': [0, pick(12, 12, 19, 24, 7), [-.7, .2], [320, 1400], [55, 95], [0, 25], [0, 20], [0, 35]],
    '2-2': [0, [18, 36], [-.5, .5], [280, 1300], [60, 95], [0, 12], [0, 12], [0, 35]],
    '2-3': [0, pick(5, 7, 12, 12), [-.3, .5], [260, 950], [55, 92], [0, 25], [0, 15], [8, 45]],
    '2-4': [0, pick(2, 5, 7, 12), [-.2, .6], [900, 2400], [40, 80], [0, 25], [0, 12], [0, 30]],
    '3-0': [0, pick(3, 3, 2, 4, 1), [4, 9], pick(0, 0, 0, -1, -2, .3, 2), [38, 72], [0, 12], [0, 12], [5, 40]],
    '3-1': [0, pick(3, 3, 2, 0, 4), [5, 11], pick(0, 0, -1, .3, 1), [55, 90], [0, 15], [0, 15], [15, 50]],
    '3-2': [0, pick(1, 2, 2, 3), [6, 12], pick(-.5, -1, -1, -2, -3), [35, 70], [0, 15], [0, 10], [10, 45]],
    '3-3': [0, pick(2, 3, 3, 4), [7, 14], pick(.5, 1, 1, 2, 3), [45, 80], [0, 20], [0, 12], [10, 45]],
    '3-4': [0, pick(3, 3, 2, 1, 0), [6, 14], pick(0, 0, 0, 1, -1), [40, 75], [0, 25], [0, 20], [55, 92]],
  };
  // Bend, recipe 2: slow burn. Small moves, left late, over a long time. Recipe 1 is the quick, showy kind, and both still roll.
  Object.assign(RECIPES, {
    '2-0-2': [0, pick(2, 2, 2, 3, 1, 5, 7, 12), [-1, .05], [1600, 4000], [45, 85], [0, 45], [0, 10], [0, 30]],
    '2-1-2': [0, pick(2, 2, 2, 3, 1, 5, 7, 12), [-1, .05], [1600, 4000], [45, 85], [0, 40], [0, 12], [0, 30]],
    '2-2-2': [0, [5, 19], [-.3, .9], [1500, 4000], [55, 95], [0, 35], [0, 10], [0, 30]],
    '2-3-2': [0, pick(2, 3, 5, 7, 2), [-.9, .1], [1500, 3600], [50, 88], [0, 35], [0, 12], [5, 40]],
    '2-4-2': [0, pick(1, 2, 2, 3, 5), [-.9, .1], [2000, 4000], [40, 80], [0, 40], [0, 10], [0, 30]],
  });
  // Bend, recipes 3 (quick) and 4 (slow burn): the same again with far less Fizz. Here Fizz is in the knob's own numbers. All new rolls use these.
  for (const t of [0, 1, 3, 4]) for (const [v, from] of [[3, '2-' + t], [4, '2-' + t + '-2']]) { const q = [...RECIPES[from]]; q[6] = [0, 42]; RECIPES['2-' + t + '-' + v] = q; }
  // A Brake is a record stopping: a long way down in well under a second. Any slower or shallower and it turns into a Dive, so it has no slow burn.
  RECIPES['2-2-3'] = RECIPES['2-2-4'] = [0, [18, 36], [-.9, .4], [180, 750], [60, 95], [0, 22], [0, 30], [0, 40]];
  // Bend, recipes 5 (lands) and 6 (leaves): what James kept. Every new Bend roll starts from one of these, so Roll aims where he found the good ones.
  // Type, leaves, Reach, Curve (-100 early, 100 late), Glide in ms, then Bite, Clang, Fizz, Dirt. Add a line to steer it, but only with a new recipe number, or saved rolls change.
  const KEPT = [
    [0, 0, 2, 70, 3200, 82, 30, 0, 10], [0, 0, 12, -80, 240, 95, 0, 0, 45], [0, 0, 19, 0, 1500, 60, 12, 20, 25],
    [0, 1, 2, 0, 4000, 55, 0, 5, 0], [0, 1, 7, 100, 2500, 80, 45, 0, 0], [0, 1, 24, 45, 800, 88, 50, 0, 60],
    [1, 0, 7, -65, 350, 90, 25, 10, 30], [1, 0, 2, 90, 2400, 78, 55, 0, 15], [1, 0, 12, 35, 4000, 45, 8, 30, 5], [1, 0, 12, 50, 2400, 71, 55, 31, 28],
    [1, 1, 1, 0, 3000, 70, 0, 0, 40], [1, 1, 24, -40, 700, 62, 18, 35, 55],
    [2, 0, 24, -50, 260, 90, 10, 10, 40], [2, 0, 36, 40, 550, 75, 25, 0, 20],
    [2, 1, 36, 20, 220, 95, 0, 0, 30], [2, 1, 24, 0, 450, 70, 20, 25, 10],
    [3, 0, 2, 10, 2200, 60, 45, 0, 15],
    [3, 1, 3, 90, 3400, 85, 30, 0, 35], [3, 1, 12, 60, 4000, 50, 5, 5, 0], [3, 1, 7, -35, 800, 70, 10, 30, 10],
    [4, 0, 1, 0, 4000, 65, 20, 0, 5], [4, 0, 2, -17, 2080, 47, 12, 37, 18],
    [4, 1, 19, 25, 3800, 75, 15, 10, 60], [4, 1, 2, 85, 3200, 80, 50, 0, 30], [4, 1, 5, -40, 1400, 58, 0, 30, 0],
  ];
  // Near misses of each Reach that still end somewhere musical.
  const NEAR = { 1: [1, 1, 2], 2: [2, 2, 1, 3], 3: [3, 3, 2, 5], 5: [5, 5, 3, 7], 7: [7, 7, 5, 8], 12: [12, 12, 12, 10], 19: [19, 19, 17, 24], 24: [24, 24, 19, 31], 36: [36, 36, 31, 24] };
  /** The move (Reach, Curve, Glide) comes from one kept sound, whole, because those three only make sense together. Three times in four it was kept going the same way, or it came from the other way.
      The tone comes from the same sound half the time, and from any kept Bend the other half. Then everything shifts a little. */
  function fromKept(h, D, r) {
    const way = h.v === 6 ? 1 : 0, mine = KEPT.filter((q) => q[0] === h.t), same = mine.filter((q) => q[1] === way), other = mine.filter((q) => q[1] !== way), any = (a) => a[Math.floor(r() * a.length)];
    const from = any(r() < .75 ? same : other), near = NEAR[from[2]], reach = near[Math.floor(r() * near.length)], curve = clamp(from[3] / 100 + (r() * 2 - 1) * .2, -1, 1);
    const [lo, hi] = h.t === 2 ? [180, 750] : [200, 4000], glide = Math.exp(lerp(Math.log(Math.max(lo, from[4] / 1.35)), Math.log(Math.min(hi, from[4] * 1.35)), r())), own = r() < .5, other2 = any(KEPT), tone = own ? from : other2;
    return [0, reach, -curve, glide, ...tone.slice(5).map((v) => clamp(v + (r() * 2 - 1) * 8, 0, 100))].map((v, i) => place(D[i], v));
  }
  const recipe = (h) => RECIPES[h.e + '-' + h.t + '-' + h.v] || RECIPES[h.e + '-' + h.t];
  const knobs = (h) => ENGINES[h.e].knobs;
  /** Where the seed and its mutations put the knobs, plus twelve hidden dice (x) the panel does not show. */
  // On 2 January 2027 Bend's Curve knob was turned round, so that right is late, and Glide grew from 2.5 to 4 seconds.
  // Sounds saved before that have no `g`. Their knobs are read the old way here, so they sound the same.
  const GLIDE = Math.log(2500 / 150) / Math.log(4000 / 150), turned = (h) => h.e === 2 && !h.g ? h.k.map((v, i) => i === 2 ? 1 - v : i === 3 ? v * GLIDE : v) : h.k;
  // The same day Fizz was spread out, on every engine: its first few numbers were already loud, and the top third was no use. The knob now squares its way up to what used to be 60.
  // Saved knobs without g: 3 hold the old amount, so they are moved to where the new knob makes the same sound. Under 1 the old one did nothing.
  const fizzOf = (v) => 60 * v * v, fizzTo = (amt) => amt < 1 ? 0 : clamp(Math.sqrt(amt / 60)), respread = (k) => k.map((v, i) => i === 6 ? fizzTo(v * 100) : v);
  const withK = (h, k) => k ? { ...h, k, g: 3 } : { ...h, k };
  function natural(h) {
    const D = knobs(h), r = rng(h.s * 31 + h.e * 7 + h.t + 1);
    const stab = h.e === 0, k = h.e === 2 && h.v > 4 ? fromKept(h, D, r) : recipe(h).map((q, i) => { const d = D[stab && i === 3 ? 8 : i], u = r(); return q.pick ? place(d, q.pick[Math.floor(u * q.pick.length)]) : typeof q === 'number' ? place(d, q) : lerp(place(d, q[0]), place(d, q[1]), u); });
    const x = Array.from({ length: 12 }, r); if (stab) { k.push(k[3]); k[3] = place(D[3], spread(DETUNE[h.t](x))); }
    for (const [ms, ma] of h.m || []) {
      const q = rng(ms * 131 + 17);
      for (let i = 1; i < 8; i++) { const a = q() + q() - 1; const j = stab && i === 3 ? 8 : i; k[j] = clamp(k[j] + a * ma * (i < 4 ? .32 : .42) * (h.e === 2 && h.v === 1 ? i === 2 ? -1 : i === 3 ? GLIDE : 1 : 1)); }
      if (stab) { const z = rng(ms * 7 + 3); k[3] = clamp(k[3] + (z() + z() - 1) * ma * .4); }
      for (let i = 0; i < 12; i++) if (q() < ma * .5) x[i] = q();
    }
    const out = k.map((v, i) => place(D[i], real(D[i], v))); return { k: h.e === 2 && h.v > 2 ? out : respread(out), x };
  }
  const pos = (h) => { if (!h.k) return natural(h).k; const n = knobs(h).length, k = h.k.length === n ? turned(h) : [...h.k.slice(0, 8), ...natural(h).k.slice(8)]; return h.g > 2 ? k : respread(k); };

  //== Small tools ============================================================
  const at = (x, p) => { const i = Math.floor(p), f = p - i; if (i >= 1 && i + 2 < x.length) { const a = x[i - 1], b = x[i], c = x[i + 1], d = x[i + 2]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
    const g = (j) => j >= 0 && j < x.length ? x[j] : 0, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  /** A filter that can move while it runs (Simper's state variable). Returns low, band and high. */
  const svf = () => { let a = 0, b = 0, g = 0, k = 1, a1 = 0; const o = { lo: 0, bp: 0, hi: 0, set(f, q = .707) { g = Math.tan(Math.PI * Math.min(f, 20000) / SR); k = 1 / q; a1 = 1 / (1 + g * (g + k)); return o; },
    run(v) { const v3 = v - b, v1 = a1 * a + g * a1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o.lo = v2; o.bp = v1; o.hi = v - k * v1 - v2; return o; } }; return o; };
  // The long loops below spell the filter out instead of calling svf() a million times. The sums are the same.
  const coef = (f, q) => { const g = Math.tan(Math.PI * Math.min(f, 20000) / SR), k = 1 / q; return [g, k, 1 / (1 + g * (g + k))]; };
  function pass(x, kind, f, q) { const [g, k, a1] = coef(f, q), n = x.length, y = new Float32Array(n), hi = kind === 'hi'; let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = x[i], v3 = v - b, v1 = a1 * a + g * a1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; y[i] = hi ? v - k * v1 - v2 : v2; } return y; }
  const peakOf = (x) => { let m = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } return m; };
  const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
  const TW = {}, twiddles = (n) => TW[n] = TW[n] || { c: Float64Array.from({ length: n / 2 }, (_, i) => Math.cos(TAU * i / n)), s: Float64Array.from({ length: n / 2 }, (_, i) => Math.sin(TAU * i / n)) };
  const HANN = new Map(), hann = (n) => { let w = HANN.get(n); if (!w) { if (HANN.size > 12) HANN.clear(); HANN.set(n, w = Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(TAU * i / n))); } return w; };
  function fft(re, im, inv) {
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    const W = twiddles(n), si = inv ? 1 : -1;
    for (let i = 0; i < n; i += 2) { const r = re[i + 1], m = im[i + 1]; re[i + 1] = re[i] - r; im[i + 1] = im[i] - m; re[i] += r; im[i] += m; }
    for (let l = 4; l <= n; l <<= 1) { const h = l >> 1, hop = n / l; for (let i = 0; i < n; i += l) for (let j = i, w = 0; j < i + h; j++, w += hop) { const c = W.c[w], s = W.s[w] * si, u = re[j + h], v = im[j + h], r = u * c - v * s, m = u * s + v * c, a = re[j], b = im[j]; re[j + h] = a - r; im[j + h] = b - m; re[j] = a + r; im[j] = b + m; } }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  //== The sample =============================================================
  /** Finds the note, if there is a clear one (YIN over several places, and they must agree). */
  function findNote(x) {
    const W = 2048, MAX = 900, MIN = 24, found = [];
    for (let j = 0; j < 9; j++) {
      const a = Math.floor(900 + j * 1900); if (a + W + MAX >= x.length) break; if (rms(x, a, a + W) < .012) continue;
      const d = new Float32Array(MAX); let run = 0, best = -1, low = 1, lowAt = 0;
      for (let l = 1; l < MAX; l++) { let s = 0; for (let i = 0; i < W; i += 2) { const q = x[a + i] - x[a + i + l]; s += q * q; } run += s; d[l] = s * l / (run || 1); if (l > MIN && d[l] < low) { low = d[l]; lowAt = l; } }
      for (let l = MIN + 1; l < MAX - 1; l++) if (d[l] < .16 && d[l] <= d[l + 1]) { best = l; break; }
      if (best < 0 && low < .25) best = lowAt; if (best < 0) { found.push(null); continue; }
      const p = d[best - 1], q = d[best], r = d[best + 1] || q, off = (p - r) / (2 * (p - 2 * q + r) || 1); found.push(69 + 12 * Math.log2(SR / (best + clamp(off, -1, 1)) / 440));
    }
    const ok = found.filter((v) => v !== null).sort((a, b) => a - b); if (!ok.length || ok.length < found.length * .5) return null;
    const mid = ok[ok.length >> 1], near = ok.filter((v) => Math.abs(v - mid) < 1.3).length; return near >= Math.max(1, found.length * .45) ? mid : null;
  }
  /** What the engines work from: the audio after the start point, skipping silence, at an even level. */
  const prepared = new WeakMap();
  function prepare(data, start) {
    let m = prepared.get(data); if (!m) prepared.set(data, m = new Map()); const key = Math.round(start * 1000); if (m.has(key)) return m.get(key);
    let a = clamp(Math.round(start * SR), 0, Math.max(0, data.length - 500)); const ahead = data.subarray(a, a + SR * 2), pk = peakOf(ahead) || 1; let skip = 0; while (skip < ahead.length && Math.abs(ahead[skip]) < pk * .02) skip++; if (skip < ahead.length - 400) a += Math.max(0, skip - 40);
    const x = pass(data.slice(a, a + SR * 6), 'hi', 28, .707), g = .8 / (peakOf(x.subarray(0, SR * 2)) || 1); for (let i = 0; i < x.length; i++) x[i] *= g; for (let i = 0; i < 64 && i < x.length; i++) x[i] *= i / 64;
    for (let i = 0, n = Math.min(300, x.length); i < n; i++) x[x.length - 1 - i] *= i / n;
    // It counts as over once it has been 34 dB down for a tenth of a second.
    const B = 441, top = Math.max(...Array.from({ length: Math.min(40, Math.ceil(x.length / B)) }, (_, i) => rms(x, i * B, Math.min(x.length, (i + 1) * B)))); let end = x.length, quiet = 0;
    for (let i = 0; i < x.length; i += B) { quiet = rms(x, i, Math.min(x.length, i + B)) < top * .02 ? quiet + 1 : 0; if (quiet >= 10) { end = i - 9 * B; break; } }
    const note = findNote(x), p = { x, end: Math.max(end, 600), note, id: key }; if (m.size > 20) m.clear(); m.set(key, p); return p;
  }
  /** Reese and Hoover are played as a bass or a lead, so C1 has to be C1 whatever octave the sample came in at. With no clear note we assume a middling sound, an octave under the C3 key. */
  function landed(p, n) { return p.note === null ? { st: n + 12, note: null, lift: 12 } : { st: 60 - p.note + n, note: 60 + n }; }
  /** How far to move the sample so that it lands on Tune. With no clear note, Tune is just up or down. */
  function tuning(p, n, oct = 0) { if (p.note === null) return { st: n + oct * 12, note: null }; let st = 60 - p.note; while (st > 6) st -= 12; while (st < -6) st += 12; st += n + oct * 12; return { st, note: Math.round(p.note + st) }; }

  /** Turns a bit of sound into one that lasts as long as you like. `stretch` is smooth, `grains` keeps more of the original. Two sides, slightly different. */
  function smear(x, a, b, len, how, q) {
    const out = [new Float32Array(len), new Float32Array(len)], span = b - a;
    if (how === 'grains') {
      const g = Math.floor((.26 + q() * .14) * SR), hop = g >> 2, back = Math.max(1, span * 2 - 2), win = hann(g);
      for (const y of out) for (let t = -g, n = 0; t < len; t += hop, n++) {
        const way = clamp((t + g) / (len + g)), p0 = a + clamp(way * .8 + (q() - .5) * .16) * Math.max(0, span - g), r = ratio((q() - .5) * .16), w0 = q() * span;
        for (let i = Math.max(0, -t); i < g && t + i < len; i++) { let p = p0 + i * r; if (span < g) { p = (w0 + i * r) % back; p = a + (p < span ? p : back - p); } y[t + i] += at(x, p) * win[i]; }
      }
    } else {
      const N = 16384, hop = N >> 2, win = Math.min(span, N), re = new Float64Array(N), im = new Float64Array(N), mag = new Float64Array(N / 2 + 1), wi = hann(win), wo = hann(N);
      for (let t = -N; t < len; t += hop) {
        const way = clamp((t + N) / (len + N)), p0 = Math.floor(a + way * (span - win)); re.fill(0); im.fill(0);
        for (let i = 0; i < win; i++) re[i] = (x[p0 + i] || 0) * wi[i]; fft(re, im);
        for (let i = 0; i <= N / 2; i++) mag[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
        // Both sides come back from one transform: the left as its real part, the right as its imaginary part.
        re.fill(0); im.fill(0); for (let i = 1; i < N / 2; i++) { const f = q() * TAU; re[i] = re[N - i] = mag[i] * Math.cos(f); im[i] = mag[i] * Math.sin(f); im[N - i] = -im[i]; }
        for (let i = 1; i < N / 2; i++) { const f = q() * TAU, c = mag[i] * Math.cos(f), d = mag[i] * Math.sin(f); re[i] -= d; im[i] += c; re[N - i] += d; im[N - i] += c; }
        fft(re, im, true); const [l, r] = out; for (let i = Math.max(0, -t); i < N && t + i < len; i++) { l[t + i] += re[i] * wo[i]; r[t + i] += im[i] * wo[i]; }
      }
    }
    // Hold the level steady, slowly, so it sounds held rather than pumped.
    const B = 2205, n = Math.ceil(len / B) + 1, lv = Array.from({ length: n }, (_, i) => { const u = i * B; return Math.max(1e-5, Math.hypot(rms(out[0], Math.max(0, u - B), Math.min(len, u + B)), rms(out[1], Math.max(0, u - B), Math.min(len, u + B))) * .707); });
    for (const y of out) for (let i = 0; i < len; i++) { const u = i / B, j = Math.floor(u); y[i] *= .2 / lerp(lv[j], lv[Math.min(n - 1, j + 1)], u - j); }
    return out;
  }
  /** The real front of the sample, blended into a smear of what follows, lasting `len`. Left alone if it is already long enough and `force` is off. */
  function extend(p, len, how, q, force) {
    const x = p.x; len = Math.ceil(len) + 8;
    if (!force && p.end >= len * .97) { const y = new Float32Array(len); y.set(x.subarray(0, Math.min(len, x.length))); return { ch: [y, y], smeared: false }; }
    const front = Math.floor(Math.min(p.end * .45, (.07 + q() * .1) * SR)), join = Math.floor(Math.min(front * .8, .09 * SR)), a = Math.min(Math.floor(.02 * SR), p.end >> 2), b = Math.min(p.end, a + Math.floor(1.3 * SR)), s = smear(x, a, b, len - front + join, how, q), lv = Math.max(.05, rms(x, Math.max(0, front - join * 2), front + 1)) / .2 * .92;
    return { smeared: true, ch: s.map((w) => { const y = new Float32Array(len); for (let i = 0; i < len; i++) { const j = i - (front - join), u = clamp(j / join); y[i] = (u < 1 ? x[i] * Math.cos(u * Math.PI / 2) : 0) + (j >= 0 ? w[j] * lv * Math.sin(u * Math.PI / 2) : 0); } return y; }) };
  }
  /** Plays audio at a changing speed, the old way: faster is higher and shorter. Darker copies take over at high speed so nothing turns to fizz.
      `rate` is one number, or a list with one per sample, times `r0`. The darker copies are kept, because a stack of voices all need the same ones. */
  const darker = new WeakMap(), dark = (x, j) => { let m = darker.get(x); if (!m) darker.set(x, m = []); if (!m[j]) { const f = 19000 / (1.25 * 2 ** (j - 1)); m[j] = pass(pass(x, 'lo', f, .54), 'lo', f, 1.3); } return m[j]; };
  const level = (x, r) => r <= 1.25 ? x : dark(x, r <= 2.5 ? 2 : 3);
  function bend(x, n, r0, from = 0, moves = null) {
    const y = new Float32Array(n), N = x.length; let p = from;
    if (!moves) { const s = level(x, r0); for (let i = 0; i < n && p < N; i++) { y[i] = at(s, p); p += r0; } return y; }
    for (let i = 0; i < n && p < N; i++) { const r = r0 * moves[i]; y[i] = at(r <= 1.25 ? x : level(x, r), p); p += r; } return y;
  }

  //== The shared knobs =======================================================
  const biteHz = (b) => 260 * Math.pow(70, b / 100);
  /** Clang: a tuned bar ringing along, then ring modulation on top. It gives a note to sounds that have none. */
  function clang(x, amt, hz) {
    if (amt < 1) return x; const c = amt / 100, y = new Float32Array(x.length), m = [1, 2.76, 5.4, 8.93].map((r, i) => { const f = Math.min(hz * r, 15000), q = Math.exp(-Math.PI * (2.2 + i * 2.6) / SR); return { a: 2 * q * Math.cos(TAU * f / SR), b: -q * q, g: Math.sqrt(1 - q) * [1, .8, .55, .35][i], y1: 0, y2: 0 }; });
    const ringF = hz * 2.76, wet = new Float32Array(x.length);
    for (const { a, b, g } of m) { let y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i] * g + a * y1 + b * y2; y2 = y1; y1 = v; wet[i] += v; } }
    const k = Math.min(3, rms(x) / (rms(wet) || 1)); for (let i = 0; i < x.length; i++) { const r = x[i] * Math.sin(TAU * ringF * i / SR) * 1.3; y[i] = x[i] * (1 - c * .75) + wet[i] * k * Math.min(1, c * 1.5) * .8 + r * Math.max(0, c - .35) * 1.2; } return y;
  }
  /** Fizz: noise that rises and falls with the sound. `amt` is the old 0 to 100 amount, not what the knob says: see fizzOf. */
  function fizz(x, amt, q) { if (amt < .004) return x; const c = Math.pow(amt / 100, 1.3) * 1.5, y = new Float32Array(x.length), f = svf().set(3800, .8); let e = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); e += (a - e) * (a > e ? .03 : .0012); y[i] = x[i] + f.run((q() * 2 - 1) * e).hi * c; } return y; }
  /** Dirt: drive, then crushing. What goes in and what comes out are equally strong. */
  function dirt(x, amt) {
    if (amt < 1) return x; const c = amt / 100, pk = peakOf(x) || 1, d = 1 + c * c * 22, y = new Float32Array(x.length), crush = Math.max(0, c - .55) / .45, hold = 1 + crush * 9, steps = Math.pow(2, 12 - crush * 7); let h = 0, n = 0;
    for (let i = 0; i < x.length; i++) { let v = Math.tanh(x[i] / pk * d + .12 * c) - Math.tanh(.12 * c); if (crush > 0) { if (++n >= hold) { n -= hold; h = Math.round(v * steps) / steps; } v = lerp(v, h, Math.min(1, crush * 2)); } y[i] = v; }
    const g = Math.min(pk / (peakOf(y) || 1), rms(x) / (rms(y) || 1) * 1.35); for (let i = 0; i < y.length; i++) y[i] *= g; return y;
  }
  const mono = (L, R, f) => { const a = svf().set(f), M = new Float32Array(L.length), S = new Float32Array(L.length); for (let i = 0; i < L.length; i++) { M[i] = (L[i] + R[i]) / 2; S[i] = a.run((L[i] - R[i]) / 2).hi; } for (let i = 0; i < L.length; i++) { L[i] = M[i] + S[i]; R[i] = M[i] - S[i]; } };

  /** Attack, Decay, Sustain and the end fade, in ms, laid over a finished sound so they mean the same on every key. Decay of null never falls. */
  function envelope(ch, E) {
    if (!E) return; const n = ch[0].length, A = Math.min(E.a / 1000 * SR, n * .7), D = E.d === null || E.d === undefined ? 0 : E.d / 1000 * SR, S = E.s || 0, R = Math.min((E.r || 0) / 1000 * SR, n * .95);
    for (const y of new Set(ch)) for (let i = 0; i < n; i++) { let g = 1; if (i < A) { const u = i / A; g = u * u * (3 - 2 * u); } if (D && i >= A) g *= S + (1 - S) * Math.pow(Math.max(0, 1 - (i - A) / D), 2.2); if (R && n - i < R) g *= .5 - .5 * Math.cos(Math.PI * (n - i) / R); y[i] *= g; }
  }

  //== The engines ============================================================
  /** Two low-passes in a row following `hzs` (one value every 16 samples), then the volume path `amp`. */
  function sweep(ch, hzs, q1, q2, amp) {
    for (const y of ch) { let a = 0, b = 0, c = 0, d = 0, g = 0, h1 = 0, h2 = 0; const k1 = 1 / q1, k2 = 1 / q2;
      for (let i = 0; i < y.length; i++) { if (i % 16 === 0) { g = Math.tan(Math.PI * Math.min(hzs[i >> 4], 20000) / SR); h1 = 1 / (1 + g * (g + k1)); h2 = 1 / (1 + g * (g + k2)); }
        let v3 = y[i] - b, v1 = h1 * a + g * h1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; v3 = v2 - d; v1 = h2 * c + g * h2 * v3; v2 = d + g * v1; c = 2 * v1 - c; d = 2 * v2 - d; y[i] = v2 * amp[i]; } }
  }
  function stab(h, K, x, p, key, q, env) {
    const [n, c, snap, det, bite, cl, fz, dt, len] = K, T = h.t, reg = x[0] < .12 ? -1 : x[0] > .93 ? 1 : 0, tune = T === 1 || T === 2 ? landed(p, n) : tuning(p, n, reg);
    // Decay is the length. Sustain holds it up afterwards: for as long again in Trigger, or until you let go in Gate.
    const S = env ? env.s || 0 : 0, lasts = S > 0 ? (env.gate ? Math.max(len, T === 1 || T === 3 ? 4000 : 2500) : len * 2) : len, L = Math.ceil((lasts / 1000 + .03) * SR);
    // With no clear note, or a chord already in there, thirds turn to mud, so only octaves and fifths are stacked.
    let notes = CHORDS[c][1]; if (p.note === null) notes = [...new Set(notes.map((v) => v === 0 ? 0 : v >= 10 ? 12 : 7))];
    const ct = cents(det) / 100, far = Math.min(1, det / 25), up = Math.min(1, det / 15), both = clamp((det - 39) / 20), V = []; for (const [i, v] of notes.entries()) {
      const g = i ? .82 : 1;
      if (T === 1) for (const d of x[2] < .5 ? [-1, .12, 1] : [-1.3, -.4, .5, 1.2]) V.push({ st: v + d * ct, g: g * .62, pan: clamp(d * .75, -1, 1) * far, at: q() * .02 * far });
      else if (T === 2) for (const [o, w] of [[-12, .8], [0, 1], [12, .5]]) for (const d of [-1, 1]) V.push({ st: v + o + d * ct, g: g * w * .55, pan: d * .6 * far, at: 0 });
      else if (T === 3) for (const [o, w] of x[3] < .5 ? [[0, 1], [12, .6]] : [[0, 1], [7, .32], [12, .6], [24, .22]]) V.push({ st: v + o, g: g * w * .85, pan: 0, at: 0 }, ...(det > 1 ? [-1, 1].map((d) => ({ st: v + o + d * ct, g: g * w * .5 * up, pan: d * .7, at: 0 })) : []));
      else if (T === 4) for (const d of [-1, 1]) V.push({ st: v + d * ct, g: g * .6, pan: d * (.25 + i * .15) * far, at: q() * .006 * far });
      else V.push({ st: v, g, pan: (i % 2 ? 1 : -1) * Math.min(1, i) * .35, at: 0 }, ...(det > 1 ? [{ st: v + ct, g: g * .5 * up, pan: .4, at: 0 }] : []), ...(both ? [{ st: v - ct, g: g * .5 * both, pan: -.4, at: 0 }] : []));
    }
    // Snap's top 60% also drops the pitch into the note, as on an 808 kick. The drop slows down with Attack, or the fade-in would hide it.
    const s2 = snap / 100, drop = 30 * Math.pow(Math.max(0, (s2 - .4) / .6), 1.5) * (T === 2 ? .6 : 1), dropT = (.011 + .55 * Math.min(.06, (env ? env.a : 0) / 1000)) * SR, dropAt = (i) => drop ? ratio(drop * Math.exp(-i / dropT)) : 1;
    const top = Math.max(...V.map((v) => v.st)), need = (L + dropT * 3 * (ratio(drop) - 1)) * ratio(top + tune.st + key) * (T === 2 ? 1.25 : 1) + 2000, src = extend(p, Math.min(need, SR * 9), x[4] < .5 ? 'grains' : 'stretch', q, T === 1 && x[5] < .5);
    const Lc = new Float32Array(L), Rc = new Float32Array(L), climbT = .08 + x[6] * .05, from = 12 + x[7] * 4, past = 3 + (x[6] + x[7]) % 1 * 2.5, back = (.2 + x[6] * .2) / 3;
    // Hoover's move: from about an octave below, surge past the note in around a tenth of a second, then fall back onto it.
    const surge = (t) => t < climbT ? -from + (from + past) * (1 - Math.pow(1 - t / climbT, 1.6)) : past * Math.exp(-(t - climbT) / back);
    // Every copy moves together, so the surge, wobble and drop are worked out once.
    const moves = T === 2 || drop ? new Float64Array(L) : null; if (moves) for (let i = 0; i < L; i++) { const t = i / SR; moves[i] = (T === 2 ? ratio(surge(t) + Math.sin(TAU * 5.5 * t) * .12) : 1) * dropAt(i); }
    for (const v of V) {
      const r0 = ratio(v.st + tune.st + key), one = src.ch[0] === src.ch[1], a = bend(src.ch[0], L, r0, v.at * SR, moves), b = one ? a : bend(src.ch[1], L, r0, v.at * SR, moves), hp = v.st > 2 ? 160 : 25, gl = v.g * Math.min(1, 1 - v.pan), gr = v.g * Math.min(1, 1 + v.pan);
      const fa = pass(a, 'hi', hp, .707), fb = one ? fa : pass(b, 'hi', hp, .707); for (let i = 0; i < L; i++) { Lc[i] += fa[i] * gl; Rc[i] += fb[i] * gr; }
    }
    if (T === 2) for (const [y, f] of [[Lc, 0], [Rc, .5]]) { const s = y.slice(); for (let i = 0; i < L; i++) y[i] = s[i] * .8 + at(s, i - (.011 + .004 * Math.sin(TAU * (.7 * i / SR + f))) * SR) * .6; }
    // Snap also closes the filter and the volume faster, and drops the body below the front.
    const s = snap / 100, fd = Math.exp(lerp(Math.log(len / 1000 * .6), Math.log(.022), Math.pow(s, .8))), hold = lerp(.7, .02, Math.pow(s, .7)), body = 1 - .62 * s * s, bodyT = .018 + (env ? env.a : 0) / 1000, base = biteHz(bite), res = T === 4 ? 1.3 : T === 1 ? 1.1 : .8;
    // The filter's path and the volume's path are the same on both sides, so work them out once.
    const hzs = new Float64Array(Math.ceil(L / 16)), amp = new Float64Array(L), fall = lerp(1.4, 4, s), held = S && env.gate;
    for (let i = 0; i < L; i += 16) hzs[i >> 4] = clamp(base * Math.pow(2, (Math.exp(-i / SR / fd) - .5 + .12 * s) * (1 + s * (T === 3 ? 3 : 5.2))), 90, 19000);
    for (let i = 0; i < L; i++) { const t = i / SR, u = t / (len / 1000), a0 = u < hold ? 1 : u >= 1 ? 0 : Math.pow((1 - u) / (1 - hold), fall) * (body < 1 ? body + (1 - body) * Math.exp(-t / bodyT) : 1); let a = S + (1 - S) * a0; if (held) { const o = (lasts / 1000 - t) / .8; if (o < 1) a *= o > 0 ? Math.pow(o, 1.3) : 0; } amp[i] = a; }
    sweep([Lc, Rc], hzs, res, .6, amp);
    return { L: Lc, R: Rc, tune, hz: 440 * ratio((tune.note === null ? 48 + (tune.lift || 0) : tune.note) + key - 69), smeared: src.smeared, bite: 0, cl, fz, dt };
  }

  /** Land starts away from the note and arrives on it. Leave (`away`) starts on the note and goes. Brake leaves unless told otherwise; the rest land.
      Held in Gate, the pitch stays where it ended up until you let go, either way. Only a Brake that leaves still stops dead. */
  const leaves = (h) => h.away === undefined ? h.t === 2 : !!h.away;
  function bender(h, K, x, p, key, q, env) {
    const [n, far, curve, len, bite, cl, fz, dt] = K, T = h.t, reach = leaves(h) && T !== 2 ? Math.max(1, Math.round(far)) : far, reg = x[0] < .14 ? -1 : 0, tune = tuning(p, n, reg), sec = len / 1000, away = leaves(h), held = !(away && T === 2) && !!(env && env.gate), all = held ? Math.max(4, sec + 2) : sec, N = Math.ceil(all * SR), r0 = ratio(tune.st + key), shape = (u) => Math.pow(u, Math.pow(2.6, -curve));
    const glide = T === 0 ? .72 + x[1] * .2 : T === 1 ? .9 : 1, vibHz = 4 + x[2] * 2.6, vib = .28 + x[3] * .4, dipAt = .22 + x[4] * .22;
    const wobble = (t, u) => Math.sin(TAU * vibHz * t) * vib * Math.pow(Math.min(u, 1), 1.3);
    const st = (t) => { const u = t / sec;
      if (away && T !== 2) { const go = shape(clamp(u / .94)), dip = reach * .35;
        if (T === 1) return reach * go;
        if (T === 3) return u < dipAt ? -dip * Math.sin(u / dipAt * Math.PI / 2) : -dip + (reach + dip) * shape(clamp((u - dipAt) / (.94 - dipAt)));
        return -reach * go + (T === 4 ? wobble(t, u) : 0); }
      if (T === 2 && !away) return -reach * (1 - shape(clamp(u / .8)));   // a record spinning up to speed
      if (T === 0) return reach * (1 - shape(clamp(u / glide)));
      if (T === 1) return -reach * (1 - shape(clamp(u / glide)));
      if (T === 2) return -reach * Math.pow(u, lerp(1.7, .8, (curve + 1) / 2));
      if (T === 3) return u < dipAt ? -reach * Math.sin(u / dipAt * Math.PI / 2) : -reach * (1 - shape(clamp((u - dipAt) / (.94 - dipAt) * 1.02)));
      return reach * (1 - shape(clamp(u / .9))) + wobble(t, u); };
    const path = new Float64Array(N); for (let i = 0; i < N; i++) path[i] = ratio(st(i / SR)); let need = 0; for (let i = 0; i < N; i += 32) need += r0 * path[i] * 32;
    // Smear first, then bend: a bend eats the sample, and short ones run out.
    const src = extend(p, need + 64, x[5] < .5 ? 'stretch' : 'grains', q, T === 4 || (T !== 2 && x[6] < .45)), two = src.ch[0] !== src.ch[1], A = bend(src.ch[0], N, r0, 0, path), B = two ? bend(src.ch[1], N, r0, 0, path) : A.slice();
    const base = biteHz(bite);
    const hzs = new Float64Array(Math.ceil(N / 16)), amp = new Float64Array(N);
    for (let i = 0; i < N; i += 16) { const t = i / SR, u = Math.min(1, t / sec); hzs[i >> 4] = clamp(T === 2 ? base * ratio(st(t) * 1.15) + 60 : T === 1 || T === 3 ? base * lerp(.45, 1.5, u) : base * lerp(1.5, .55, u), 80, 19000); }
    const end = (t, u) => held ? Math.pow(clamp((all - t) / .8), 1.3) : clamp((1 - u) / .3) ** 1.3;
    for (let i = 0; i < N; i++) { const t = i / SR, u = t / sec, a = T === 2 && !away ? Math.min(1, .25 + u * 2.5) * end(t, u) : held ? (T === 1 || T === 3 ? Math.min(1, .5 + u * .7) : 1) * end(t, u) : T === 1 || T === 3 ? Math.min(1, .5 + u * .7) * clamp((sec - t) / .007) : T === 2 ? Math.pow(clamp((1 - u) * 3), .6) : clamp((1 - u) / (T === 4 ? .35 : .3)) ** 1.3; amp[i] = a * Math.min(1, t / .002); }
    sweep([A, B], hzs, .9, .6, amp);
    return { L: A, R: B, tune, hz: 440 * ratio((tune.note === null ? 48 : tune.note) + key - 69), smeared: src.smeared, bite: 0, cl, fz, dt };
  }

  /** One trip round the echo: darker, thinner, dirtier, a touch more spread. The level never grows here, however hard it is driven. */
  function lap(x, o, n) {
    const f = svf().set(o.dark, .75), g = svf().set(o.thin), A = new Float32Array(Math.floor(o.blurMs * (1 + n * .13) / 1000 * SR) + 1); let j = 0, y = new Float32Array(x.length); const was = rms(x);
    for (let i = 0; i < x.length; i++) { let v = g.run(f.run(x[i]).lo).hi; const d = A[j], w = v + d * o.blur; A[j] = w; v = d - w * o.blur; if (++j >= A.length) j = 0; y[i] = v; }
    y = clang(y, o.cl * .5, o.hz); if (o.drive) { const pk = peakOf(y) || 1; for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] / pk * o.drive); } const k = Math.min(6, was / (rms(y) || 1)); for (let i = 0; i < y.length; i++) y[i] *= k; return y;
  }
  function dub(h, K, x, p, key, q, bpm, env) {
    const [n, time, reps, drift, bite, cl, fz, dt] = K, T = h.t, tune = tuning(p, n, x[0] < .12 ? -1 : 0), step = TIMES[time][1] * 60 / bpm, r0 = ratio(tune.st + key), hz = 440 * ratio((tune.note === null ? 48 : tune.note) + key - 69);
    const hitLen = Math.min(lerp(.07, .42, x[1] ** 1.3), p.end / r0 / SR, 1), H = Math.ceil(hitLen * SR), hit = bend(p.x, H, r0), fade = Math.min(H, Math.floor(hitLen * .5 * SR)); for (let i = 0; i < fade; i++) hit[H - 1 - i] *= Math.pow(i / fade, 1.2);
    let clean = fizz(clang(hit, cl, hz), fz, q); clean = T === 4 || dt > 60 ? dirt(clean, dt * .5) : clean.slice();
    // The envelope shapes the hit before the echo hears it, so every repeat has the same front.
    const ref = clean.slice(); envelope([clean], env);
    const c = dt / 100, o = { dark: clamp(biteHz(bite) * (T === 1 ? 1.5 : 1.15), 300, 15000), thin: 110 + x[2] * 170, blur: [.28, .2, .35, .3, .45][T] + x[3] * .15, blurMs: 9 + x[4] * 16, cl, hz, drive: c > .04 ? 1 + c * c * 14 : 0 };
    const keep = Math.pow(10, -(T === 4 ? 30 : 34) / 20 / reps), from = T < 2 ? Math.floor(x[5] * 3) : 0, gain = [.78, .85, .9, .85, .6][T], tail = .5, total = Math.min(11, step * (reps + 1) + 1.2), N = Math.ceil(total * SR), wet = new Float32Array(N), side = new Float32Array(N), spread = .15 + x[6] * .45;
    if (T === 2 || T === 3) {
      // Tape: the delay time itself moves, so the pitch slides and the gaps stretch or tighten with it.
      const k = drift || (T === 2 ? -1 : 1), slope = 1 - ratio(k), buf = new Float32Array(N + 4), f = svf().set(o.dark, .75), g = svf().set(o.thin), fb = Math.pow(10, -24 / 20 / reps), pk = peakOf(hit) || 1, A = new Float32Array(Math.floor(o.blurMs / 1000 * SR)); let D = step * SR, j = 0, wow = x[7] * TAU, out = 1;
      const start = step * SR * .9, wob = .0006 + x[8] * .0014;
      for (let i = 0; i < N; i++) {
        if (i > start) D = clamp(D + slope * clamp((i - start) / (SR * .25)), .028 * SR, 2.4 * SR);
        const back = D * (1 + wob * Math.sin(TAU * .9 * i / SR + wow)) ; let v = i - back > 0 ? at(buf, i - back) : 0; v = g.run(f.run(v).lo).hi; if (o.drive) v = Math.tanh(v / pk * o.drive) * pk / Math.max(1, o.drive * .55) * 1.05; v = pk * 1.05 * Math.tanh(v / pk / 1.05);
        const d = A[j], w = v + d * o.blur * .6; A[j] = w; const s = d - w * o.blur * .6; if (++j >= A.length) j = 0;
        if (D <= .03 * SR) out *= 1 - 2.2 / SR;   // Spiral has tightened into a buzz: let it go
        buf[i] = (clean[i] || 0) + s * fb * out; wet[i] = s * gain * 1.15 * out; }
    } else {
      // In time: every repeat starts on the beat, and is the last one played again at its new speed.
      let w = clean, lv = rms(clean);
      for (let r = 1; r <= reps; r++) {
        const t = Math.round(r * step * SR); if (t >= N) break; const k = r > from ? drift : 0; w = lap(w, o, r);
        if (k) { const m = ratio(k), L = Math.min(Math.ceil(w.length / m), Math.floor(2.5 * SR)); w = bend(w, L, m); } else { const z = new Float32Array(Math.min(w.length + 900, 2.5 * SR)); z.set(w.subarray(0, z.length)); w = z; }
        const u = r / reps, g = gain * (T === 4 ? .75 + .6 * u : Math.pow(keep, r - 1)) * Math.min(1.6, lv / (rms(w, 0, Math.min(w.length, H)) || 1)), pan = (r % 2 ? 1 : -1) * spread, last = T === 4 && r === reps;
        for (let i = 0; i < w.length && t + i < N; i++) { const v = w[i] * g * (last ? clamp((step * SR - i) / 800) : 1); wet[t + i] += v; side[t + i] += v * pan; }
      }
      if (T === 4) { const cut = Math.round((reps + 1) * step * SR); for (let i = 0; i < N; i++) if (i > cut - 600) { const a = clamp((cut - i) / 600); wet[i] *= a; side[i] *= a; } }
      if (T === 1) {   // Squawk: a sharp high-pass sweeping through the repeats
        const lo = 260 + x[8] * 300, hi = 1500 + x[9] * 2600, up = x[10] < .5, res = 4 + x[11] * 5, rate = (.5 + Math.round(x[7] * 2)) / (step * (reps + 1)), F = [svf(), svf()], a = rms(wet);
        for (let i = 0; i < N; i++) { if (i % 16 === 0) { const u = .5 - .5 * Math.cos(TAU * rate * i / SR + (up ? 0 : Math.PI)), f = lo * Math.pow(hi / lo, u); F[0].set(f, res); F[1].set(f, res); } wet[i] = F[0].run(wet[i]).hi * .8 + F[0].bp * .5; side[i] = F[1].run(side[i]).hi * .8; }
        const b = a / (rms(wet) || 1); for (let i = 0; i < N; i++) { wet[i] *= b * .9; side[i] *= b * .9; }
      }
    }
    // Nothing may come out louder than the hit that started it.
    const E = 1323; let top = 0; for (let i = 0; i < clean.length; i += 441) top = Math.max(top, rms(clean, i, Math.min(clean.length, i + E))); const M = Math.ceil(N / 441) + 2, red = new Float32Array(M).fill(1), pk = peakOf(clean) * .98;
    for (let i = 0; i < M; i++) { const a = i * 441, l = Math.max(rms(wet, Math.max(0, a - 661), Math.min(N, a + 662)) / (top * .95 || 1), 0); red[i] = l > 1 ? 1 / l : 1; } for (let i = 1; i < M; i++) red[i] = Math.min(red[i], red[i - 1] + .03); for (let i = M - 2; i >= 0; i--) red[i] = Math.min(red[i], red[i + 1] + .15);
    for (let i = 0; i < N; i++) { const j = Math.floor(i / 441), g = lerp(red[j], red[j + 1], i / 441 - j); const v = wet[i] * g, z = side[i] * g, b = Math.abs(v) + Math.abs(z), m = b > 1e-9 ? pk * Math.tanh(b / pk) / b : 0; wet[i] = v * m; side[i] = z * m; }
    const dry = T === 0 && x[9] < .25 ? clean.map((v) => v * .0) : clean, end = Math.min(N, lastSound(wet) + 400), L = new Float32Array(Math.max(end, 2000)), R = new Float32Array(L.length); for (let i = 0; i < L.length; i++) { L[i] = (wet[i] || 0) + (side[i] || 0); R[i] = (wet[i] || 0) - (side[i] || 0); }
    mono(L, R, 180); const most = Math.max(peakOf(L), peakOf(R)) / pk; if (most > 1) for (let i = 0; i < L.length; i++) { L[i] /= most; R[i] /= most; } return { L: dry.slice(), R: dry.slice(), wet: [L, R], ref, tune, hz, step, noHit: dry !== clean && T === 0 };
  }
  const lastSound = (x) => { const m = peakOf(x) * .0025; let i = x.length - 1; while (i > 0 && Math.abs(x[i]) < m) i--; return i; };

  /** Makes a sound. `key` is semitones from C3. Returns left, right, and for Dub the echoes on their own, so that a new hit can cut one and not the other. */
  function render(h, data, start, { key = 0, bpm = 130, env = null } = {}) {
    const p = prepare(data, start), { x } = natural(h), D = knobs(h), K = pos(h).map((v, i) => i === 6 ? fizzOf(v) : real(D[i], v)), q = rng(h.s * 97 + h.t * 3 + 11); if (ENGINES[h.e].name === 'Dub') return finish(dub(h, K, x, p, key, q, bpm, env));
    const o = (h.e === 0 ? stab : bender)(h, K, x, p, key, q, env), hz = o.hz; let s1 = rng(h.s + 5), s2 = rng(h.s + 6);
    o.L = dirt(fizz(clang(o.L, o.cl, hz), o.fz, s1), o.dt); o.R = dirt(fizz(clang(o.R, o.cl, hz), o.fz, s2), o.dt); mono(o.L, o.R, 180);
    const n = o.L.length, e = Math.min(n, 180); for (let i = 0; i < e; i++) { o.L[n - 1 - i] *= i / e; o.R[n - 1 - i] *= i / e; } finish(o); envelope([o.L, o.R], h.e === 0 && env ? { ...env, d: null } : env); return o;
  }
  /** Evens out how loud sounds seem, so none jumps out. The low end counts for less, as it does to the ear. */
  function finish(o) {
    for (const y of [o.L, o.R, ...(o.wet || [])]) for (let i = 0; i < y.length; i++) if (!Number.isFinite(y[i])) y[i] = 0;
    const heard = (y) => { if (!y) return 0; return loud(y); }, loud = (y) => { const z = pass(y, 'hi', 220, .6); let m = 0; for (let i = 0; i < z.length; i += 882) m = Math.max(m, rms(z, i, Math.min(z.length, i + 2205))); return m; }, pk = Math.max(peakOf(o.L), peakOf(o.R), o.ref && !o.noHit ? peakOf(o.ref) : 0, ...(o.wet || []).map(peakOf)), a = Math.max(o.ref && !o.noHit ? heard(o.ref) : 0, heard(o.L), heard(o.R), o.wet && o.noHit ? heard(o.wet[0]) : 0);
    o.gain = Math.min(.92 / (pk || 1), .17 / (a || 1)); o.seconds = Math.max(o.L.length, o.wet ? o.wet[0].length : 0) / SR; return o;
  }
  /** An outline of a sound or a sample, `n` points along the top and back along the bottom. */
  const shape = (d, n, h, y0 = h / 2, tall = h * .47) => { const up = [], dn = [], pk = peakOf(d) || 1e-6; for (let i = 0; i < n; i++) { let m = 0; const a = Math.floor(i * d.length / n), b = Math.max(a + 1, Math.floor((i + 1) * d.length / n)), j = Math.max(1, Math.floor((b - a) / 200)); for (let q = a; q < b; q += j) m = Math.max(m, Math.abs(d[q] || 0)); m = Math.max(.012, m / pk); up.push([i / (n - 1), y0 - m * tall]); dn.push([i / (n - 1), y0 + m * tall]); } return [...up, ...dn.reverse()]; };
  /** Everything the page needs to play and draw a sound, as plain data that can cross from a worker. */
  function make(h, data, start, opt) { const o = render(h, data, start, opt), t = o.tune; let all = o.L; if (o.wet) { all = o.wet[0].slice(); for (let j = 0; j < o.L.length && j < all.length; j++) all[j] += o.L[j]; } return { L: o.L, R: o.R, wet: o.wet || null, gain: o.gain, seconds: o.seconds, note: t.note === null ? null : t.note + opt.key, st: t.st - (t.lift || 0), pts: shape(all, 110, 46, 23, 21) }; }
  return { shape, make, leaves, withK, SR, ENGINES, LIVE, CHORDS, TIMES, rng, real, place, knobs, natural, pos, prepare, tuning, noteName, render, fresh: () => 1 };
})();
if (typeof module !== 'undefined') module.exports = PINCH;
