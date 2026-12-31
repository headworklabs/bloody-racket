// In a browser: Web Audio plays the sound and local storage remembers it. This part never ships.
function webHost() {
  let ac = null, out = null, send = null, saver = null, timer, echo = false;
  const last = [], cache = new Map(), RATE = ZAP.SR;
  const SHUT = Float32Array.from({ length: 65 }, (_, i) => 0.5 + 0.5 * Math.cos(Math.PI * i / 64));
  const audio = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); out.threshold.value = -6; out.ratio.value = 5; out.attack.value = 0.003; out.release.value = 0.1; out.connect(ac.destination);
      const d = ac.createDelay(1), hp = ac.createBiquadFilter(), fb = ac.createGain(), wet = ac.createGain();
      send = ac.createGain(); send.gain.value = echo ? 1 : 0; d.delayTime.value = 60 / 130 * 0.75; hp.type = 'highpass'; hp.frequency.value = 180; fb.gain.value = 0.66; wet.gain.value = 0.6;
      send.connect(d); d.connect(hp); hp.connect(fb); fb.connect(d); hp.connect(wet); wet.connect(out);
    }
    if (ac.state !== 'running') ac.resume();
    return ac;
  };
  const now = (slot) => { const x = S.eng[slot]; return x.hist[x.cur]; };
  const sound = (slot, shift, hit = 1) => {
    const h = now(slot), tail = tailShare(S.eng[slot], h), vel = Math.round(hit * 20) / 20, key = JSON.stringify([h.v, h.e, h.t, h.s, h.m, h.k, shift, tail, vel]);
    let b = cache.get(key);
    if (!b) {
      const r = ZAP.render({ ...h, shift, vel }), d = ZAP.soften(r, h, tail), buf = ac.createBuffer(1, d.length, RATE);
      // Evens out how loud sounds seem, so Level 0 is a fair starting point for all of them.
      buf.copyToChannel(d, 0); b = { buf, gain: vel === 1 ? ZAP.level(r) : sound(slot, shift).gain };
      if (cache.size > 200) cache.delete(cache.keys().next().value); cache.set(key, b);
    }
    return b;
  };
  const store = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem('zapdev', JSON.stringify(S)); } catch { /* private window */ } }, 200); };
  if (window.claude && claude.use) claude.use('downloads').then((d) => { saver = d; }).catch(() => {});
  return {
    commit: store, store, knob: store, grab() {}, drop() {}, mode: store, select: store,
    /** Each engine cuts off only its own last hit. */
    strike(slot, vel, shift = 0, when = 0) {
      const c = audio(), b = sound(slot, shift, vel), t = when || c.currentTime, src = c.createBufferSource(), g = c.createGain(), gate = c.createGain();
      src.buffer = b.buf; g.gain.value = b.gain * Math.pow(vel, 1.3) * Math.pow(10, S.eng[slot].level / 20);
      src.connect(gate); gate.connect(g); g.connect(out); g.connect(send); src.start(t);
      const was = last[slot]; if (was) { was.g.gain.setTargetAtTime(0, t, 0.0015); try { was.src.stop(t + 0.02); } catch { /* already over */ } }
      last[slot] = { src, g, gate, t };
    },
    /** Gate: fades out over the Tail, or 3 ms when it is Hard. The 20 ms head start keeps a short fade from being missed. */
    release(slot, when = 0) {
      const o = last[slot]; if (!o || o.off || !S.eng[slot].gate) return;
      const t = Math.max(when, ac.currentTime + 0.02), d = Math.max(0.003, tailOf(S.eng[slot]) / 1000); o.off = true;
      try { o.gate.gain.setValueCurveAtTime(SHUT, t, d); o.src.stop(t + d + 0.01); } catch { /* already over */ }
    },
    async save(slot, name) {
      const h = now(slot), file = wav(ZAP.soften(ZAP.render(h), h, tailShare(S.eng[slot], h)), RATE);
      if (saver) { try { await saver.save({ filename: name, data: file }); } catch { /* cancelled */ } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    savePresets(list) { try { localStorage.setItem('zapdev-presets', JSON.stringify(list)); } catch { /* private window */ } },
    presets: async () => null,
    start() {
      let s = null, p = [];
      try { s = JSON.parse(localStorage.getItem('zapdev')); p = JSON.parse(localStorage.getItem('zapdev-presets')) || []; } catch { /* nothing saved */ }
      // The first Zap Dev kept Tail as a share of the sound.
      for (const x of s ? s.eng : []) if (!x.tails) { x.tails = [x.gate || !x.tail ? 0 : Math.round(x.tail * ZAP.patch(x.hist[x.cur]).L * 1000), TAILS[1]]; delete x.tail; }
      boot(s, p);
    },
    time: () => audio().currentTime,
    echo(on) { echo = on; audio(); send.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.01); },
  };
}
function wav(r, sr) {
  const n = r.length, b = new DataView(new ArrayBuffer(44 + n * 3)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 3, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 3, true); b.setUint16(32, 3, true); b.setUint16(34, 24, true); w(36, 'data'); b.setUint32(40, n * 3, true);
  for (let i = 0; i < n; i++) { const v = Math.round(clamp(r[i], -1, 1) * 8388607); b.setUint8(44 + i * 3, v & 255); b.setUint8(45 + i * 3, v >> 8 & 255); b.setUint8(46 + i * 3, v >> 16 & 255); }
  return new Blob([b.buffer], { type: 'audio/wav' });
}
