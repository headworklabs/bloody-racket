// The Blood engine, compiled to WebAssembly. Runs on the page and again in a worker, which draws the waves.
function makeEngine(ex) {
  if (ex.__wasm_call_ctors) ex.__wasm_call_ctors();
  const MAX = 48000 * 12;
  let big = false;
  try { ex.blood_free(ex.blood_alloc(16, 16), 16); } catch { big = true; }
  const get = (n) => { const p = Number(big ? ex.blood_alloc(BigInt(n), 16n) : ex.blood_alloc(n, 16)) >>> 0; if (!p) throw Error('Out of memory'); return p; };
  const at = { k: get(32), m: get(4 * 256), o: get(80), a: get(MAX * 4) };
  const view = (p, n) => new Float32Array(ex.memory.buffer, p, n);
  const put = (h) => { if (h.k) view(at.k, 8).set(h.k); if (h.muts.length) view(at.m, h.muts.length).set(h.muts); };
  return {
    /** Where the knobs sit by themselves (0 to 7), what to print beside each (8 to 15), and the ringing pitch (16). */
    ask(h) {
      put(h);
      ex.donk_grown_knobs(h.kind, h.style, h.seed, h.note, at.m, h.muts.length, at.k, h.k ? 8 : 0, at.o, 17);
      return [...view(at.o, 17)];
    },
    /** The hit, mono, peaking at -1 dB. */
    render(h, sr, shift = 0, vel = 1) {
      put(h);
      const n = ex.donk_grown_hit(h.kind, h.style, h.seed, h.note + shift, at.m, h.muts.length, at.k, h.k ? 8 : 0, sr, vel, at.a, MAX) >>> 0;
      const r = view(at.a, n).slice();
      let top = 0;
      for (const x of r) top = Math.max(top, Math.abs(x));
      if (top > 1e-4) { const g = 0.891 / top * (vel * vel); for (let i = 0; i < n; i++) r[i] *= g; }
      return r;
    },
    tonalKind: (seed) => ex.donk_tonal_kind(seed),
    hatStyle: (seed) => ex.donk_hat_style(seed),
  };
}
/** Boils a hit down to what the button draws: one line round the ring, and how loud it is over time. */
function sketch(r, sr) {
  let last = 0;
  for (let i = r.length - 1; i > 0; i--) if (Math.abs(r[i]) > 0.004) { last = i; break; }
  const span = Math.max(last, sr * 0.09), N = 1100, line = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = Math.floor(i / N * span), e = Math.max(s + 1, Math.floor((i + 1) / N * span));
    let lo = 0, hi = 0, first = 0;
    for (let j = s; j < e && j < r.length; j++) { if (r[j] < lo) { lo = r[j]; first = 1; } if (r[j] > hi) { hi = r[j]; first = 0; } }
    line[i * 2] = first ? hi : lo; line[i * 2 + 1] = first ? lo : hi;
  }
  const step = Math.round(sr * 0.008), env = new Float32Array(Math.ceil(last / step) + 1);
  for (let i = 0; i < env.length; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step && j < r.length; j++) m = Math.max(m, Math.abs(r[j])); env[i] = m; }
  return { line, env, step: step / sr, span: span / sr };
}
