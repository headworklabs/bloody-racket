// In a browser: Web Audio plays the sound and local storage remembers it. This part never ships.
function webHost() {
  let ac = null, out = null, last = [], saver = null, timer;
  const audio = () => {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.threshold.value = -6; out.ratio.value = 6; out.attack.value = 0.003; out.release.value = 0.1; out.connect(ac.destination); }
    if (ac.state !== 'running') ac.resume();
    return ac;
  };
  const cache = new Map();
  const buffer = (slot, shift, vel) => {
    const h = S.eng[slot].hist[S.eng[slot].cur], v = Math.round(vel * 20) / 20, key = JSON.stringify([h.kind, h.style, h.seed, h.note, h.muts, h.k, shift, v]);
    let b = cache.get(key);
    if (!b) { const r = synth.render(h, ac.sampleRate, shift, v); b = ac.createBuffer(1, Math.max(1, r.length), ac.sampleRate); b.copyToChannel(r, 0); if (cache.size > 200) cache.delete(cache.keys().next().value); cache.set(key, b); }
    return b;
  };
  const store = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem('donkdev', JSON.stringify(S)); } catch { /* private window */ } }, 200); };
  if (window.claude && claude.use) claude.use('downloads').then((d) => { saver = d; }).catch(() => {});
  return {
    commit: store, store, knob: store, grab() {}, drop() {}, mode: store, select: store,
    /** Each engine cuts off only its own last hit. */
    strike(slot, vel, shift = 0, when = 0) {
      const c = audio(), t = when || c.currentTime, src = c.createBufferSource(), g = c.createGain();
      src.buffer = buffer(slot, shift, vel); g.gain.value = Math.pow(10, S.eng[slot].level / 20);
      src.connect(g); g.connect(out); src.start(t);
      const was = last[slot]; if (was) { was.g.gain.setTargetAtTime(0, t, 0.0015); was.src.stop(t + 0.02); }
      last[slot] = { src, g };
    },
    async save(slot, name) {
      const h = S.eng[slot].hist[S.eng[slot].cur], file = wav(synth.render(h, 44100), 44100);
      if (saver) { try { await saver.save({ filename: name, data: file }); } catch { /* cancelled */ } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    savePresets(list) { try { localStorage.setItem('donkdev-presets', JSON.stringify(list)); } catch { /* private window */ } },
    presets: async () => null,
    start() {
      let s = null, p = [];
      try { s = JSON.parse(localStorage.getItem('donkdev')); p = JSON.parse(localStorage.getItem('donkdev-presets')) || []; } catch { /* nothing saved */ }
      boot(s, p);
    },
    time: () => audio().currentTime,
  };
}
function wav(r, sr) {
  const n = r.length, b = new DataView(new ArrayBuffer(44 + n * 3)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 3, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 3, true); b.setUint16(32, 3, true); b.setUint16(34, 24, true); w(36, 'data'); b.setUint32(40, n * 3, true);
  for (let i = 0; i < n; i++) { const v = Math.round(clamp(r[i], -1, 1) * 8388607); b.setUint8(44 + i * 3, v & 255); b.setUint8(45 + i * 3, v >> 8 & 255); b.setUint8(46 + i * 3, v >> 16 & 255); }
  return new Blob([b.buffer], { type: 'audio/wav' });
}
