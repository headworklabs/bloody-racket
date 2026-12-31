// Zap sound engine. A sound is { e, t, s, m, k }:
//   v recipe version (none means 1), e engine, t type, s seed, m list of [seed, amount] mutations, k eight knob positions (0-1) or null.
// The same five values always give the same sound. No Math.random in here.
const ZAP = (() => {
  const SR = 44100, OVER = 4, SRO = SR * OVER, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, x) => a + (b - a) * x;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const rng = s => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } };

  // Knobs. Each maps 0-1 to a real unit. kind: lin, log, int.
  const K = (name, unit, lo, hi, kind = 'lin') => ({ name, unit, lo, hi, kind });
  const pct = n => K(n, '%', 0, 100), COLOUR = [pct('Bite'), pct('Clang'), pct('Fizz'), pct('Dirt')];
  const CURVE = K('Curve', 'curve', -1, 1);
  const tune = (lo, hi) => K('Tune', 'note', lo, hi, 'int');

  // A type: [name, ranges for the eight knobs in real units, extras]
  // Tune ranges are in MIDI notes. Extras: oct shifts Tune, and flags pick the recipe.
  const ENGINES = [
    { name: 'Zap', lock: 0, knobs: [tune(29, 77), K('Reach', 'oct', 1, 7), CURVE, K('Length', 'ms', 20, 450, 'log'), ...COLOUR], types: [
      ['Snap',   [[41, 60], [3.6, 6], [.45, .95], [32, 85], [0, 25], [0, 12], [0, 6], [0, 35]], { d: [2, 3.5] }],
      ['Pew',    [[45, 67], [2.6, 4.8], [-.05, .4], [100, 250], [0, 45], [0, 10], [0, 5], [0, 25]], { d: [1.2, 2.6], tri: 1 }],
      ['Acid',   [[40, 56], [3.6, 6.2], [.05, .6], [90, 320], [62, 96], [0, 8], [0, 6], [15, 65]], { d: [1, 2.2], acid: 1 }],
      ['Metal',  [[43, 65], [2, 4.6], [.05, .7], [70, 280], [0, 30], [45, 100], [0, 8], [0, 45]], { d: [1.5, 3.2], clash: 1 }],
      ['Static', [[43, 67], [2.8, 5.5], [0, .7], [50, 260], [0, 30], [0, 30], [68, 100], [0, 50]], { d: [1.4, 3] }] ] },
    { name: 'Zip', lock: 0, knobs: [tune(77, 122), K('Reach', 'oct', .5, 5.5), CURVE, K('Length', 'ms', 30, 500, 'log'), ...COLOUR], types: [
      ['Flick',  [[92, 112], [1.4, 2.6], [-.4, .3], [40, 80], [0, 20], [0, 10], [0, 5], [0, 20]], {}],
      ['Yank',   [[92, 116], [2.6, 4.8], [-.95, -.55], [150, 420], [0, 45], [0, 20], [0, 10], [0, 40]], { tri: 1 }],
      ['Acid',   [[96, 114], [3.4, 5.2], [-.6, .1], [110, 340], [62, 96], [0, 8], [0, 6], [15, 65]], { acid: 1 }],
      ['Metal',  [[88, 108], [2, 4], [-.65, 0], [110, 380], [0, 35], [45, 100], [0, 8], [30, 85]], { clash: 1 }],
      ['Static', [[96, 118], [2.4, 4.8], [-.7, .1], [90, 400], [0, 30], [0, 30], [68, 100], [0, 50]], {}] ] },
    { name: 'Laser', lock: 0, knobs: [tune(41, 89), K('Reach', 'oct', .3, 5), K('Repeat', 'hz', 3, 30, 'log'), K('Length', 'ms', 150, 1200, 'log'), ...COLOUR], types: [
      ['Blaster',  [[50, 67], [2.4, 4.4], [5, 10], [380, 900], [0, 50], [0, 35], [0, 12], [0, 45]], { shot: [2, 4] }],
      ['Raygun',   [[58, 80], [.8, 2.6], [14, 25], [260, 800], [0, 60], [0, 45], [0, 10], [0, 50]], { shot: [0, .5], drift: 1 }],
      ['Overload', [[52, 74], [1.8, 3.8], [9, 14], [420, 1000], [0, 50], [0, 45], [0, 12], [0, 55]], { shot: [.8, 2], ramp: 1, rise: 1 }],
      ['Meltdown', [[60, 78], [1.4, 3.2], [9, 17], [550, 1200], [0, 60], [5, 60], [0, 14], [10, 65]], { shot: [.4, 1.6], ramp: -1, sink: 1 }],
      ['Swarm',    [[55, 76], [1.2, 3.2], [6, 15], [350, 1000], [0, 45], [0, 45], [0, 12], [0, 45]], { shot: [.3, 1.8], swarm: 1 }] ] },
    { name: 'Chirp', lock: 1, home: 89, knobs: [tune(77, 101), K('Slide', 'st', -12, 12), CURVE, K('Length', 'ms', 20, 250, 'log'), ...COLOUR], types: [
      ['Bird',   [[89, 89], [4, 12], [-.3, .5], [35, 90], [0, 12], [0, 12], [0, 4], [0, 12]], { oct: 1, d: [.6, 1.8] }],
      ['Drip',   [[89, 89], [2, 7], [-.7, -.1], [60, 160], [0, 5], [0, 5], [0, 2], [0, 8]], { d: [3, 5] }],
      ['Sulk',   [[89, 89], [-7, -2], [-.3, .4], [80, 200], [10, 45], [0, 12], [0, 4], [0, 18]], { oct: -1, d: [.8, 2], tri: 1 }],
      ['Croak',  [[89, 89], [-5, 5], [-.4, .4], [70, 200], [20, 70], [30, 85], [0, 18], [10, 60]], { oct: -2, d: [.4, 1.4], buzz: 1, clash: 1 }],
      ['Rubber', [[89, 89], [5, 12], [-.2, .5], [60, 160], [50, 95], [0, 12], [0, 6], [5, 35]], { oct: -1, d: [.4, 1.5], bend: 1, thin: 1 }] ] },
    { name: 'Beep', lock: 1, home: 77, knobs: [tune(65, 89), K('Pulses', 'n', 1, 5, 'int'), K('Fade', '%', 0, 100), K('Length', 'ms', 15, 500, 'log'), ...COLOUR], types: [
      ['Pip',       [[77, 77], [1, 1], [0, 15], [30, 110], [0, 0], [0, 0], [0, 0], [0, 0]], { oct: 1 }],
      ['Sheffield', [[77, 77], [1, 1], [0, 40], [110, 260], [0, 12], [8, 38], [0, 0], [0, 25]], { sub: 1 }],
      ['Chip',      [[77, 77], [1, 1], [0, 30], [35, 130], [65, 100], [0, 5], [0, 0], [0, 30]], { square: 1 }],
      ['Alarm',     [[77, 77], [2, 3], [0, 12], [130, 320], [55, 100], [0, 25], [0, 4], [10, 55]], { oct: 1, square: 1 }],
      ['Dial',      [[77, 77], [1, 1], [0, 10], [60, 190], [0, 10], [0, 8], [0, 0], [0, 22]], { pair: 1 }] ] },
    { name: 'Arp', lock: 1, home: 65, knobs: [tune(53, 77), K('Reach', 'st', 1, 48, 'int'), K('Steps', 'n', 2, 10, 'int'), K('Length', 'ms', 40, 800, 'log'), ...COLOUR], types: [
      ['Coin',      [[65, 65], [3, 12], [2, 2], [110, 260], [30, 100], [0, 12], [0, 0], [0, 30]], { oct: 1, pat: 0, square: 1 }],
      ['Ladder',    [[65, 65], [19, 36], [4, 8], [130, 380], [20, 100], [0, 15], [0, 0], [0, 35]], { pat: 1, square: 1 }],
      ['Tumble',    [[65, 65], [26, 46], [5, 8], [130, 360], [0, 70], [0, 40], [0, 8], [0, 45]], { pat: 2 }],
      ['Mainframe', [[65, 65], [15, 31], [4, 8], [160, 420], [0, 80], [0, 45], [0, 5], [0, 40]], { oct: 1, pat: 3 }],
      ['Dread',     [[65, 65], [7, 20], [3, 7], [160, 480], [10, 80], [5, 60], [0, 6], [5, 55]], { pat: 4, clash: 1 }] ] },
  ];

  const real = (d, x) => { const v = d.kind == 'log' ? d.lo * Math.pow(d.hi / d.lo, x) : lerp(d.lo, d.hi, x); return d.kind == 'int' ? Math.round(v) : v };
  const place = (d, v) => clamp(d.kind == 'log' ? Math.log(v / d.lo) / Math.log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo), 0, 1);
  // The order the Types are shown in. Type numbers themselves never change: saved sounds and votes use them.
  const ORDER = [[1, 3, 4, 2, 0], [0, 3, 4, 2, 1], [0, 1, 2, 3, 4], [0, 4, 3, 2, 1], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]];
  // Version 2 recipes, after James's first votes. Version 1 stays above, untouched, so everything he heard still sounds the same.
  // R ranges, o extras, alt: [chance, ranges to swap, extras to swap]. The low register is one of the alternatives.
  const V2 = {
    '0-0': { R: [[62, 77], [3, 5], [.45, .95], [32, 90], [0, 30], [0, 14], [0, 6], [0, 35]], o: { d: [2, 3.5] }, alt: [[.5, { 0: [41, 57], 1: [3.6, 6] }]] },
    '0-1': { R: [[58, 76], [2.4, 4.4], [-.05, .4], [100, 250], [0, 45], [0, 10], [0, 5], [0, 25]], o: { d: [1.2, 2.6], tri: 1 }, alt: [[.2, { 0: [45, 55], 2: [.2, .5] }]] },
    '0-2': { R: [[59, 73], [2.8, 4.8], [.05, .55], [90, 320], [62, 92], [0, 12], [0, 6], [10, 50]], o: { d: [1.2, 2.6], acid: 1 }, alt: [[.2, { 0: [40, 53], 1: [3.6, 6.2] }]] },
    '0-3': { R: [[57, 74], [2, 4.4], [.05, .6], [80, 280], [0, 35], [45, 100], [0, 8], [0, 45]], o: { d: [1.5, 3.2], clash: 1 }, alt: [[.2, { 0: [43, 54] }]] },
    '0-4': { R: [[58, 76], [2.8, 5], [0, .6], [60, 260], [0, 30], [0, 30], [72, 100], [0, 50]], o: { d: [1.4, 3] }, alt: [[.2, { 0: [43, 54], 2: [.3, .7] }]] },
    '1-1': { R: [[96, 116], [2, 3.4], [-.95, -.5], [150, 420], [0, 45], [0, 20], [0, 10], [0, 40]], o: { tri: 1 }, alt: [[.3, { 0: [92, 104], 1: [3.8, 4.8] }]] },
    '1-2': { R: [[98, 114], [3.2, 4.8], [-.6, .1], [110, 340], [62, 94], [0, 12], [0, 6], [10, 50]], o: { acid: 1, floor: 56 }, alt: [[.2, {}, { floor: 0 }]] },
    '4-0': { R: [[77, 77], [1, 1], [0, 15], [25, 160], [0, 0], [0, 0], [0, 0], [0, 0]], o: { oct: 1 }, alt: [
      [.16, { 2: [70, 100], 3: [90, 260] }, { oct: 1 }], [.16, { 3: [15, 45] }, { oct: 2 }], [.17, { 3: [80, 200], 4: [18, 45] }, { oct: 0 }], [.17, { 2: [30, 90], 3: [60, 200], 5: [28, 60] }, { oct: 1 }], [.16, { 2: [40, 100], 3: [50, 180], 5: [30, 65] }, { oct: 0 }]] },
    '4-1': { R: [[77, 77], [1, 1], [12, 60], [110, 280], [0, 12], [6, 38], [0, 0], [0, 9]], o: { sub: 1 }, alt: [] },
    '5-4': { R: [[65, 65], [7, 20], [3, 6], [200, 480], [10, 62], [5, 60], [0, 6], [5, 50]], o: { pat: 4, clash: 1, fall: [1.3, 2.6] }, alt: [] },
  };
  // Version 3, after round 2. Metal rings for longer, Zip's Acid gets quieter as it opens, and Arp gains Rise and opening clusters.
  // On Arp, Rise takes the place of Fizz, which its Types hardly used. It fades the phrase in: 0 starts at full level.
  const arp = (R, o, odds = [.2, .11, .11, .1]) => ({ R: R.map((v, i) => i == 6 ? [0, 0] : v), o, alt: [
    [odds[0], { 3: [260, 700], 6: [35, 80] }, { style: 'Swell' }], [odds[1], { 3: [220, 520] }, { style: 'Flurry', flurry: 1 }],
    [odds[2], { 3: [340, 700], 6: [12, 30] }, { style: 'Flurry and swell', flurry: 1 }], [odds[3], { 3: [300, 700], 6: [15, 45] }, { style: 'Stack', stack: 1 }]] });
  const V3 = {
    '0-3': { R: [[57, 74], [2.2, 4.4], [0, .5], [190, 420], [5, 35], [60, 100], [0, 6], [0, 45]], o: { d: [1, 2], clash: 1, ring: .5 }, alt: [[.2, { 0: [43, 54] }]] },
    '1-2': { ...V2['1-2'], o: { ...V2['1-2'].o, ease: 1, style: 'Falling' } },
    ...Object.fromEntries([0, 1, 2, 3].map(t => ['5-' + t, arp(ENGINES[5].types[t][1], ENGINES[5].types[t][2])])),
    '5-4': arp([[65, 65], [7, 20], [3, 5], [160, 440], [5, 50], [10, 55], null, [5, 45]], { pat: 4, clash: 1, fall: [1.3, 2.6] }),
  };
  // Version 4, after round 3. One Arp in four gets an opening. Metal rings at fixed clashing pitches, as real metal does.
  // Struck: a quick zap hits a metal bar, bell or sheet, which rings on, highest pitches first. Wire: one hit on a long wire, where
  // high notes travel faster than low ones, so every echo arrives as its own falling "pyew". Zip's Acid can be fat in the middle.
  const QUARTER = [.07, .06, .06, .06], ringing = [[58, 74], [2.4, 4.4], [.15, .75], [230, 450], [30, 85], [70, 100], [0, 5], [0, 22]];
  const V4 = {
    '0-3': { R: ringing, o: { d: [4, 8], clash: 1, struck: 1, style: 'Struck' }, alt: [
      [.1, { 0: [45, 55] }], [.1, { 0: [45, 55] }, { struck: 0, wire: 1, d: [.6, 1.5], style: 'Wire' }], [.4, {}, { struck: 0, wire: 1, d: [.6, 1.5], style: 'Wire' }]] },
    '1-2': { ...V2['1-2'], o: { ...V2['1-2'].o, middle: 1, style: 'Middle' } },
    ...Object.fromEntries([0, 1, 2, 3].map(t => ['5-' + t, arp(ENGINES[5].types[t][1], ENGINES[5].types[t][2], QUARTER)])),
    '5-4': arp([[65, 65], [7, 20], [3, 5], [160, 440], [5, 50], [10, 55], null, [5, 45]], { pat: 4, clash: 1, fall: [1.3, 2.6] }, QUARTER),
  };
  // Which recipe a new roll uses. Zip's Acid is half original (rising) and half Middle, because James wants both.
  const fresh = (e, t, coin) => e == 1 && t == 2 && coin < .5 ? 2 : 4;
  const RISE = ENGINES[5].knobs.map((d, i) => i == 6 ? pct('Rise') : d);
  const knobs = h => h.e == 5 && h.v >= 3 ? RISE : ENGINES[h.e].knobs;
  function recipe(h) {
    const [, R, o] = ENGINES[h.e].types[h.t], key = h.e + '-' + h.t, n = h.v >= 4 && V4[key] || h.v >= 3 && V3[key] || h.v >= 2 && V2[key]; if (!n) return { R, o };
    let die = rng(h.s * 53 + h.e * 11 + h.t + 5)();
    for (const [w, r2, o2] of n.alt) { if (die < w) return { R: n.R.map((v, i) => r2[i] || v), o: { ...n.o, ...o2 } }; die -= w }
    return n;
  }

  // Where the seed and its mutations put the knobs, plus eight hidden dice (x) the panel does not show.
  function natural(h) {
    const D = knobs(h), r = rng(h.s * 31 + h.e * 7 + h.t + 1);
    const k = recipe(h).R.map(([a, b], i) => { const d = D[i], u = r(), pa = place(d, a), pb = place(d, b); return place(d, real(d, lerp(pa, pb, u))) });
    const x = Array.from({ length: 8 }, r);
    for (const [ms, ma] of h.m || []) {
      const q = rng(ms * 131 + 17);
      for (let i = 1; i < 8; i++) { const a = q() + q() - 1, d = D[i], span = i < 4 ? .3 : .42; k[i] = place(d, real(d, clamp(k[i] + a * ma * span, 0, 1))) }
      for (let i = 0; i < 8; i++) { const roll = q(), to = q(); if (roll < ma * .55) x[i] = to }
    }
    return { k, x };
  }

  const SETS = [[0, 1, 3, 5, 6, 7, 10, 12, 19, 24], [0, 7, 12, 19, 24, 31, 36, 43, 48], null, [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17, 19, 20, 22, 24, 27, 31, 36], [0, 1, 6, 7, 12, 13, 18, 19, 24, 25, 30, 36]];
  const near = (set, v) => set.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  function pattern(kind, n, reach, x) {
    const out = [], r = rng(1 + Math.floor(x * 9999));
    if (kind == 0) { const top = near(SETS[0].slice(1), reach); for (let i = 0; i < n; i++) out.push(i == n - 1 ? top : i == 0 ? 0 : near(SETS[0], top * i / (n - 1))); return out }
    if (kind == 1) { for (let i = 0; i < n; i++) out.push(near(SETS[1], reach * i / (n - 1))); return out }
    if (kind == 2) { for (let i = 0; i < n; i++) out.push(Math.round(reach * (1 - i / (n - 1)))); return out }
    const set = SETS[kind].filter(v => v <= Math.max(reach, 1));
    for (let i = 0; i < n; i++) { let v; do v = set[Math.floor(r() * set.length)]; while (set.length > 1 && v == out[i - 1]); out.push(v) }
    if (kind == 4) { out[0] = 0; const dark = set.filter(v => v % 12 == 1 || v % 12 == 6); if (!out.some(v => dark.includes(v))) out[1] = dark[0]; for (let i = 1; i < n; i++) if (out[i] == out[i - 1]) out[i] = out[i] ? 0 : dark[0] }
    return out;
  }

  // Everything the voice and the drawing need, in real units.
  function patch(h) {
    const D = knobs(h), { o } = recipe(h), nat = natural(h), k = h.k || nat.k, x = nat.x, v = k.map((p, i) => real(D[i], p));
    const P = { e: h.e, o, x, tune: v[0] + 12 * (o.oct || 0) + (h.shift || 0), a: v[1], b: v[2], L: v[3] / 1000, bite: v[4] / 100, clang: v[5] / 100, fizz: v[6] / 100, dirt: v[7] / 100 };
    // The note Acid holds while the filter moves. A floor lifts it by octaves until it clears the mud.
    P.still = h.e == 1 ? P.tune - P.a * 12 : P.tune; if (o.floor) while (P.still < o.floor) P.still += 12;
    // Hit softly and it loses some edge as well as level. Full velocity changes nothing.
    P.soft = 1 - (h.vel == null ? 1 : h.vel);
    if (P.soft) { P.bite *= 1 - .45 * P.soft; P.dirt *= 1 - .5 * P.soft; if (!o.struck && !o.wire) P.clang *= 1 - .4 * P.soft }
    P.d = o.d ? lerp(...o.d, x[0]) : 0;
    if (D == RISE) { P.rise = P.fizz; P.fizz = 0 }
    P.ratio = o.ring ? [1.73, 2.33, 2.76, 3.53, 4.21][Math.floor(x[1] * 5)] : o.clash ? [1.41, 2.76, 3.53, .71, 1.73, 2.33, 1.19, 4.21][Math.floor(x[1] * 8)] : [1, 2, 3, .5, 2, 1][Math.floor(x[1] * 6)];
    P.width = o.thin ? lerp(.08, .2, x[2]) : o.square ? [.5, .5, .25, .125][Math.floor(x[2] * 4)] : lerp(.3, .5, x[2]);
    P.saw = !o.square && !o.thin && !o.tri && x[3] > .5;
    P.q = lerp(5, 26, x[4]);
    P.layers = [{ dn: 0, rm: 1, g: 1, off: 0 }];
    if (o.swarm) { P.layers.push({ dn: lerp(-7, -2, x[5]), rm: lerp(.74, .9, x[6]), g: .8, off: .33 }); if (x[7] > .35) P.layers.push({ dn: lerp(3, 9, x[7]), rm: lerp(1.12, 1.36, x[5]), g: .65, off: .66 }) }
    if (o.sub) P.layers.push({ dn: -12, rm: 1, g: lerp(.45, .95, x[5]), off: 0 });
    if (o.pair) P.layers.push({ dn: [6, 8.7, 10, 6.3, 13][Math.floor(x[5] * 5)], rm: 1, g: .85, off: 0 });
    if (o.struck || o.wire) {
      const q = rng(3 + Math.floor(x[5] * 9999)), set = [[1, 2.756, 5.404, 8.933, 13.34], [1, 1.19, 1.5, 2, 2.51, 2.66, 3.01, 4.17, 5.43, 6.8], [1, 1.47, 2.09, 2.56, 3.24, 4.16, 5.07, 6.21, 7.9, 9.3]][Math.floor(x[1] * 3)];
      const base = P.tune + [0, 5, 7, 12][Math.floor(x[2] * 4)], bright = lerp(.8, 0, P.bite), last = o.wire ? lerp(.75, 1.25, x[6]) : lerp(1.8, 3.4, x[6]);
      P.metal = set.map(m => ({ n: base + 12 * Math.log2(m), g: Math.pow(m, -bright) * lerp(.45, 1, q()), t: P.L * last * Math.pow(m, -.4), beat: lerp(.002, .007, q()), ph: q(), on: o.wire ? 0 : .05 * (1 - Math.log(m) / Math.log(set[set.length - 1])) })).filter(m => m.n < 130);
      P.bank = P.clang * (o.wire ? .45 : 1); P.clang = 0; P.bite *= o.wire ? 0 : .25;
    }
    if (o.wire) {
      // Pitch falls as a power of time. Reach sets how high it starts, Curve how sharply it drops.
      const E = 24 * (1 + .35 * P.b), p0 = 1 / (Math.pow(2, P.a * 12 / E) - 1), gap = lerp(.28, .6, x[4]), keep = lerp(.78, .9, x[3]);
      P.layers = Array.from({ length: 9 }, (_, i) => ({ dn: 0, rm: 1, off: 0, g: Math.pow(keep, i), wire: 1 + i * gap, E, p0, hide: i > 4 }));
    }
    if (h.e == 5) {
      P.pat = pattern(o.pat, P.b, P.a, x[5]);
      const w = P.pat.map((_, i) => o.pat == 0 && i == P.pat.length - 1 ? 2.6 : 1);
      if (o.flurry) { const q = rng(7 + Math.floor(x[7] * 9999)), from = P.pat[0], set = (SETS[o.pat] || [0, 2, 4, 6, 8, 10, 12]).filter(v => v && v <= 12), many = 3 + Math.floor(x[1] * 4), quick = lerp(.17, .32, x[4]); let last = 0; for (let i = 0; i < many; i++) { let d; do d = set[Math.floor(q() * set.length)]; while (d == last && set.length > 1); last = d; P.pat.unshift(o.pat == 2 ? from - d : from + d); w.unshift(quick) } }
      if (o.stack) { const s = [[5, 12], [7, 12], [-4, -10], [3, 10], [1, 6]][o.pat]; s.forEach(dn => P.layers.push({ dn, rm: 1, g: .62, off: 0, open: lerp(.3, .6, x[7]) })) }
      const sum = w.reduce((a, b) => a + b); let c = 0; P.edge = w.map(q => (c += q) / sum);
    }
    return P;
  }

  // Curve above 0 moves early, below 0 moves late. In and out are 0-1.
  const bow = (p, c) => { const a = c * 8; return Math.abs(a) < .05 ? p : (1 - Math.exp(-a * p)) / (1 - Math.exp(-a)) };
  const cyc = (P, p, l) => { const T = P.L, r = P.b * l.rm, g = P.o.ramp || 0; const up = g > 0 ? .5 * p + .75 * p * p / 1 : g < 0 ? 1.45 * p - .575 * p * p : p; return l.off + r * T * up };

  // Fades in to a peak at m, then out again.
  const middle = (p, m) => p < m ? Math.pow(Math.sin(Math.PI / 2 * p / m), 1.25) : Math.pow(Math.cos(Math.PI / 2 * (p - m) / (1 - m)), 1.1);
  // The gesture at time p (0-1): pitch n in semitones, loudness a, movement u for tone changes, and which stroke it is in.
  function at(P, p, l) {
    const { o, x } = P; let n = P.tune + l.dn, a = 1, u = 1, i = 0;
    if (l.wire) { n += l.E * Math.log2(l.wire * (1 + l.p0) / (p + l.p0)); u = 0; a = clamp((128 - n) / 5, 0, 1) * Math.exp(-P.d * p) * Math.sqrt(1 - p) }
    else if (P.e == 0) { const s = bow(p, P.b); n += P.a * 12 * (1 - s); u = 1 - s; a = Math.exp(-P.d * p) * Math.sqrt(1 - p) }
    else if (P.e == 1) { const s = bow(p, P.b); n -= P.a * 12 * (1 - s); u = s; a = o.middle ? middle(p, lerp(.38, .6, x[0])) : o.ease ? 1 - .82 * Math.pow(p, lerp(.7, 1.4, x[0])) : .22 + .78 * Math.pow(p, lerp(.6, 1.6, x[0])) }
    else if (P.e == 2) {
      const c = cyc(P, p, l), q = c - Math.floor(c); i = Math.floor(c); const s = bow(q, lerp(.05, .55, x[2]));
      n += P.a * 12 * (1 - s); u = 1 - s; a = Math.exp(-lerp(...o.shot, x[0]) * q) * Math.pow(1 - p, lerp(.1, .7, x[3]));
      if (o.drift) n += Math.sin(TAU * (p * lerp(.5, 2.2, x[4]) + x[5])) * lerp(1, 7, x[6]);
      if (o.rise) n += p * p * lerp(3, 16, x[4]);
      if (o.sink) n -= Math.pow(p, 1.5) * lerp(14, 34, x[4]);
    }
    else if (P.e == 3) {
      n -= P.a * (1 - bow(p, P.b)); a = Math.min(1, p * P.L / .003) * Math.exp(-P.d * p) * Math.sqrt(1 - p);
      if (o.bend) n -= lerp(2, 6, x[5]) * Math.pow(clamp((p - .6) / .4, 0, 1), 1.4);
      if (o.buzz) { const c = p * P.L * lerp(26, 75, x[6]); a *= Math.pow(.5 + .5 * Math.cos(TAU * c), 1.5) * .85 + .15 }
    }
    else if (P.e == 4) { const N = P.a, duty = N > 1 ? lerp(.5, .72, x[6]) : 1, c = Math.min(p, .99999) * (N - 1 + duty); i = Math.floor(c); const q = (c - i) / duty; a = q >= 1 ? 0 : lerp(1, Math.exp(-4.5 * q) * Math.sqrt(1 - q), P.b / 100) }
    else if (l.open) { n += P.pat[0]; a = Math.pow(Math.max(0, 1 - p / l.open), .7) * (P.rise ? Math.min(1, Math.pow(p / Math.min(P.rise, l.open * .6), 1.3)) : 1) }
    else { i = P.edge.findIndex(e => p < e); if (i < 0) i = P.edge.length - 1; const from = i ? P.edge[i - 1] : 0, q = (p - from) / (P.edge[i] - from); n += P.pat[i]; a = (o.fall ? clamp((.96 - q) / .2, 0, 1) * Math.exp(-lerp(...o.fall, x[0]) * q) : q > .93 ? 0 : Math.exp(-lerp(0, 2.2, x[0]) * q)) * lerp(1, 1 - p * .8, P.rise ? x[6] * (1 - P.rise) : x[6]);
      // A rising phrase also softens the front of each note, so it swells in without ticking.
      if (P.rise) a *= Math.min(1, Math.pow(p / P.rise, 1.3)) * Math.min(1, q / (.32 * P.rise)) }
    return { n, a, u, i };
  }

  // Halfway filter coefficients for coming back down from four times the rate.
  const TAPS = 95, FIR = (() => { const f = new Float64Array(TAPS), fc = .5 / OVER * .92; let s = 0; for (let i = 0; i < TAPS; i++) { const m = i - (TAPS - 1) / 2, w = .42 - .5 * Math.cos(TAU * i / (TAPS - 1)) + .08 * Math.cos(2 * TAU * i / (TAPS - 1)); f[i] = (m ? Math.sin(TAU * fc * m) / (Math.PI * m) : 2 * fc) * w; s += f[i] } return f.map(v => v / s) })();
  const blep = (t, dt) => t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0;
  const BLOCK = 8;

  function voice(P, l, out, seed) {
    const { o } = P, ring = o.ring || .2, N = out.length, body = Math.round(P.L * SRO), noise = rng(seed + 977), fast = 1 - Math.exp(-1 / (.00025 * SRO / BLOCK));
    const shut = Math.min(.0015 * SRO, body * .1), index = Math.pow(P.clang, 1.5) * 7, fixed = o.acid ? hz(P.still) : 0;
    const res = o.acid ? lerp(1.2, .035, Math.pow(P.bite, .8)) : 1, drive = 1 + P.dirt * P.dirt * 26, hold = P.dirt > .5 ? 1 + (P.dirt - .5) * 26 : 0;
    let ph = 0, mp = 0, z1 = 0, z2 = 0, b1 = 0, b2 = 0, amp = 0, held = 0, wait = 0, f0 = 0, w = hz(at(P, 0, l).n), aw = 0, dcx = 0, dcy = 0;
    for (let s = 0; s < N; s += BLOCK) {
      const p = Math.min(1, s / body), g = at(P, p, l), end = s >= body ? 0 : Math.min(1, (body - s) / shut);
      const wNext = clamp(hz(g.n), 20, 17500), jump = Math.abs(Math.log2(wNext / w)) > .25, dw = jump ? 0 : (wNext - w) / BLOCK; if (jump) w = wNext;
      const aNext = aw + ((s >= body ? 0 : g.a * end) - aw) * fast, da = (aNext - aw) / BLOCK;
      const I = Math.min(index * (ring + (1 - ring) * g.u), Math.max(0, (SRO * .4 - w) / (w * P.ratio) - 1));
      // Bite opens a low-pass that follows the pitch; Acid sweeps it over a still note instead.
      const cut = clamp(o.acid ? w : w * (1.5 + P.bite * P.bite * 26), 30, 20000), G = Math.tan(Math.PI * cut / SRO), D = 1 / (1 + G * (G + res));
      const NG = Math.tan(Math.PI * Math.min(w, 19000) / SRO), nk = 1 / P.q, ND = 1 / (1 + NG * (NG + nk)), nGain = Math.sqrt(SRO / 2 / (w * 1.57 / P.q)) * .5 * nk;
      const tone = Math.pow(1 - P.fizz, .7), hiss = Math.pow(P.fizz, 1.3), m = o.acid ? 1 : Math.min(1, P.bite * 1.6);
      for (let j = 0; j < BLOCK && s + j < N; j++) {
        const f = o.acid ? fixed : w, dt = f / SRO;
        mp += f * P.ratio / SRO; mp -= Math.floor(mp);
        const mod = I > .001 ? I * Math.sin(TAU * mp) : 0;
        ph += dt + (m > 0 && !o.tri && mod ? mod * dt * P.ratio * .35 : 0); ph -= Math.floor(ph);
        let y = o.acid ? 0 : Math.sin(TAU * ph + mod);
        if (m > 0) {
          let r;
          if (o.tri) r = 4 * Math.abs(ph - .5) - 1;
          else if (P.saw || o.acid && P.x[3] > .4) r = 2 * ph - 1 - blep(ph, dt);
          else { let q = ph + 1 - P.width; q -= Math.floor(q); r = (ph < P.width ? 1 : -1) + 1 - 2 * P.width + blep(ph, dt) - blep(q, dt) }
          r += o.acid ? hiss * (noise() * 2 - 1) : 0;
          const hp = (r - (G + res) * z1 - z2) * D, bp = G * hp + z1, lp = G * bp + z2; z1 = G * hp + bp; z2 = G * bp + lp;
          y = o.acid ? lp : y * (1 - m) + lp * m;
        }
        if (hiss > 0 && !o.acid) {
          const v = noise() * 2 - 1, hp = (v - (NG + nk) * b1 - b2) * ND, bp = NG * hp + b1, lp = NG * bp + b2; b1 = NG * hp + bp; b2 = NG * bp + lp;
          y = y * tone + bp * nGain * hiss * 1.6;
        }
        if (P.dirt > .001) y = lerp(y, Math.tanh(y * drive) / Math.tanh(Math.min(drive, 3)), Math.min(1, P.dirt * 5));
        if (hold) { if (--wait <= 0) { held = y; wait += hold } y = held }
        dcy = y - dcx + .9993 * dcy; dcx = y;
        out[s + j] += dcy * aw * l.g; aw += da; w += dw;
      }
      w = wNext; aw = aNext;
    }
  }

  function render(h) {
    const P = patch(h), n = Math.ceil(P.L * SR) + 220, big = new Float32Array(n * OVER), out = new Float32Array(n);
    P.layers.forEach((l, i) => voice(P, l, big, h.s + i * 101));
    const half = (TAPS - 1) / 2; let peak = 0;
    for (let i = 0; i < n; i++) { let v = 0; const c = i * OVER; for (let j = 0; j < TAPS; j++) { const q = c + j - half; if (q >= 0 && q < big.length) v += big[q] * FIR[j] } out[i] = v; peak = Math.max(peak, Math.abs(v)) }
    if (P.metal) {
      const ring = new Float32Array(n), body = P.L * SR; let top = 0;
      for (const m of P.metal) {
        const from = Math.round(m.on * body), w = TAU * hz(m.n) / SR, k = Math.exp(-6.9 / (m.t * SR)); let e = m.g, a = m.ph * TAU, b = a;
        for (let i = from; i < n; i++) { ring[i] += (Math.sin(a) + .8 * Math.sin(b)) * e * Math.min(1, (i - from) / 90); e *= k; a += w; b += w * (1 + m.beat) }
      }
      for (let i = 0; i < n; i++) { const p = i / body; ring[i] *= p >= 1 ? 0 : p > .6 ? Math.cos(Math.PI / 2 * (p - .6) / .4) : 1; top = Math.max(top, Math.abs(ring[i])) }
      const dry = (1 - (P.o.struck ? .62 : .5) * P.bank) / (peak || 1), wet = P.bank * 1.05 / (top || 1), push = 1 + P.dirt * P.dirt * 8; peak = 0;
      for (let i = 0; i < n; i++) { out[i] = Math.tanh((out[i] * dry + ring[i] * wet) * push); peak = Math.max(peak, Math.abs(out[i])) }
    }
    if (P.soft) { const c = 1 - Math.exp(-TAU * 16000 * Math.pow(2, -3.6 * P.soft) / SR); let y = 0; peak = 0; for (let i = 0; i < n; i++) { y += (out[i] - y) * c; out[i] = y; peak = Math.max(peak, Math.abs(y)) } }
    // Ends on true silence, peaks at -1 dB.
    for (let i = 0; i < n; i++) out[i] *= .891 / (peak || 1) * Math.min(1, (n - 1 - i) / 60);
    return out;
  }

  // Tail softens the end of the sound. 0 is hard, exactly as rendered; 1 fades across the whole sound.
  const fade = (p, tail) => tail > 0 && p > 1 - tail ? .5 + .5 * Math.cos(Math.PI * Math.min(1, (p - 1 + tail) / tail)) : 1;
  function soften(r, h, tail) { if (!tail) return r; const n = patch(h).L * SR; return r.map((v, i) => v * fade(i / n, tail)) }

  // How loud it seems, so that a 3 kHz beep does not take your head off next to a low growl.
  function level(r) {
    let lp = 0, e = 0, best = 0; const win = Math.round(SR * .05), q = new Float32Array(r.length), c = 1 - Math.exp(-TAU * 900 / SR);
    for (let i = 0; i < r.length; i++) { lp += (r[i] - lp) * c; const y = r[i] - lp * .72; q[i] = y * y; e += q[i]; if (i >= win) e -= q[i - win]; best = Math.max(best, e) }
    return clamp(.135 / Math.sqrt(best / win), .12, .95);
  }

  // The one shape: strokes of [time 0-1, pitch in semitones, loudness 0-1].
  function shape(h, points = 260) {
    const P = patch(h), strokes = [];
    P.layers.forEach((l, L) => { if (l.hide) return; let cur = null, last = -1; for (let j = 0; j <= points; j++) { const p = j / points, g = at(P, Math.min(p, .9999), l); if (P.o.buzz) g.a = Math.max(g.a, Math.exp(-P.d * p) * Math.sqrt(1 - p) * .2);
      if (g.a < .004 || g.i != last) { cur = null; last = g.i } if (g.a >= .004) { if (!cur) strokes.push(cur = { layer: L, pts: [] }); cur.pts.push([p, g.n, g.a * l.g]) } } });
    // Struck metal also shows its strongest ringing pitches, as thin lines that fade.
    if (P.o.struck) [...P.metal].sort((a, b) => b.g - a.g).slice(0, 4).forEach((m, i) => { const on = m.on; strokes.push({ layer: 9 + i, pts: Array.from({ length: 30 }, (_, j) => { const p = on + (1 - on) * j / 29; return [p, m.n, .3 * m.g * P.bank * Math.exp(-3 * (p - on) * P.L / m.t) * Math.sqrt(1 - p * .98)] }) }) });
    return { seconds: P.L, strokes: strokes.filter(s => s.pts.length > 1) };
  }
  return { SR, ENGINES, ORDER, knobs, recipe, fresh, fade, soften, natural, patch, render, level, shape, real, place, rng, at };
})();
if (typeof module != 'undefined') module.exports = ZAP;
