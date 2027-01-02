// Harm Lab's page: the window, the load screen, the beat and the votes. The sound itself is made in engine.js.
{
const $ = (i) => document.getElementById(i), { SR, ENGINES, LIVE, TIMES, CHORDS } = PINCH, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), NN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const BPM = 130, HISTORY = 6, MAX_REL = 2000, MAX_ATT = 500, MIN_DB = -36, MAX_DB = 6, STEPS = [['Auto', -1], ['1/16', 0], ['1/8T', 1], ['1/8', 2], ['1/8D', 3], ['1/4', 4]];
const CRATE = { 'choir-vowel': 'Sung vowel', 'spoken-line': 'Spoken line', shout: 'Shout', 'synth-note': 'Synth note', 'synth-chord': 'Synth chord', 'night-bird': 'Night bird', 'metal-hit': 'Metal hit', snare: 'Snare', rain: 'Rain', 'worn-record': 'Worn record' };
const rnd = () => 1 + Math.floor(Math.random() * 9999), text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const PAT = { 0: 'x..x......x.....', 2: '..............x.', 3: '....x...........' }, bits = (r) => [...r].map((c) => c === 'x');
const mk = (e, t, s) => ({ v: 1, e, t, s, m: [], k: null });
const batch = [...BATCH1.filter(([e]) => e !== 2).map(([e, t, s]) => mk(e, t, s)), ...BATCH3, ...BATCH2];   // batch 3 took over from batch 1's Bends
// Attack belongs to the engine. Gate, Decay, Sustain and Release belong to the Type, because a Reese wants to be held and a Rave chord doesn't.
// So does the octave: it is where the keyboard sits, and the button, the beat and Play Through all play its lowest C.
const startShape = (e, t) => ({ gate: e === 2 || (e === 0 && t > 0 && t < 4), d: 1, s: e === 0 ? [0, 1, .35, .6, 0][t] : 0, oct: e === 0 ? [0, -2, -1, 0, 0][t] : 0, tails: [0, e === 2 ? t === 2 ? 250 : 1000 : 120] });
const slot = (e, h, gate, echo) => ({ want: -1, at: 0, hist: [h], lock: [1, 0, 0, 0, 0, 0, 0, 0], shape: [0, 1, 2, 3, 4].map((t) => startShape(e, t)), env: { a: 20 }, level: 0, echo: { amt: echo, step: -1 } });
const home = () => ({ v: 1, e: 3, smp: 'spoken-line', start: 0, open: false, amt: .5, eng: { 0: slot(0, mk(0, 0, 3324), 0, .18), 2: slot(2, mk(2, 0, 1771), 0, .25), 3: slot(3, mk(3, 0, 902), 0, 0) }, g: Object.fromEntries(LIVE.map((e) => [e, bits(PAT[e])])), back: true, len: 4, synth: 1, slow: 1, brake: 1, snap: true, raw: false, harm: 1, voteOn: 0, seen: false, att20: 1, len9: 1, starts: { shout: .556 } });
let st = home(), votes = {}, db = null, saver = null, before = null;
try { const s = JSON.parse(localStorage.getItem('pinch1')); if (s && s.v === 1) { st = { ...home(), ...s }; for (const e of LIVE) { const x = st.eng[e]; if (!x.env) x.env = { a: 20, d: 1, s: 0 }; else if (x.env.a === 30 && !s.att20) x.env.a = 20; } st.att20 = 1; if (!s.harm) { st.harm = 1; st.raw = false; st.amt = .5; } if (!s.len9) { for (const h of st.eng[0].hist) if (h.k && h.k.length === 8) { const D = PINCH.knobs(h), ms = 70 * Math.pow(1600 / 70, h.k[3]); h.k = [...h.k, PINCH.place(D[8], ms)]; h.k[3] = PINCH.natural({ ...h, k: null }).k[3]; } st.len9 = 1; } for (const e of LIVE) { const x = st.eng[e]; if (!x.shape) { x.shape = [0, 1, 2, 3, 4].map((t) => e === 0 ? startShape(0, t) : { gate: !!x.gate, d: x.env.d === undefined ? 1 : x.env.d, s: x.env.s || 0, tails: [...(x.tails || [0, 120])] }); x.env = { a: x.env.a }; delete x.gate; delete x.tails; if (e === 0) st.len = 4; } } if (!s.slow) { if (st.eng[2].shape) st.eng[2].shape.forEach((q, t) => { if (!q.gate && q.tails[0] === 0 && q.tails[1] === 120 && q.d === 1 && !q.s) st.eng[2].shape[t] = { ...startShape(2, t), oct: q.oct || 0, away: q.away }; }); st.slow = 1; } if (!s.brake) { const q = st.eng[2].shape[2]; if (q.gate && q.tails[1] === 1000 && !q.tails[0]) q.tails = [0, 250]; st.brake = 1; } if (!s.synth) { for (const e of LIVE) st.eng[e].shape.forEach((q, t) => { q.oct = startShape(e, t).oct; }); const [, re, , or] = st.eng[0].shape; re.gate = or.gate = true; re.s = 1; or.s = or.s || .6; st.synth = 1; delete st.oct; } } votes = JSON.parse(localStorage.getItem('pinch1v')) || {}; } catch { /* private window */ }
let storing; const store = () => { clearTimeout(storing); storing = setTimeout(() => { try { localStorage.setItem('pinch1', JSON.stringify(st)); localStorage.setItem('pinch1v', JSON.stringify(votes)); } catch { /* private window */ } }, 150); };

//== Samples ==================================================================
// Built-in ones are files beside the page. Your own stay in this browser, unless you make a preset on one: then a copy is saved with the preset.
const samples = {};   // id: { id, name, data }
const box = new Promise((ok) => { try { const r = indexedDB.open('pinchlab', 1); r.onupgradeneeded = () => r.result.createObjectStore('samples', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const keepSample = async (s) => { const b = await box; if (b) try { b.transaction('samples', 'readwrite').objectStore('samples').put(s); } catch { /* full or blocked */ } };
const mine = async () => { const b = await box; return b ? new Promise((ok) => { const r = b.transaction('samples').objectStore('samples').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); }) : []; };
async function decode(buf) { const c = new OfflineAudioContext(1, 1, SR), a = await c.decodeAudioData(buf), d = new Float32Array(Math.min(a.length, SR * 60)); for (let j = 0; j < a.numberOfChannels; j++) { const x = a.getChannelData(j); for (let i = 0; i < d.length; i++) d[i] += x[i] / a.numberOfChannels; } return { d, cut: a.length > SR * 60 }; }
const loading = {}; async function need(id) { if (samples[id]) return samples[id]; if (!CRATE[id]) return loading[id] = loading[id] || fetchOwn(id).catch(() => null).then((s) => { delete loading[id]; return s; }); return loading[id] = loading[id] || (async () => { const r = await fetch('samples/' + id + '.wav'); if (!r.ok) throw Error(id); return samples[id] = { id, name: CRATE[id], data: (await decode(await r.arrayBuffer())).d }; })().catch(() => { delete loading[id]; return null; }); }
const S = () => samples[st.smp];
const shape = PINCH.shape;
const svgPath = (pts, w, x0 = 0) => 'M' + pts.map((p) => (x0 + p[0] * w).toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';

//== Sounds ===================================================================
const X = (e = st.e) => st.eng[e], cur = (e = st.e) => X(e).hist[X(e).at], pos = PINCH.pos, same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 6e-4);
// Land or Leave, on Bend. It belongs to the sound, and each Type remembers the last one used for its next roll. Only written down when it isn't the Type's usual way, so older sounds and votes keep their names.
const scale = (h) => h.k && h.g ? h.g > 2 ? 'g' + h.g : 'g' : '', leaves = PINCH.leaves, turned = (h) => h.e === 2 && leaves(h) !== leaves({ t: h.t }) ? 'w' + scale(h) : scale(h);
const id = (h, smp = st.smp, start = st.start) => [h.e, h.t, h.s, h.m.map((m) => m[0] + '.' + Math.round(m[1] * 100)).join('_') || '0', h.k ? h.k.map((v) => Math.round(v * 1000)).join('_') : '0', smp, Math.round(start * 1000), 'v' + h.v + turned(h)].join('-').replace(/[^\w.-]/g, '_').slice(0, 400);
const letter = (i) => { let s = ''; for (; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(97 + (i - 1) % 26) + s; return s; };
const withWay = (h) => { const w = h.e === 2 ? shapeOf(h).away : undefined; return w === undefined ? h : { ...h, away: w }; };
const kind = (h) => ENGINES[h.e].types[h.t], number = (h) => h.s + (h.m.length ? letter(h.m.length + 1) : ''), title = (h) => kind(h) + ' ' + number(h);
// The envelope. Attack and Release are kept in ms, Decay as a knob position. Decay at the top is Full, which never falls, so Sustain only matters once Decay is brought down.
const decayMs = (p) => p >= .985 ? null : 10 * Math.pow(400, p / .985), shapeOf = (h) => X(h.e).shape[h.t], envOf = (h) => { const x = shapeOf(h); return { a: X(h.e).env.a, d: h.e === 0 ? null : decayMs(x.d), s: x.s, r: x.gate ? 0 : x.tails[0], gate: !!x.gate }; };
// Sounds are made by workers (worker.js), so the page never waits. Finished ones are kept, up to about 90 MB, oldest out first.
const cache = new Map(), ROOM = 90e6; let used = 0;
const homeKey = (h) => 12 * shapeOf(h).oct, idOf = (h, key = homeKey(h), smp = st.smp, start = st.start) => id(h, smp, start) + '|' + key + '|' + Object.values(envOf(h)).join();
/** A sound if it is already made, or nothing. Never waits. */
function peek(h, key, smp, start) { const i = idOf(h, key, smp, start), r = cache.get(i); if (r) { cache.delete(i); cache.set(i, r); } return r; }
function pack(i, o) {
  const buf = (L, R) => { const b = new AudioBuffer({ length: L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(L, 0); b.copyToChannel(R, 1); return b; }, r = { ...o, L: null, R: null, dry: buf(o.L, o.R), wet: o.wet && buf(...o.wet), size: 8 * (o.L.length + (o.wet ? o.wet[0].length : 0)) };
  used += r.size; cache.set(i, r); for (const [k, v] of cache) { if (used < ROOM || k === i) break; cache.delete(k); used -= v.size; } return r;
}
// What comes first when several are wanted. A new 'play' or 'show' replaces one still waiting, because only the latest matters. 'warm' is guesswork, and always leaves one worker free.
const RANK = { play: 0, need: 0, show: 1, beat: 1, tour: 2, warm: 3 }, jobs = new Map(), crew = []; let serial = 0, alone = false;
function make(h, tag, key = homeKey(h), smp = S(), start = st.start) {
  const i = idOf(h, key, smp.id, start), r = peek(h, key, smp.id, start); if (r) return Promise.resolve(r);
  if (tag === 'play' || tag === 'show') for (const q of jobs.values()) if (q.tag === tag && !q.on && q.i !== i && q.i !== shown) { jobs.delete(q.i); q.ok(null); }
  let q = jobs.get(i); if (q) { if (RANK[tag] < RANK[q.tag] || tag === 'need') q.tag = tag; } else { q = { i, tag, n: ++serial, smp, msg: { h: { ...h, b: undefined }, start, opt: { key, bpm: BPM, env: envOf(h) } } }; q.done = new Promise((ok) => { q.ok = ok; }); jobs.set(i, q); }
  hand(); return q.done;
}
const finish = (q, o) => { jobs.delete(q.i); q.ok(pack(q.i, o)); };
function hand() {
  const next = (ok) => { let b = null; for (const q of jobs.values()) if (!q.on && ok(q) && (!b || RANK[q.tag] < RANK[b.tag])) b = q; return b; };
  if (alone) { if (hand.t) return; const q = next((x) => x.tag !== 'warm'); if (q) hand.t = setTimeout(() => { hand.t = 0; if (jobs.get(q.i) === q) finish(q, PINCH.make(q.msg.h, q.smp.data, q.msg.start, q.msg.opt)); hand(); }, 0); return; }
  for (const w of crew) { if (!w.up || w.job) continue; const spare = crew.filter((x) => x.up && !x.job).length > 1, q = next((x) => spare || x.tag !== 'warm'); if (!q) return; if (!w.has.has(q.smp.id)) { w.has.add(q.smp.id); w.postMessage({ sample: q.smp.id, data: q.smp.data }); } q.on = true; w.job = q; w.postMessage({ n: q.n, smp: q.smp.id, ...q.msg }); }
}
const cool = () => { for (const q of jobs.values()) if (q.tag === 'warm' && !q.on) { jobs.delete(q.i); q.ok(null); } };
{ const lose = (w) => { const i = crew.indexOf(w); if (i < 0) return; crew.splice(i, 1); if (w.job) w.job.on = false; w.terminate(); if (!crew.length) alone = true; hand(); };
  try { for (let i = 0; i < clamp((navigator.hardwareConcurrency || 4) - 1, 2, 3); i++) { const w = new Worker('worker.js'); w.has = new Set(); crew.push(w); w.onerror = () => lose(w); w.onmessage = ({ data: m }) => { if (m.ready) { w.up = true; hand(); return; } const q = w.job; w.job = null; if (m.fail) { q.on = false; lose(w); return; } finish(q, m.o); hand(); }; } } catch { crew.length = 0; alone = true; }
  // If workers are not allowed here, make the sounds on the page, as before.
  setTimeout(() => { for (const w of [...crew]) if (!w.up) lose(w); }, 4000); }
// Once things settle, get the rest of the keyboard ready, then this sound on the other samples.
let warmT; function warm() { clearTimeout(warmT); warmT = setTimeout(() => { const h = cur(), k = homeKey(h); if (!S() || alone) return; for (const n of [0, 12, 7, 3, 5, 10, 2, 8, 1, 4, 6, 9, 11]) make(h, 'warm', k + n); for (const i of Object.keys(CRATE)) if (samples[i] && i !== st.smp) make(h, 'warm', k, samples[i], st.starts[i] || 0); }, 300); }
const noteOf = (r) => r.note === null ? (r.st ? (r.st > 0 ? '+' : '\u2212') + Math.abs(r.st).toFixed(0) + ' st' : 'No note') : PINCH.noteName(r.note);

//== Playing ==================================================================
// Echo picks its own rhythm on Auto, and stays out of the way of Dub's.
const stepFor = (e) => { const s = X(e).echo.step; if (s >= 0) return s; if (e !== 3) return 3; const D = PINCH.knobs(cur(3)), t = PINCH.real(D[1], pos(cur(3))[1]); return t === 3 ? 4 : t === 4 || t === 5 ? 3 : t === 1 ? 2 : 4; };
let IR; const ir = (c) => { if (IR) return IR; const n = Math.floor(SR * 3.2), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }), q = PINCH.rng(77); for (let j = 0; j < 2; j++) { const d = b.getChannelData(j); let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR; lp += ((q() * 2 - 1) - lp) * (.5 * Math.exp(-t * 1.1) + .06); d[i] = lp * Math.exp(-t * 2) * Math.min(1, t / .012); } } return IR = b; };
/** One engine's echo: the first third gets louder, the middle adds repeats, the last third blurs them into reverb. */
function echoUnit(c, out) {
  const g = (v = 0) => { const n = c.createGain(); n.gain.value = v; return n; }, send = g(1), d = c.createDelay(1), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), fb = g(), wet = g(), con = c.createConvolver(), verb = g(); hp.type = 'highpass'; hp.frequency.value = 220; lp.type = 'lowpass'; lp.frequency.value = 2900; let wired = false;
  send.connect(d); d.connect(hp); hp.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(out); con.connect(verb); verb.connect(out);
  return { send, set(e) { const a = X(e).echo.amt, blur = a > .5;
    // The reverb is heavy, so it only runs while it can be heard.
    if (blur && !wired) { if (!con.buffer) con.buffer = ir(c); lp.connect(con); wired = true; } else if (!blur && wired) setTimeout(() => { if (wired && X(e).echo.amt <= .5) { wired = false; lp.disconnect(con); } }, 400);
    const s = TIMES[stepFor(e)][1] * 60 / BPM, put = (p, v) => c.currentTime ? p.setTargetAtTime(v, c.currentTime, .02) : (p.value = v); d.delayTime.value = Math.abs(d.delayTime.value - s) > 1e-4 ? s : d.delayTime.value; put(send.gain, a > .005 ? 1 : 0); put(wet.gain, .62 * Math.min(1, a * 3) * (1 - .45 * clamp((a - .66) * 3))); put(fb.gain, a < .33 ? .12 + a * .5 : .285 + (a - .33) * .66); put(verb.gain, Math.pow(clamp((a - .5) * 2), 1.3) * .85); } };
}
let ac, bus, units, lanes = {};
function audio() {
  if (!ac) { ac = new (window.AudioContext || webkitAudioContext)({ sampleRate: SR }); bus = ac.createDynamicsCompressor(); bus.threshold.value = -7; bus.ratio.value = 4; bus.attack.value = .003; bus.release.value = .12; bus.connect(ac.destination); units = Object.fromEntries(LIVE.map((e) => [e, echoUnit(ac, bus)])); }
  if (ac.state !== 'running') ac.resume(); for (const e of LIVE) units[e].set(e); return ac;
}
const SHUT = Float32Array.from({ length: 65 }, (_, i) => .5 + .5 * Math.cos(Math.PI * i / 64)), tailOf = () => { const x = shapeOf(cur()); return x.tails[x.gate ? 1 : 0]; };
/** Plays a sound into any context, so that saving a file uses exactly what you hear. */
function voice(c, out, unit, r, e, t, vel) {
  const g = c.createGain(), lp = c.createBiquadFilter(), dry = c.createGain(), a = c.createBufferSource(), x = X(e), v = { dry, src: a, t, e }; g.gain.value = r.gain * Math.pow(vel, 1.3) * Math.pow(10, x.level / 20); lp.type = 'lowpass'; lp.frequency.value = vel > .97 ? 20000 : 3000 + 14000 * vel * vel;
  a.buffer = r.dry; a.connect(dry); dry.connect(lp); lp.connect(g); g.connect(out); if (unit) g.connect(unit.send); a.start(t);
  if (r.wet) { const w = c.createBufferSource(), wg = c.createGain(); w.buffer = r.wet; w.connect(wg); wg.connect(lp); w.start(t); v.wet = w; v.wg = wg; } return v;
}
function fire(r, e, t, vel = 1, lane = e) {
  const v = voice(ac, bus, units[e], r, e, t, vel); v.shape = { ...shapeOf(cur(e)), tails: [...shapeOf(cur(e)).tails] }; const L = lanes[lane] = lanes[lane] || []; const was = L[L.length - 1];
  // A new hit cuts the last one, but its echoes ring on. Only the last two sets of echoes are kept.
  if (was) { try { was.dry.gain.cancelScheduledValues(t); was.dry.gain.setTargetAtTime(0, t, .002); was.src.stop(t + .03); } catch { /* over */ } } L.push(v); while (L.length > 2) { const o = L.shift(); if (o.wg) { o.wg.gain.setTargetAtTime(0, t, .12); try { o.wet.stop(t + 1); } catch { /* over */ } } } return v;
}
function release(v, t, e) { if (!v || v.off || !v.shape.gate) return; v.off = 1; const d = Math.max(.003, v.shape.tails[1] / 1000); t = Math.max(t, ac.currentTime + .015); try { v.dry.gain.setValueCurveAtTime(SHUT, t, d); v.src.stop(t + d + .01); } catch { /* over */ } }
function silence(lane) { if (lane === st.e) { want++; waiting = null; } for (const v of lanes[lane] || []) { try { v.dry.gain.setTargetAtTime(0, ac.currentTime, .01); v.wg && v.wg.gain.setTargetAtTime(0, ac.currentTime, .02); } catch { /* over */ } } lanes[lane] = []; }

let held = null, pressed = false, playing = false, want = 0, waiting = null;
/** Plays the sound on screen. If it isn't made yet it starts the moment it is, unless something newer was asked for meanwhile. */
function hear(vel = 1, key) {
  if (!S()) return; audio(); if (held) release(held, 0, st.e); held = null; const h = cur(), e = st.e, me = ++want, w = waiting = { hand: pressed, t: performance.now(), up: 0 };
  const ring = (r) => {
    waiting = null; const v = fire(r, e, ac.currentTime + .005, vel), q = shapeOf(h);
    // Played by a button rather than held: give it a note's length, so that a gated sound shows its character without droning on. Let go before it was ready: as long as it was held.
    if (q.gate && !w.hand) { const d = e === 0 ? PINCH.real(PINCH.knobs(h)[8], pos(h)[8]) * 1.7 : e === 2 ? PINCH.real(PINCH.knobs(h)[3], pos(h)[3]) * 1.35 : 1000; release(v, ac.currentTime + clamp(d / 1000, .6, e === 2 ? 5 : 1.5), e); } else if (w.up) release(v, ac.currentTime + clamp((w.up - w.t) / 1000, .12, 1), e); else held = v;
    strike(vel, r.seconds); };
  const r = peek(h, key); if (r) ring(r); else make(h, 'play', key).then((x) => { if (x && me === want && e === st.e) ring(x); });
}
const letGo = () => { const v = held; held = null; pressed = false; if (waiting && waiting.hand) waiting.up = performance.now(); if (v) release(v, 0, st.e); setTimeout(() => { if (!pressed) $('hero').classList.remove('shocked'); }, 240); };

//== Drawing ==================================================================
$('engines').innerHTML = ENGINES.map((E, i) => '<button class="c' + 'ABCDEF'[i] + '" data-e="' + i + '"' + (E.soon ? ' disabled title="Comes after this round"' : '') + '>' + E.name + '</button>').join('');
const angle = (v) => (v * 270 - 225) * Math.PI / 180, spot = (r, v) => (33 + Math.cos(angle(v)) * r).toFixed(2) + ' ' + (33 + Math.sin(angle(v)) * r).toFixed(2), arc = (a, b) => 'M' + spot(27, a) + 'A27 27 0 ' + ((b - a) * 270 > 180 ? 1 : 0) + ' 1 ' + spot(27, Math.max(b, a + .001));
$('knobs').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<div class="kn" data-k="' + i + '"><button class="turn" title="Drag. Double-click to go back to the roll"><svg width="34" height="34" viewBox="0 0 66 66" aria-hidden="true"><path d="' + arc(0, 1) + '" fill="none" stroke="#554e4b" stroke-width="5.5"/><path class="a" fill="none" stroke="#d81f17" stroke-width="5.5"/><circle cx="33" cy="33" r="19" fill="#f6efdc"/><path class="t" stroke="#f6efdc" stroke-width="3.5"/><path class="p" stroke="#262221" stroke-width="5" stroke-linecap="round"/></svg></button><span><b></b><output></output></span><button class="lock"><svg width="12" height="14" viewBox="0 0 20 24" aria-hidden="true"><rect x="2" y="11" width="16" height="11" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2.8"/></svg></button></div>').join('');
$('dots').innerHTML = Array.from({ length: HISTORY }, (_, i) => '<button data-h="' + i + '"><span></span></button>').join('');
const kn = [...$('knobs').children].map((el, i) => ({ i, turn: el.querySelector('.turn'), a: el.querySelector('.a'), t: el.querySelector('.t'), p: el.querySelector('.p'), name: el.querySelector('b'), out: el.querySelector('output'), lock: el.querySelector('.lock'), sh: el.querySelector('.lock path') }));
// The third row: the same four words as any sampler. Each engine keeps its own, and Roll and Mutate never touch them.
const ENV = [
  { name: 'Attack', get: (x) => Math.sqrt(x.env.a / MAX_ATT), set: (x, p) => { const v = p * p * MAX_ATT; x.env.a = v < 50 ? Math.round(v) : Math.round(v / 5) * 5; }, say: (x) => x.env.a ? ms(x.env.a) : 'Hard', home: () => Math.sqrt(20 / MAX_ATT) },
  // On Synth, Decay is how long the sound lasts. The roll sets it, so it belongs to the sound, and can be locked like the other rolled knobs.
  { name: 'Decay', get: (x) => st.e === 0 ? pos(cur())[8] : shapeOf(cur()).d, set: (x, p) => { if (st.e === 0) { const k = [...pos(cur())]; k[8] = p; swap({ ...cur(), k }); } else shapeOf(cur()).d = p >= .985 ? 1 : p; }, say: (x) => { const d = st.e === 0 ? PINCH.real(PINCH.knobs(cur())[8], pos(cur())[8]) : decayMs(shapeOf(cur()).d); return d === null ? 'Full' : ms(d); }, home: () => st.e === 0 ? PINCH.natural(cur()).k[8] : 1 },
  { name: 'Sustain', get: () => shapeOf(cur()).s, set: (x, p) => { shapeOf(cur()).s = Math.round(p * 100) / 100; }, say: () => Math.round(shapeOf(cur()).s * 100) + '%', home: () => startShape(st.e, cur().t).s },
  { name: 'Release', get: (x) => Math.sqrt(tailOf(x) / MAX_REL), set: (x, p) => { const v = p * p * MAX_REL; const q = shapeOf(cur()); q.tails[q.gate ? 1 : 0] = v < 50 ? Math.round(v) : Math.round(v / 5) * 5; }, say: (x) => tailOf(x) ? ms(tailOf(x)) : 'Hard', home: () => Math.sqrt(startShape(st.e, cur().t).tails[shapeOf(cur()).gate ? 1 : 0] / MAX_REL) }];
$('adsr').innerHTML = ENV.map((d, i) => '<div class="kn" data-v="' + i + '"><button class="turn" title="Drag. Double-click for the default"><svg width="34" height="34" viewBox="0 0 66 66" aria-hidden="true"><path d="' + arc(0, 1) + '" fill="none" stroke="#554e4b" stroke-width="5.5"/><path class="a" fill="none" stroke="#d81f17" stroke-width="5.5"/><circle cx="33" cy="33" r="19" fill="#ffd21f"/><path class="t" stroke="#f6efdc" stroke-width="3.5"/><path class="p" stroke="#262221" stroke-width="5" stroke-linecap="round"/></svg></button><span><b>' + d.name + '</b><output></output></span>' + (i === 1 ? '<button class="lock"><svg width="12" height="14" viewBox="0 0 20 24" aria-hidden="true"><rect x="2" y="11" width="16" height="11" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2.8"/></svg></button>' : '') + '</div>').join('');
const envEls = [...$('adsr').children];
function drawEnv() { const x = X(), lk = $('adsr').querySelector('.lock'), held = !!x.lock[8]; lk.hidden = st.e !== 0; lk.setAttribute('aria-pressed', held); lk.title = (held ? 'Unlock' : 'Lock') + ' Decay'; lk.setAttribute('aria-label', lk.title); lk.querySelector('path').setAttribute('d', held ? 'M5.5 11V7a4.5 4.5 0 0 1 9 0v4' : 'M5.5 11V6a4.5 4.5 0 0 1 8.7-1.6'); ENV.forEach((d, i) => { const el = envEls[i], v = d.get(x), n = d.home(x), q = d.say(x); el.querySelector('.a').setAttribute('d', arc(0, v)); el.querySelector('.p').setAttribute('d', 'M' + spot(6, v) + 'L' + spot(16, v)); el.querySelector('.t').setAttribute('d', 'M' + spot(26, n) + 'L' + spot(33, n)); text(el.querySelector('output'), q); el.querySelector('.turn').setAttribute('aria-label', d.name + ', ' + q); const idle = i === 2 && st.e !== 0 && shapeOf(cur()).d === 1; el.classList.toggle('idle', idle); el.title = idle ? 'Turn Decay down first' : ''; }); }
const ms = (v) => v >= 1000 ? (v / 1000).toFixed(2) + ' s' : Math.round(v) + ' ms', sg = (v, u) => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v) + u;
const say = (d, v) => ({ note: () => { const r = last; return !r ? sg(v, ' st') : r.note === null ? sg(v, ' st') : noteOf(r); }, chord: () => CHORDS[v][0], ms: () => ms(v), st: () => Math.round(v) + ' st', time: () => TIMES[v][0], n: () => v + '', drift: () => v ? sg(v, ' st') : 'Steady', curve: () => Math.abs(v) < .06 ? 'Even' : (v > 0 ? 'Early ' : 'Late ') + Math.round(Math.abs(v) * 100) }[d.unit] || (() => Math.round(v) + ''))();
const db_ = (v) => (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1) + ' dB';
const fader = (el, p, label) => { el.querySelector('.fill').style.width = p * 100 + '%'; el.querySelector('.thumb').style.left = p * 100 + '%'; el.setAttribute('aria-label', label); };
// The lettering. Shared with the design in harm/design: the same name and number always make the same cuttings.
const dice = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const FACE = [["Anton, Impact, sans-serif", 400, 'normal', .84, 1.45], ["'Abril Fatface', Didot, serif", 400, 'normal', .84, 1.02], ["'Alfa Slab One', Rockwell, serif", 400, 'normal', .72, .92], ["'Playfair Display', Georgia, serif", 900, 'italic', .9, 1.02], ["'UnifrakturCook', 'Old English Text MT', serif", 700, 'normal', .9, 1.1], ["Lobster, 'Brush Script MT', cursive", 400, 'normal', .86, 1.1], ["'Bungee Inline', Impact, sans-serif", 400, 'normal', .74, .98], ["'Libre Franklin', Arial, sans-serif", 900, 'normal', .84, 1.02]];
const INK = [['#f6efdc', '#131213'], ['#d81f17', '#fffaf0'], ['#ffd21f', '#131213'], ['#131213', '#f6efdc'], ['#3aa6d0', '#131213'], ['#ff6aa4', '#131213'], ['#fffdf6', '#d81f17'], ['#1f5f3a', '#ffd21f']];
const mix = (a, r) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// Cuts a word out of eight newspapers. The same seed always makes the same cuttings.
const cut = (word, seed, W, rows, H, gap) => {
  const r = dice(seed * 131 + word.length), F = mix(FACE, r), I = mix(INK, r), n = word.length, per = rows === 1 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)], out = []; let k = 0;
  per.forEach((m, row) => {
    const u = Array.from({ length: m }, (_, i) => (/[wm]/i.test(word[k + i]) ? 1.3 : /[il]/i.test(word[k + i]) ? .68 : 1) * (.9 + r() * .2)), sum = u.reduce((a, b) => a + b, 0), full = Math.min(W - gap * (m - 1), H * .98 * sum); let x = (W - full - gap * (m - 1)) / 2;
    u.forEach((v, i) => {
      const f = F[k % 8][0][1] === 'U' && /[ilsj]/i.test(word[k]) ? FACE[0] : F[k % 8], c = I[k % 8], tw = full * v / sum, h = H * (.9 + r() * .16), ch = r() > .42 || /[il]/i.test(word[k]) ? word[k].toUpperCase() : word[k].toLowerCase(), q = () => (r() * 9).toFixed(1), z = () => (91 + r() * 9).toFixed(1), dir = k % 2 ? 1 : -1;
      const pat = r(), dark = c[1] === '#131213' ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.22)', bg = pat < .24 ? 'radial-gradient(' + dark + ' 1.500px, transparent 2px) 0 0 / 6px 6px, ' + c[0] : pat < .4 ? 'repeating-linear-gradient(45deg, ' + dark + ' 0 2px, transparent 2px 7px), ' + c[0] : c[0];
      out.push({ ch, left: x.toFixed(1) + 'px', top: (row * (H + gap) + (H - h) / 2 + (r() - .5) * 6).toFixed(1) + 'px', w: tw.toFixed(1) + 'px', h: h.toFixed(1) + 'px', clip: 'polygon(' + q() + '% ' + q() + '%, ' + z() + '% ' + q() + '%, ' + z() + '% ' + z() + '%, ' + q() + '% ' + z() + '%)', bg, fg: c[1], font: f[0], wt: f[1], st: f[2], fs: Math.min(h * f[3], tw * f[4]).toFixed(1) + 'px', turn: (r() - .5) * 11, dir, k });
      x += tw + gap; k++;
    });
  });
  return out;
};

/** Puts cuttings on the page once. After that only their transforms change, so a hit never redraws anything. */
const paste = (el, list) => { el.replaceChildren(...list.map((c) => { const d = document.createElement('span'), a = document.createElement('i'), b = document.createElement('b'); d.className = 'cutting'; Object.assign(d.style, { left: c.left, top: c.top, width: c.w, height: c.h, transform: 'rotate(' + c.turn.toFixed(1) + 'deg)' }); a.style.clipPath = b.style.clipPath = c.clip; Object.assign(b.style, { background: c.bg, color: c.fg, fontFamily: c.font, fontWeight: c.wt, fontStyle: c.st, fontSize: c.fs }); b.textContent = c.ch; d.append(a, b); c.el = d; return d; })); return list; };
paste($('logo'), cut('HARM', 5, 180, 1, 40, 3));
// The red pen is the sound's real outline, and the letters jump by how loud it is.
let note = { key: '', cuts: [], w: [0] }; const scrawl = (e) => $('wave').setAttribute('d', 'M2 31' + note.w.map((v, i) => 'L' + (4 + i * 5.4).toFixed(1) + ' ' + (31 + (i % 2 ? 1 : -1) * (3 + v * (13 + e * 16))).toFixed(1)).join(''));
let last = null, drawn = '', typed = '', shown = '';
function draw() {
  const h = cur(), E = ENGINES[st.e], x = X(), ui = $('ui'), s = S();
  ui.classList.toggle('open', st.open); ui.classList.toggle('two', st.e === 2); $('smp').title = (s ? s.name + '. ' : '') + 'Change the sample or its start point'; [...$('engines').children].forEach((b, i) => b.setAttribute('aria-pressed', i === st.e));
  if (typed !== st.e + '/' + x.want) { typed = st.e + '/' + x.want; $('types').innerHTML = [-1, 0, 1, 2, 3, 4].map((t) => '<button class="c' + 'ABCDEF'[t + 1] + '" data-t="' + t + '" aria-pressed="' + (x.want === t) + '">' + (t < 0 ? 'Any' : E.types[t]) + '</button>').join(''); }
  if (s && drawn !== s.id) { drawn = s.id; $('smpWave').setAttribute('d', svgPath(shape(s.data, 36, 24), 54)); } text($('smpName'), s ? s.name : 'Loading');
  // Until the new sound arrives, the old outline stays up. When it does, this runs again.
  const me = s ? idOf(h) : ''; if (me !== shown) { shown = me; cool(); } const r = s && peek(h); if (!s) last = null; else if (r) { if (last !== r) warm(); last = r; } else make(h, 'show').then((q) => { if (q && S() && idOf(cur()) === me) draw(); });
  const k = pos(h), n = PINCH.natural(h).k, D = PINCH.knobs(h), print = D.map((d, i) => say(d, PINCH.real(d, k[i])));
  text($('word'), kind(h).toUpperCase()); text($('about'), number(h) + (last ? ', ' + noteOf(last) : '')); $('hero').setAttribute('aria-label', 'Play ' + title(h));
  const nk = kind(h) + number(h); if (note.key !== nk) { note.key = nk; note.cuts = paste($('letters'), cut(kind(h), h.s + h.m.length * 1299, 288, 2, 102, 5)); }
  if (last && draw.pts !== last.pts) { draw.pts = last.pts; const p = last.pts.slice(0, last.pts.length / 2); note.w = Array.from({ length: 40 }, (_, i) => clamp((23 - p[Math.floor(i / 40 * p.length)][1]) / 21)); scrawl(0); }
  for (const q of kn) { const v = k[q.i], on = !!x.lock[q.i], name = D[q.i].name; q.a.setAttribute('d', arc(0, v)); q.p.setAttribute('d', 'M' + spot(6, v) + 'L' + spot(16, v)); q.t.setAttribute('d', 'M' + spot(26, n[q.i]) + 'L' + spot(33, n[q.i])); text(q.name, name); text(q.out, print[q.i]); q.turn.setAttribute('aria-label', name + ', ' + print[q.i]); q.lock.setAttribute('aria-pressed', on); q.lock.title = (on ? 'Unlock ' : 'Lock ') + name; q.lock.setAttribute('aria-label', q.lock.title); q.sh.setAttribute('d', on ? 'M5.5 11V7a4.5 4.5 0 0 1 9 0v4' : 'M5.5 11V6a4.5 4.5 0 0 1 8.7-1.6'); }
  $('inside').hidden = !st.open; $('tweak').setAttribute('aria-expanded', st.open); $('chevron').setAttribute('d', st.open ? 'M1.5 1.5L6 6l4.5-4.5' : 'M1.5 6L6 1.5L10.5 6');
  for (const b of $('ends').children) b.setAttribute('aria-pressed', (b.dataset.gate === '1') === shapeOf(h).gate);
  $('ways').hidden = st.e !== 2; if (st.e === 2) for (const b of $('ways').children) b.setAttribute('aria-pressed', (b.dataset.away === '1') === leaves(h));
  const ea = Math.round(x.echo.amt * 100), auto = TIMES[stepFor(st.e)][0]; fader($('echo'), x.echo.amt, 'Echo, ' + (ea || 'off')); text($('echoText'), ea ? ea + '' : 'Off'); const at = STEPS.findIndex((q) => q[1] === x.echo.step), ts = at ? STEPS[at][0] : 'Auto ' + auto; fader($('timing'), at / 5, 'Echo timing, ' + ts); text($('timingText'), ts); $('timingLine').classList.toggle('idle', !ea); $('timingLine').title = ea ? '' : 'Turn Echo up first';
  if (keys) keys(); drawEnv(); fader($('level'), (x.level - MIN_DB) / (MAX_DB - MIN_DB), 'Level, ' + db_(x.level)); text($('levelText'), db_(x.level));
  [...$('dots').children].forEach((b, i) => { const q = x.hist[i]; b.disabled = !q; b.className = (q ? 'full' : '') + (i === x.at ? ' now' : ''); b.setAttribute('aria-label', q ? title(q) : 'Empty'); b.title = q ? title(q) : ''; });

  paint();
}
// Every hit makes the letters jump and the pen scribble harder. Both settle as the hit dies away.
const calm = matchMedia('(prefers-reduced-motion: reduce)'); let run = 0;
const inks = (v, o) => { const e = calm.matches ? 0 : v; for (const c of note.cuts) { const j = e * (.35 + .65 * note.w[(c.k * 7) % note.w.length]); c.el.style.transform = 'translate(' + (c.dir * j * 9).toFixed(1) + 'px,' + (-j * 26).toFixed(1) + 'px) rotate(' + (c.turn + c.dir * j * 16).toFixed(1) + 'deg)'; } scrawl(e); $('hero').classList.toggle('shocked', !!o || pressed); };
const sweep = (u) => { if ($('load').hidden) return; const z = S(), a = z ? st.start / (z.data.length / SR) : 0; $('head').style.left = (a + (1 - a) * u) * 100 + '%'; $('head').style.opacity = u > 0 && u < 1 ? 1 : 0; };
inks(0, 0);
function strike(vel, secs) {
  const me = ++run, t0 = performance.now(), T = Math.max(160, secs * 1000); inks(vel, 1);
  const f = (now) => { if (me !== run) return; const t = now - t0; inks(vel * Math.exp(-t / 130), t < 340); sweep(Math.min(1, t / T)); if (t < T + 200) requestAnimationFrame(f); else { sweep(0); inks(0, 0); } }; requestAnimationFrame(f);
}

//== Roll, mutate, history ====================================================
function done(quiet) { msg(''); draw(); store(); if (!quiet && !playing) hear(); else if (!quiet && last) strike(1, last.seconds); }
function msg(s, label, act) { $('msg').textContent = s; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = act; $('msg').append(' ', b); } }
function push(h, e = st.e) { const x = X(e); if (h.b && x.hist[0].b) x.hist[0] = h; else x.hist = [h, ...x.hist].slice(0, HISTORY); x.at = 0; }
function hold(h, e, from, free) { const D = PINCH.knobs(h), n = PINCH.natural(h).k, k = n.map((v, i) => X(e).lock[i] ? from[i] : free ? PINCH.place(D[i], PINCH.real(D[i], clamp(free(v, i)))) : v); return PINCH.withK(h, same(k, n) ? null : k); }
const rolled = (e) => { const w = X(e).want, h = mk(e, w < 0 ? Math.floor(Math.random() * 5) : w, rnd());
  // Bend rolls slow burns most of the time when it leaves, and about a third of the time when it lands, where quick drops earn their keep.
  // Brake never does: it has to be quick.
  if (e === 2) h.v = h.t !== 2 && Math.random() < (leaves(withWay(h)) ? .75 : .35) ? 4 : 3;
  return hold(h, e, pos(cur(e))); };
const roll = () => { stopTour(); push(withWay(rolled(st.e))); done(); }, mutate = () => { stopTour(); const h = cur(), p = pos(h), was = PINCH.natural(h).k; push(hold({ v: h.v, e: h.e, t: h.t, s: h.s, m: [...h.m, [rnd(), st.amt]], k: null, ...(h.away === undefined ? {} : { away: h.away }) }, st.e, p, (v, i) => v + p[i] - was[i])); done(); };
const swap = (h) => { delete h.b; X().hist[X().at] = h; };
// Each sample remembers where you last put its start, so every test uses the bit you chose.
const startOf = (smp) => st.starts[smp] || 0;
async function use(smp, start = startOf(smp)) { const s = await need(smp); if (!s) { msg('That sample could not be loaded.'); return false; } st.smp = smp; st.start = start; return true; }

//== Hands ====================================================================
function follow(ev, move, up) { ev.preventDefault(); const el = ev.currentTarget, x0 = ev.clientX, y0 = ev.clientY; let far = false; try { el.setPointerCapture(ev.pointerId); } catch { /* gone */ } const mv = (e) => { if (!far && Math.hypot(e.clientX - x0, e.clientY - y0) > 2) far = true; if (far) move(e.clientX - x0, y0 - e.clientY, e); }, end = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); up && up(far); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
const on = (i, f) => { $(i).onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) f(b); }; };
const go = (e) => { if (ENGINES[e].soon) return; stopTour(); letGo(); st.e = e; done(); };
on('engines', (b) => go(+b.dataset.e)); on('types', (b) => { X().want = +b.dataset.t; roll(); }); $('roll').onclick = roll; $('mutate').onclick = mutate; on('dots', (b) => { stopTour(); X().at = +b.dataset.h; done(); });
$('hero').onpointerdown = (ev) => { if (ev.button) return; const b = $('hero').getBoundingClientRect(), d = Math.hypot((ev.clientX - b.left - b.width / 2) / b.width, (ev.clientY - b.top - b.height / 2) / b.height) * 2; pressed = true; hear(clamp(1.15 - d * .7, .35, 1)); follow(ev, () => {}, letGo); };
$('hero').onkeydown = (ev) => { if (ev.key === 'Enter' && !ev.repeat) { ev.preventDefault(); pressed = true; hear(); } }; $('hero').onkeyup = (ev) => { if (ev.key === 'Enter') letGo(); };
on('ways', (b) => { const h = cur(), away = b.dataset.away === '1'; if (leaves(h) === away) return; stopTour(); shapeOf(h).away = away; swap({ ...h, away }); done(); });
on('ends', (b) => { const q = shapeOf(cur()); q.gate = b.dataset.gate === '1'; if (q.gate) msg('Hold it down, then let go.'); draw(); store(); });
$('tweak').onclick = () => { st.open = !st.open; draw(); store(); };
const stepOf = (i) => { const d = PINCH.knobs(cur())[i]; return d.kind === 'int' ? 1 / (d.hi - d.lo) : .01; }; let raf;
function setKnob(i, v) { v = clamp(v); const d = PINCH.knobs(cur())[i]; if (d.kind === 'int') v = Math.round(v / stepOf(i)) * stepOf(i); const k = [...pos(cur())]; if (k[i] === v) return; k[i] = v; swap(PINCH.withK(cur(), k)); const q = kn[i]; q.a.setAttribute('d', arc(0, v)); q.p.setAttribute('d', 'M' + spot(6, v) + 'L' + spot(16, v)); text(q.out, d.unit === 'note' ? sg(PINCH.real(d, v), ' st') : say(d, PINCH.real(d, v))); }
for (const q of kn) {
  q.turn.onpointerdown = (ev) => { if (ev.button) return; let base = pos(cur())[q.i], from = 0, fine = false; follow(ev, (dx, dy, e) => { const d = dy + dx * .35; if (e.shiftKey !== fine) { fine = e.shiftKey; base = pos(cur())[q.i]; from = d; } setKnob(q.i, base + (d - from) / (fine ? 1200 : 190)); }, (moved) => { if (moved) done(); }); };
  q.turn.ondblclick = () => { const n = PINCH.natural(cur()).k; setKnob(q.i, n[q.i]); if (same(pos(cur()), n)) swap({ ...cur(), k: null }); done(); };
  q.turn.onkeydown = (ev) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); setKnob(q.i, pos(cur())[q.i] + d * stepOf(q.i)); done(); } };
  let idle; q.turn.addEventListener('wheel', (ev) => { ev.preventDefault(); setKnob(q.i, pos(cur())[q.i] - Math.sign(ev.deltaY) * stepOf(q.i)); clearTimeout(idle); idle = setTimeout(done, 180); }, { passive: false });
  q.lock.onclick = () => { X().lock[q.i] = X().lock[q.i] ? 0 : 1; draw(); store(); };
}
/** A full-width slider: press the track to jump, drag the thumb without moving it first. */
function slide(el, set, up, zero, nudge) {
  el.onpointerdown = (ev) => { if (ev.button) return; const at = (x, e) => { const b = el.getBoundingClientRect(); set(clamp((x - b.left) / b.width), e && e.shiftKey); draw(); }, t = el.querySelector('.thumb').getBoundingClientRect(), hit = ev.clientX >= t.left - 6 && ev.clientX <= t.right + 6, off = hit ? ev.clientX - t.left - t.width / 2 : 0; if (!hit) at(ev.clientX, ev); let fx = 0, px = 0; follow(ev, (a, b, e) => { if (e.shiftKey) { if (!fx) { const q = el.querySelector('.thumb').getBoundingClientRect(); fx = q.left + q.width / 2; px = e.clientX; } at(fx + (e.clientX - px) / 6, e); } else { fx = 0; at(e.clientX - off, e); } }, () => { store(); up && up(); }); };
  el.ondblclick = () => { zero(); draw(); store(); up && up(); }; el.onkeydown = (ev) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); nudge(d); draw(); store(); up && up(); } }; el.addEventListener('wheel', (ev) => { ev.preventDefault(); nudge(-Math.sign(ev.deltaY)); draw(); store(); }, { passive: false });
}
const tuneEcho = () => { if (ac) units[st.e].set(st.e); }, setLevel = (v) => { X().level = clamp(Math.round(v * 10) / 10, MIN_DB, MAX_DB); };
const again = () => { tuneEcho(); if (!playing) hear(); };
slide($('echo'), (p) => { X().echo.amt = p < .015 ? 0 : Math.round(p * 100) / 100; tuneEcho(); }, again, () => { X().echo.amt = 0; }, (d) => { X().echo.amt = clamp(Math.round((X().echo.amt + d * .02) * 100) / 100); tuneEcho(); });
$('adsr').querySelector('.lock').onclick = () => { X().lock[8] = X().lock[8] ? 0 : 1; draw(); store(); };
envEls.forEach((el, i) => { const d = ENV[i], turn = el.querySelector('.turn'), put = (p) => { d.set(X(), clamp(p)); drawEnv(); }, over = () => { draw(); store(); if (!playing) hear(); }; let idle;
  turn.onpointerdown = (ev) => { if (ev.button) return; let base = d.get(X()), from = 0, fine = false, at = base; follow(ev, (dx, dy, e) => { const q = dy + dx * .35; if (e.shiftKey !== fine) { fine = e.shiftKey; base = at; from = q; } put(at = clamp(base + (q - from) / (fine ? 1200 : 190))); }, (moved) => { if (moved) over(); }); };
  turn.ondblclick = () => { put(d.home(X())); if (st.e === 0 && cur().k && same(pos(cur()), PINCH.natural(cur()).k)) swap({ ...cur(), k: null }); over(); };
  turn.onkeydown = (ev) => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (k) { ev.preventDefault(); put(d.get(X()) + k * .02); over(); } };
  turn.addEventListener('wheel', (ev) => { ev.preventDefault(); put(d.get(X()) - Math.sign(ev.deltaY) * .02); clearTimeout(idle); idle = setTimeout(over, 180); }, { passive: false }); });
slide($('level'), (p, fine) => setLevel(fine ? p * (MAX_DB - MIN_DB) + MIN_DB : Math.round((p * (MAX_DB - MIN_DB) + MIN_DB) * 2) / 2), null, () => setLevel(0), (d) => setLevel(X().level + d * .1));
slide($('timing'), (p) => { X().echo.step = STEPS[Math.round(p * 5)][1]; tuneEcho(); }, again, () => { X().echo.step = -1; }, (d) => { const i = STEPS.findIndex((q) => q[1] === X().echo.step); X().echo.step = STEPS[clamp(i + d, 0, 5)][1]; tuneEcho(); });
// A sound can be harmed again by dragging the blue button onto the sample's name, or by pressing it.
let carrying = false; $('again').ondragstart = (ev) => { carrying = true; ev.dataTransfer.setData('text/plain', title(cur())); ev.dataTransfer.effectAllowed = 'copy'; $('ui').classList.add('dragging'); text($('smpName'), 'Harm it again'); }; $('again').ondragend = () => { carrying = false; $('ui').classList.remove('dragging'); $('smp').classList.remove('ready'); draw(); };
$('smp').ondragover = (ev) => { if (carrying) { ev.preventDefault(); $('smp').classList.add('ready'); } }; $('smp').ondragleave = () => $('smp').classList.remove('ready'); $('smp').ondrop = (ev) => { if (carrying) { ev.preventDefault(); $('again').click(); } };
// Same recipe, different sample.
const another = async () => { const all = [...Object.keys(CRATE), ...Object.keys(samples).filter((i) => !CRATE[i])].filter((i) => i !== st.smp); stopTour(); return use(all[Math.floor(Math.random() * all.length)]); }; $('newOne').onclick = async () => { if (await another()) done(); };

//== Load screen ==============================================================
let hits = [];
/** Places where the sound starts again, for the handle to snap to. */
function findHits(d) { const B = 441, e = []; for (let i = 0; i < d.length; i += B) { let s = 0; for (let j = i; j < i + B && j < d.length; j++) s += d[j] * d[j]; e.push(Math.sqrt(s / B)); } const top = Math.max(...e), out = [0]; for (let i = 3; i < e.length; i++) { const was = (e[i - 1] + e[i - 2] + e[i - 3]) / 3; if (e[i] > top * .12 && e[i] > was * 1.9 && i * B / SR - out[out.length - 1] > .09) { let j = (i - 1) * B; const q = e[i] * .35; while (j < (i + 1) * B && Math.abs(d[j]) < q) j++; out.push(Math.max(0, j / SR - .002)); } } return out; }
function drawLoad() {
  const s = S(); if (!s) return; const len = s.data.length / SR; if (drawLoad.id !== s.id) { drawLoad.id = s.id; hits = findHits(s.data); $('big').setAttribute('d', svgPath(shape(s.data, 300, 170), 600)); }
  const p = st.start / len * 100; $('hand').style.left = p + '%'; $('snips').style.transform = 'rotate(' + (p < 7 ? 20 * (1 - p / 7) : p > 93 ? -20 * (p - 93) / 7 : 0).toFixed(1) + 'deg)'; text($('tag'), s.name); $('marks').hidden = !st.snap; if (drawLoad.marks !== s.id) { drawLoad.marks = s.id; $('marks').replaceChildren(...hits.slice(1).map((t) => { const m = document.createElement('span'); m.style.left = t / len * 100 + '%'; return m; })); } $('gone').style.width = p + '%'; text($('where'), 'Starts at ' + st.start.toFixed(2) + ' s of ' + len.toFixed(2) + ' s'); const z = $('strip'); z.setAttribute('aria-valuemax', len.toFixed(2)); z.setAttribute('aria-valuenow', st.start.toFixed(2)); z.setAttribute('aria-valuetext', st.start.toFixed(2) + ' seconds');
  const tab = drawLoad.tab ?? (CRATE[st.smp] ? 0 : 1), chip = ([i, n], q) => { const b = document.createElement('button'); b.dataset.i = i; b.textContent = b.title = n; b.className = 'c' + 'ABCDEF'[q % 6]; b.setAttribute('aria-pressed', i === st.smp); return b; };
  [...$('kinds').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tab)); $('crate').className = tab ? '' : 'ten';
  if (!tab) $('crate').replaceChildren(...Object.keys(CRATE).map((i, q) => chip([i, CRATE[i]], q)));
  else { const own = Object.values(samples).filter((q) => !CRATE[q.id]).reverse(); $('crate').replaceChildren(...[['Your files', (q) => !q.id.startsWith('again-'), 'None yet. Drop one anywhere.'], ['Made here', (q) => q.id.startsWith('again-'), 'None yet. Press the blue button on any sound.']].map(([n, ok, none]) => { const d = document.createElement('div'), a = document.createElement('span'), box = document.createElement('div'), l = own.filter(ok); d.className = 'mine'; a.textContent = n; if (l.length) box.append(...l.map((q, x) => chip([q.id, q.name], x))); else { const e = document.createElement('em'); e.textContent = none; box.append(e); } d.append(a, box); return d; })); }
  [...$('how').children].forEach((b) => b.setAttribute('aria-pressed', (b.dataset.raw === '1') === st.raw)); $('snap').setAttribute('aria-checked', st.snap);
}
let rawNode; function audition() { const s = S(); if (!s) return; audio(); try { rawNode && rawNode.stop(); } catch { /* over */ } if (!st.raw) { hear(); return; } const d = s.data.subarray(Math.floor(st.start * SR), Math.floor(st.start * SR) + SR * 1.2); if (!d.length) return; const b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(d, 0); rawNode = ac.createBufferSource(); rawNode.buffer = b; const g = ac.createGain(); g.gain.value = .6; g.gain.setTargetAtTime(0, ac.currentTime + .7, .12); rawNode.connect(g); g.connect(bus); rawNode.start(); }
let heardAt = 0; function setStart(x) { const len = S().data.length / SR; let v = clamp(x, 0, len - .03); if (st.snap) { const near = hits.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, 1e9); if (Math.abs(near - v) < len * .018) v = near; } v = Math.round(v * 1000) / 1000; if (v === st.start) return; st.start = v; st.starts[st.smp] = v; drawLoad(); if (st.raw && performance.now() - heardAt > 110) { heardAt = performance.now(); audition(); } }
$('strip').onpointerdown = (ev) => { if (ev.button || !S()) return; const at = (x) => { const b = $('strip').getBoundingClientRect(); setStart((x - b.left) / b.width * S().data.length / SR); }; at(ev.clientX); follow(ev, (a, b, e) => at(e.clientX), () => { audition(); store(); }); };
$('strip').onkeydown = (ev) => { const d = { ArrowRight: .01, ArrowUp: .01, ArrowLeft: -.01, ArrowDown: -.01 }[ev.key]; if (d && S()) { ev.preventDefault(); const was = st.snap; st.snap = false; setStart(st.start + d * (ev.shiftKey ? 10 : 1)); st.snap = was; store(); } };
on('how', (b) => { st.raw = b.dataset.raw === '1'; drawLoad(); audition(); store(); }); $('snap').onclick = () => { st.snap = !st.snap; drawLoad(); store(); };
on('crate', async (b) => { if (await use(b.dataset.i)) { drawLoad(); draw(); audition(); store(); } }); on('kinds', (b) => { drawLoad.tab = +b.dataset.c; drawLoad(); }); $('any').onclick = async () => { if (await another()) { drawLoad.tab = undefined; drawLoad(); draw(); audition(); store(); } };
let held0 = null; function openLoad(yes) { stopTour(); const was = $('load').hidden; $('load').hidden = !yes; if (yes) { if (was) held0 = { smp: st.smp, start: st.start }; drawLoad.tab = undefined; drawLoad(); } else { draw(); $('smp').focus({ preventScroll: true }); } store(); }
$('smp').onclick = () => openLoad(true); $('done').onclick = () => { openLoad(false); hear(); };
// Cancel puts back the sample and start you came in with. Anything you dropped in stays in Yours.
const cancel = async () => { const b = held0; silence(st.e); try { rawNode && rawNode.stop(); } catch { /* over */ } if (b) { st.starts[b.smp] = b.start; await use(b.smp, b.start); } openLoad(false); }; $('cancel').onclick = cancel;
async function loadFile(f) { if (!f) return; text($('where'), 'Reading ' + f.name); try { const { d, cut } = await decode(await f.arrayBuffer()); if (d.length < 400) throw 0; const s = { id: 'own-' + Date.now(), name: f.name.replace(/\.\w+$/, '').slice(0, 40), data: d }; samples[s.id] = s; keepSample(s); await use(s.id); openLoad(true); audition(); if (cut) text($('where'), 'Using the first minute'); } catch { text($('where'), 'That file could not be read. Try a WAV or MP3.'); } }
$('file').onchange = () => { loadFile($('file').files[0]); $('file').value = ''; };
addEventListener('dragleave', (ev) => { if (!ev.relatedTarget) $('ui').classList.remove('over'); });
for (const n of ['dragover', 'drop']) addEventListener(n, (ev) => { if (carrying) return; ev.preventDefault(); $('ui').classList.toggle('over', n === 'dragover'); if (n === 'drop' && ev.dataTransfer.files[0]) { openLoad(true); loadFile(ev.dataTransfer.files[0]); } });

//== Resample and save ========================================================
/** Renders the sound on screen exactly as you hear it, echo and envelope included. */
async function bounce() { const r = await make(cur(), 'need'), x = X(), extra = x.echo.amt > .005 ? 1 + x.echo.amt * 5 : .05, c = new OfflineAudioContext(2, Math.ceil((r.seconds + extra) * SR), SR), u = echoUnit(c, c.destination); u.set(st.e); voice(c, c.destination, u, r, st.e, 0, 1); const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1); let n = L.length - 1; while (n > 1000 && Math.abs(L[n]) + Math.abs(R[n]) < .0008) n--; const f = Math.min(n, 400), cut = [L.slice(0, n), R.slice(0, n)]; for (const d of cut) for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f; return cut; }
$('again').onclick = async () => { if (!S()) return; stopTour(); const was = { smp: st.smp, start: st.start }, name = title(cur()), [L, R] = await bounce(), d = L.map((v, i) => (v + R[i]) / 2), pk = d.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6), s = { id: 'again-' + Date.now(), name, data: d.map((v) => v / pk * .9) }; samples[s.id] = s; keepSample(s); await use(s.id); done(true); hear(); msg('Now sampling ' + name + '. Pick another engine.', 'Undo', async () => { await use(was.smp, was.start); done(); }); };
function wav([L, R]) { const n = L.length, b = new DataView(new ArrayBuffer(44 + n * 6)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n * 6, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, SR, true); b.setUint32(28, SR * 6, true); b.setUint16(32, 6, true); b.setUint16(34, 24, true); w(36, 'data'); b.setUint32(40, n * 6, true); let o = 44; for (let i = 0; i < n; i++) for (const d of [L, R]) { const v = Math.round(clamp(d[i], -1, 1) * 8388607); b.setUint8(o++, v & 255); b.setUint8(o++, v >> 8 & 255); b.setUint8(o++, v >> 16 & 255); } return new Blob([b.buffer], { type: 'audio/wav' }); }
$('save').onclick = async () => { if (!S()) return; const r = await make(cur(), 'need'), name = [ENGINES[st.e].name, title(cur()), S().name.replace(/[^\w -]/g, ''), r.note === null ? '' : noteOf(r).replace('#', 's')].filter(Boolean).join(' ') + '.wav'; if (!saver) { msg('Saving works in the published page only.'); return; } try { await saver.save({ filename: name, data: wav(await bounce()) }); } catch { msg('Not saved.'); } };

//== Keyboard =================================================================
let keys;
{ const whites = [0, 2, 4, 5, 7, 9, 11, 12], blacks = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }, w = 100 / whites.length, nm = (n) => NN[((n % 12) + 12) % 12] + (3 + Math.floor(n / 12)); keys = () => { const o = shapeOf(cur()).oct; if (keys.oct === o) return; keys.oct = o; $('keys').innerHTML = whites.map((n) => '<button data-n="' + n + '" aria-label="' + nm(n + 12 * shapeOf(cur()).oct) + '">' + (n % 12 ? '' : nm(n + 12 * shapeOf(cur()).oct)) + '</button>').join('') + Object.entries(blacks).map(([n, x]) => '<button class="black" data-n="' + n + '" aria-label="' + nm(n + 12 * shapeOf(cur()).oct) + '" style="left:' + (x * w - w * .3) + '%;width:' + w * .6 + '%"></button>').join(''); $('octText').textContent = nm(12 * o); $('octDown').disabled = o <= -3; $('octUp').disabled = o >= 3; }; keys();
  const shift = (d) => { letGo(); const q = shapeOf(cur()); q.oct = clamp(q.oct + d, -3, 3); draw(); store(); }; $('octDown').onclick = () => shift(-1); $('octUp').onclick = () => shift(1);
  // One note at a time, and the newest finger wins: lifting an older one leaves the note alone.
  // iPadOS starts a text selection or the magnifier on a long press unless the touch itself is refused.
  for (const i of ['keys', 'hero']) { $(i).addEventListener('touchstart', (ev) => { if (ev.cancelable) ev.preventDefault(); }, { passive: false }); $(i).addEventListener('contextmenu', (ev) => ev.preventDefault()); }
  let newest = null; $('keys').onpointerdown = (ev) => { const b = ev.target.closest('button'); if (!b || ev.button) return; ev.preventDefault(); const me = newest = ev.pointerId; b.classList.add('down'); pressed = true; hear(1, +b.dataset.n + 12 * shapeOf(cur()).oct); const end = (e) => { if (e.pointerId !== me) return; removeEventListener('pointerup', end); removeEventListener('pointercancel', end); b.classList.remove('down'); if (newest === me) { newest = null; letGo(); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end); };
  $('keys').onclick = (ev) => { if (!ev.detail && ev.target.dataset.n) { hear(1, +ev.target.dataset.n + 12 * shapeOf(cur()).oct); } }; }

//== Beat =====================================================================
let BK, nextT, step, timer; const beatOf = {};   // the last finished sound for each engine, so the beat keeps going while a new one is made
 function backing() { if (BK) return BK; const make = (T, f) => { const n = Math.floor(T * SR), b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR }), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / SR) * Math.min(1, (n - i) / 200); return b; }; let ph = 0, lp = 0, bp = 0; const r = PINCH.rng(3); return BK = { kick: make(.32, (t) => { ph += (46 + 190 * Math.exp(-t * 38)) / SR; return Math.tanh(1.7 * Math.sin(ph * 6.2832)) * Math.exp(-t * 9) * .8; }), hat: make(.05, (t) => { const v = r() * 2 - 1; lp += (v - lp) * .6; return (v - lp) * Math.exp(-t * 75) * .28; }), bass: make(.1, (t) => { bp += 65.41 / SR; return Math.tanh(1.5 * Math.sin(bp * 6.2832)) * Math.min(1, t * 200) * Math.exp(-t * 6) * .36; }) }; }
const plain = (b, t) => { const s = ac.createBufferSource(); s.buffer = b; s.connect(bus); s.start(t); };
function grid() { $('grid').innerHTML = LIVE.map((e) => '<div class="ln"><span>' + ENGINES[e].name + '</span>' + st.g[e].map((v, s) => '<button data-l="' + e + '" data-s="' + s + '" aria-pressed="' + v + '" aria-label="' + ENGINES[e].name + ' step ' + (s + 1) + '"></button>').join('') + '</div>').join(''); }
function tick() { const T = 60 / BPM / 4; while (nextT < ac.currentTime + .25) { const s = step, t = nextT; if (st.back) { const b = backing(); plain(s % 4 ? b.bass : b.kick, t); if (s % 4 === 2) plain(b.hat, t); }
  for (const e of LIVE) if (st.g[e][s] && S()) { const now = peek(cur(e)); if (now) beatOf[e] = now; else make(cur(e), 'beat'); if (!beatOf[e]) continue; const v = fire(beatOf[e], e, t, .8, 'beat' + e); release(v, t + T * st.len, e); if (e === st.e) setTimeout(() => { if (playing && last) strike(.8, last.seconds); }, Math.max(0, (t - ac.currentTime) * 1000)); }
  setTimeout(() => { if (!playing) return; document.querySelectorAll('.ln .now').forEach((b) => b.classList.remove('now')); document.querySelectorAll('.ln [data-s="' + s + '"]').forEach((b) => b.classList.add('now')); }, Math.max(0, (t - ac.currentTime) * 1000)); step = (step + 1) % 16; nextT += T; if (nextT < ac.currentTime) nextT = ac.currentTime + .05; } }
async function toggle() { if (!S()) return; audio(); playing = !playing; $('play').textContent = playing ? 'STOP' : 'PLAY'; $('play').setAttribute('aria-label', playing ? 'Stop the beat' : 'Play the beat'); clearInterval(timer); if (playing) { const me = toggle.n = {}; for (const e of LIVE) beatOf[e] = null; await Promise.all(LIVE.map((e) => make(cur(e), 'need').then((r) => { beatOf[e] = r; }))); if (!playing || toggle.n !== me) return; step = 0; nextT = ac.currentTime + .1; tick(); timer = setInterval(tick, 40); } else { document.querySelectorAll('.ln .now').forEach((b) => b.classList.remove('now')); for (const e of LIVE) silence('beat' + e); } }
$('play').onclick = toggle; on('grid', (b) => { const l = b.dataset.l, s = +b.dataset.s; st.g[l][s] = !st.g[l][s]; b.setAttribute('aria-pressed', st.g[l][s]); store(); });
const flags = () => { $('back').setAttribute('aria-pressed', st.back); [...$('lens').children].forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === st.len)); }; $('back').onclick = () => { st.back = !st.back; flags(); store(); }; on('lens', (b) => { st.len = +b.dataset.n; flags(); store(); }); $('all').onclick = () => { for (const e of LIVE) push(withWay(rolled(e)), e); done(); }; $('clr').onclick = () => { for (const e of LIVE) st.g[e] = bits(PAT[e]); grid(); store(); };

//== Votes ====================================================================
// One sound is judged at a time, in three steps: listen to it on all ten samples, cross out any it doesn't work on, then Keep or Bin the sound.
// Nothing counts until you press something: hearing a sample only says you have heard it. Every press can be undone by pressing it again.
const TEN = Object.keys(CRATE);
const rid = (h) => 'r-' + [h.e, h.t, h.s, h.m.map((m) => m[0] + '.' + Math.round(m[1] * 100)).join('_') || '0', h.k ? h.k.map((v) => Math.round(v * 1000)).join('_') : '0', 'v' + h.v + turned(h)].join('-');
const blank = (h) => ({ engine: ENGINES[h.e].name, type: kind(h), name: title(h), e: h.e, t: h.t, s: h.s, m: h.m.map((m) => ({ s: m[0], a: m[1] })), k: h.k, v: h.v, ...(h.g ? { g: h.g } : {}), ...(h.away === undefined ? {} : { away: h.away }), verdict: null, weak: {}, heard: [], at: 0 });
const batchIds = batch.map((h) => rid(h)), of = (h) => votes[rid(h)], edit = (h) => votes[rid(h)] = votes[rid(h)] || blank(h), said = (v) => !!v && (!!v.verdict || Object.keys(v.weak).length > 0);
const heardOn = (v) => v ? TEN.filter((i) => v.heard.includes(i)) : [], worksOn = (v) => heardOn(v).filter((i) => !v.weak[i]);
/** Votes from the first version, which were about one sample at a time: a keep stays a keep, and a bin crosses out that sample. */
function carryOver() { for (const i in votes) { const o = votes[i]; if (i.startsWith('r-') || !o.sample) continue; const h = { v: o.v, e: o.e, t: o.t, s: o.s, m: (o.m || []).map((m) => [m.s, m.a]), k: o.k || null }; if (votes[rid(h)] && !votes[rid(h)].carried) continue; const v = edit(h); v.carried = 1; v.at = Math.max(v.at, o.at); if (!v.heard.includes(o.sample)) v.heard.push(o.sample); if (o.verdict === 'keep') v.verdict = 'keep'; else v.weak[o.sample] = { name: o.sampleName, start: o.start }; } }
const sending = {}, sent = {}; function save(h) { const i = rid(h), v = votes[i]; delete v.carried; v.at = Date.now(); store(); paint(); if (!db || !(said(v) || sent[i])) return; clearTimeout(sending[i]); sending[i] = setTimeout(() => { sent[i] = 1; db.doc('votes/' + i).set(JSON.parse(JSON.stringify(v))).catch(() => msg('That vote is saved in this browser only.')); }, 500); }
const judge = (x) => { const v = edit(cur()); v.verdict = v.verdict === x ? null : x; v.env = { ...envOf(cur()), oct: shapeOf(cur()).oct }; save(cur()); };
const cross = (i) => { if (!CRATE[i]) return; const h = cur(), v = edit(h); if (v.weak[i]) delete v.weak[i]; else v.weak[i] = { name: samples[i] ? samples[i].name : CRATE[i], start: startOf(i) }; save(h); };
const markHeard = (h, i) => { if (!CRATE[i]) return; const v = edit(h); if (!v.heard.includes(i)) { v.heard.push(i); save(h); } };

// Play Through: all ten samples, starting from the chosen one and ending back on it. If you stop it, it stays where you stopped.
let tour = null; const touring = (h) => !!tour && rid(tour.h) === rid(h);
function stopTour() { if (!tour) return; tour.stop(); tour = null; paint(); }
async function playAll() {
  const h = cur(), home = st.smp, a = Math.max(0, TEN.indexOf(home)), run = [...TEN.slice(a), ...TEN.slice(0, a)]; stopTour(); let over = false, wake = () => {}; const me = tour = { h, i: 0, stop() { over = true; wake(); } }; audio();
  for (; me.i < run.length && !over; me.i++) { const i = run[me.i]; if (!await use(i) || over) break; if (!await make(h, 'need') || over) break; silence(st.e); msg(''); draw(); hear(); store(); const up = samples[run[me.i + 1]]; if (up) make(h, 'tour', undefined, up, startOf(up.id)); await new Promise((ok) => { wake = ok; setTimeout(ok, 500); }); if (over) break; markHeard(h, i); await new Promise((ok) => { wake = ok; setTimeout(ok, clamp(last.seconds * 1000 - 200, 500, 2400)); }); }
  if (tour === me) { tour = null; if (!over && await use(home) && !tour) { draw(); store(); } if (!over) setTimeout(() => { if (!tour) silence(st.e); }, 600); paint(); }
}
async function playOne(i) { stopTour(); if (!await use(i)) return; silence(st.e); done(); markHeard(cur(), i); }
/** Brings a sound from the list into the judging panel and plays it once, on the sample already chosen, so that sounds can be compared like for like. */
function open(h) { stopTour(); silence(st.e); st.e = h.e; if (rid(cur()) !== rid(h)) push({ ...h, b: 1 }); if (batch.some((q) => rid(q) === rid(h))) st.voteOn = h.e; list(); playOne(st.smp); }
/** The next one without a verdict, then any kept before hearing all ten. */
function nextUp() { const i = batch.findIndex((q) => rid(q) === rid(cur())), ring = [...batch.slice(i + 1), ...batch.slice(0, Math.max(0, i))]; return ring.find((q) => !(of(q) || {}).verdict) || ring.find((q) => { const v = of(q); return v.verdict === 'keep' && heardOn(v).length < 10; }); }

const MARK = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" stroke-width="3.4"/></svg>';
function result(v) { const n = heardOn(v).length, w = worksOn(v).length, x = v ? Object.keys(v.weak).length : 0; if (!v || !v.verdict) return x ? 'No verdict yet, ' + x + ' crossed out' : 'No verdict yet'; if (v.verdict === 'bin') return 'Binned'; return n < 10 ? 'Kept, heard on ' + n + ' of 10 so far' : 'Kept, works on ' + w + ' of 10'; }
function paint() {
  const h = cur(), rh = rid(h), v = votes[rh], going = touring(h), all = TEN, box = $('ten'), key = all.join(); if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...all.map((i) => { const d = document.createElement('div'); d.className = 'tile'; d.dataset.i = i; d.innerHTML = '<button class="go"><b></b><small></small></button><button class="x">' + MARK + '</button>'; return d; })); }
  for (const d of box.children) { const i = d.dataset.i, nm = CRATE[i] || (samples[i] || {}).name || 'Yours', x = !!(v && v.weak[i]), on = st.smp === i, hd = !!(v && v.heard.includes(i)), works = !!v && v.verdict === 'keep' && hd && !x; d.className = 'tile' + (on ? ' on' : '') + (x ? ' crossed' : '') + (works ? ' works' : ''); text(d.querySelector('b'), nm); text(d.querySelector('small'), on && going ? 'Playing' : x ? 'Crossed out' : works ? 'Works' : hd ? 'Heard' : 'Not heard yet'); const b = d.querySelector('.x'); b.setAttribute('aria-pressed', x); b.title = x ? 'Undo' : 'Cross out ' + nm; b.setAttribute('aria-label', (x ? 'Undo the cross on ' : 'Cross out ') + nm); }
  markPresets();
  text($('jName'), title(h)); text($('jState'), result(v)); text($('run'), going ? 'Stop' : 'Play Through'); for (const [a, k] of [['jKeep', 'keep'], ['jBin', 'bin']]) $(a).setAttribute('aria-pressed', !!v && v.verdict === k); $('next').classList.toggle('ready', !!v && !!v.verdict);
  $('judge').classList.toggle('binned', !!v && v.verdict === 'bin');
  for (const b of $('hits').querySelectorAll('[data-i]')) { const x = votes[batchIds[b.dataset.i]]; b.setAttribute('aria-current', batchIds[b.dataset.i] === rh); b.className = x && x.verdict ? x.verdict : ''; const n = heardOn(x).length; text(b.querySelector('small'), !x || !x.verdict ? 'To do' : x.verdict === 'bin' ? 'Binned' : n < 10 ? 'Kept, ' + n + ' heard' : 'Kept ' + worksOn(x).length + '/10'); }
  for (const el of $('hits').querySelectorAll('[data-type]')) { const c = {}; for (const x of Object.values(votes)) if (x.weak && x.e === st.voteOn && x.t === +el.dataset.type) for (const i in x.weak) if (CRATE[i]) c[i] = (c[i] || 0) + 1; const top = Object.entries(c).sort((a, z) => z[1] - a[1]).slice(0, 3); text(el, top.length ? 'Crossed out: ' + top.map(([i, m]) => CRATE[i] + (m > 1 ? ' x' + m : '')).join(', ') : ''); }
  const did = (l) => l.filter((i) => (votes[i] || {}).verdict).length; text($('tally'), did(batchIds) + ' of ' + batch.length + ' judged'); for (const q of $('prog').children) { const l = batchIds.filter((x, i) => batch[i].e === +q.dataset.e); q.setAttribute('aria-pressed', +q.dataset.e === st.voteOn); text(q.querySelector('small'), did(l) + ' of ' + l.length); }
}
$('prog').innerHTML = LIVE.map((e) => '<button data-e="' + e + '">' + ENGINES[e].name + '<small></small></button>').join('');
function list() { const E = ENGINES[st.voteOn]; $('hits').innerHTML = E.types.map((n, t) => '<div class="ty"><h3>' + n + '</h3><span data-type="' + t + '"></span>' + batch.map((h, i) => h.e === st.voteOn && h.t === t ? '<button data-i="' + i + '"><b>' + h.s + (BATCH2.includes(h) ? ' tweaked' : '') + '</b><small></small></button>' : '').join('') + '</div>').join(''); paint(); }
//== Presets ==================================================================
// A preset brings everything with it: sample, start, sound, envelope, Echo and Level. They are kept in this browser and in the page's database.
// A preset on one of your own samples takes a copy of it along, so that it can be opened anywhere and built into the plugin. The ten test samples never change.
let kept = {}, files = null; try { kept = JSON.parse(localStorage.getItem('pinch1p')) || {}; } catch { /* start with the built-in ones */ }
PRESETS.forEach((p, i) => { const id = 'built-' + (i + 1); if (!kept[id]) kept[id] = { ...JSON.parse(JSON.stringify(p)), id, smpName: CRATE[p.smp], at: 1, made: 1 }; });
const keepLocal = () => { try { localStorage.setItem('pinch1p', JSON.stringify(kept)); } catch { /* full or blocked */ } };
const shelf = () => Object.values(kept).filter((p) => !p.removed).sort((a, b) => b.made - a.made);
const plain2 = (x) => JSON.parse(JSON.stringify(x));
/** Everything you hear, as a preset. */
const snapshot = () => { const h = cur(), x = X(), q = shapeOf(h), { b, ...sound } = h; return plain2({ smp: st.smp, start: st.start, h: h.e === 2 ? { ...sound, away: leaves(h) } : sound, shape: { ...q, away: h.e === 2 ? leaves(h) : undefined }, attack: x.env.a, echo: x.echo, level: x.level }); };
const sig = (p) => [rid(p.h), p.smp, Math.round(p.start * 1000), p.shape.gate, p.shape.d, p.shape.s, p.shape.oct, ...p.shape.tails, p.attack, Math.round(p.echo.amt * 1000), p.echo.step, p.level].join('|');
// The database has no lists inside lists, so mutations travel as { s, a }.
const toDoc = (p) => { const d = plain2(p); d.h.m = d.h.m.map(([s, a]) => ({ s, a })); return d; }, fromDoc = (d) => { const p = plain2(d); p.h.m = (p.h.m || []).map((m) => [m.s, m.a]); return p; };
const packed = (d) => { let pk = 1; for (const v of d) pk = Math.max(pk, Math.abs(v)); const a = new Int16Array(d.length); for (let i = 0; i < d.length; i++) a[i] = Math.round(d[i] / pk * 32767); const b = new Uint8Array(a.buffer); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return { peak: pk, pcm16: btoa(t) }; };
const unpacked = (o) => { const t = atob(o.pcm16), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return Float32Array.from(new Int16Array(b.buffer), (v) => v / 32767 * o.peak); };
async function fetchOwn(id) { const p = Object.values(kept).find((q) => q.smp === id && q.asset); if (!p) return null; const r = await fetch('/_blob/' + p.asset); if (!r.ok) return null; const o = await r.json(), s = { id, name: o.name, data: unpacked(o) }; samples[id] = s; keepSample(s); return s; }
const sendingP = new Set();
/** Saves one preset to the database, sending its sample first if it's one of your own and hasn't been sent. Says whether all of it arrived. */
async function send(p) {
  if (!db || sendingP.has(p.id)) return false; sendingP.add(p.id);
  try {
    if (!CRATE[p.smp] && !p.asset) {
      const twin = Object.values(kept).find((q) => q.smp === p.smp && q.asset), s = samples[p.smp]; if (twin) p.asset = twin.asset;
      else if (files && s) p.asset = (await files.upload(new Blob([JSON.stringify({ name: s.name, rate: SR, ...packed(s.data) })], { type: 'application/json' }))).id;
    }
    await db.doc('presets/' + p.id).set(toDoc(p)); p.sent = p.at; keepLocal(); return !!(CRATE[p.smp] || p.asset);
  } catch { return false; } finally { sendingP.delete(p.id); }
}
function shelfSays(t, undo) { const el = $('pState'); el.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.className = 'act'; b.onclick = undo; el.append(' ', b); } }
function markPresets() { const now = S() ? sig(snapshot()) : ''; for (const d of $('presets').children) { const on = !!kept[d.dataset.p] && sig(kept[d.dataset.p]) === now; d.classList.toggle('on', on); d.firstChild.setAttribute('aria-current', on); } }
function drawPresets() {
  $('presets').replaceChildren(...shelf().map((p) => { const d = document.createElement('div'); d.className = 'tile'; d.dataset.p = p.id; d.innerHTML = '<button class="go"><b></b><small></small></button><button class="x">' + MARK + '</button>'; text(d.querySelector('b'), p.name); text(d.querySelector('small'), p.smpName); const x = d.querySelector('.x'); x.title = 'Delete ' + p.name; x.setAttribute('aria-label', 'Delete ' + p.name); return d; }));
  $('presets').hidden = !shelf().length; text($('pCount'), shelf().length + ''); markPresets();
}
async function makePreset() {
  if (!S()) return; const p = snapshot(), same = shelf().find((q) => sig(q) === sig(p)); if (same) { msg(same.name + ' is already a preset.'); return; }
  const base = title(cur()), names = shelf().map((q) => q.name); let n = base, i = 2; while (names.includes(n)) n = base + ' (' + i++ + ')';
  const t = Date.now(); Object.assign(p, { id: 'p' + t.toString(36) + Math.random().toString(36).slice(2, 7), name: n, smpName: S().name, at: t, made: t }); kept[p.id] = p; keepLocal(); drawPresets(); shelfSays(''); msg('Saved ' + n + ' to Presets.');
  if (!await send(p)) msg(CRATE[p.smp] ? 'Saved ' + n + ' in this browser. It will sync next time.' : 'Saved ' + n + ' in this browser. Its sample hasn\u2019t been sent yet.');
}
function drop(id, gone) { const p = kept[id]; if (!p) return; p.removed = gone; p.at = Date.now(); keepLocal(); drawPresets(); shelfSays(gone ? 'Deleted ' + p.name + '.' : '', gone && (() => drop(id, false))); send(p); }
async function load(p) {
  stopTour(); letGo(); silence(st.e); if (!await use(p.smp, p.start)) { shelfSays('The sample for ' + p.name + ' could not be loaded.'); return; } st.e = p.h.e; const x = X(); shelfSays('');
  x.shape[p.h.t] = { ...p.shape, tails: [...p.shape.tails] }; x.env.a = p.attack; x.echo = { ...p.echo }; x.level = p.level; if (rid(cur()) !== rid(p.h)) push(plain2(p.h)); tuneEcho(); done();
}
/** Brings in presets made on other devices, and sends any that haven't got there yet. The newer copy of each wins. */
async function syncPresets() {
  try { const s = await db.collection('presets').limit(1000).get(); s.docs.forEach((d) => { const p = fromDoc(d.data()), mine = kept[d.id]; if (!mine || p.at > mine.at) kept[d.id] = { ...p, sent: p.at }; else { if (p.asset && !mine.asset) mine.asset = p.asset; if (p.at === mine.at) mine.sent = p.at; } }); keepLocal(); drawPresets(); if (s.metadata && s.metadata.fromCache) return; } catch { return; }
  for (const p of Object.values(kept)) if (p.at > 1 && (p.sent !== p.at || (!CRATE[p.smp] && !p.asset && !p.removed))) await send(p);
}
on('presets', (b) => { const id = b.parentElement.dataset.p; if (b.className === 'x') drop(id, true); else load(kept[id]); }); $('make').onclick = makePreset;
on('prog', (b) => { st.voteOn = +b.dataset.e; list(); store(); }); on('hits', (b) => open(batch[b.dataset.i]));
on('ten', (b) => { const i = b.parentElement.dataset.i; if (b.className === 'x') cross(i); else playOne(i); });
$('run').onclick = () => { if (touring(cur())) { stopTour(); silence(st.e); } else playAll(); };
$('jKeep').onclick = () => judge('keep'); $('jBin').onclick = () => judge('bin');
const next = () => { const n = nextUp(); if (n) open(n); else { stopTour(); text($('jState'), 'That was the last one. All ' + batch.length + ' are judged.'); } }; $('next').onclick = next;
$('copy').onclick = async () => { const t = Object.entries(votes).filter(([i, v]) => i.startsWith('r-') && said(v)).map(([, v]) => v.engine + ' ' + v.name + ': ' + result(v) + (Object.keys(v.weak).length ? '. Crossed out: ' + Object.values(v.weak).map((w) => w.name).join(', ') : '')).join('\n') || 'No picks yet'; try { await navigator.clipboard.writeText(t); text($('copy'), 'Copied'); } catch { text($('copy'), 'Copy was blocked'); } setTimeout(() => text($('copy'), 'Copy my picks'), 1800); };
let keyH = 0; addEventListener('keyup', (e) => { if (keyH && e.key.toLowerCase() === 'h') { keyH = 0; letGo(); } });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (e.key === 'Escape' && !$('load').hidden) { cancel(); return; } if (!$('load').hidden) return; const f = { h: () => { pressed = true; hear(); keyH = 1; }, r: roll, m: mutate, k: () => judge('keep'), b: () => judge('bin'), x: () => cross(st.smp), n: next, p: () => $('run').click(), ' ': e.target.closest && e.target.closest('button') && e.target.id !== 'play' && e.target !== document.body ? null : toggle }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); } });

//== Start ====================================================================
carryOver(); grid(); flags(); list(); drawPresets(); draw();
const ready = (async () => { for (const s of await mine()) samples[s.id] = s; if (!await need(st.smp)) { st.smp = 'spoken-line'; st.start = 0; await need(st.smp); } draw(); for (const i of Object.keys(CRATE)) await need(i); window.__ready = 1; })();
if (window.claude && claude.use) {
  claude.use('db').then(async (d) => { if (!d) return; db = d; try { const s = await d.collection('votes').limit(1000).get(), seen = {}; s.docs.forEach((x) => { const o = x.data(); seen[x.id] = o.at || 1; sent[x.id] = 1; if (!votes[x.id] || votes[x.id].carried || (o.at || 0) > (votes[x.id].at || 0)) votes[x.id] = JSON.parse(JSON.stringify(o)); }); carryOver(); store(); paint(); if (!s.metadata || !s.metadata.fromCache) for (const i in votes) { const v = votes[i]; if (i.startsWith('r-') && said(v) && (!seen[i] || seen[i] < v.at)) await d.doc('votes/' + i).set(JSON.parse(JSON.stringify(v))); } } catch { /* votes stay in this browser */ } }).catch(() => {});
  Promise.all([claude.use('db'), claude.use('assets').catch(() => null)]).then(async ([d, a]) => { if (!d) return; db = d; files = a; await ready; syncPresets(); }).catch(() => {});
  claude.use('downloads').then((d) => { saver = d; }).catch(() => {});
}

// The window keeps its real size and shrinks only where the screen is narrower than it is.
const fit = () => { const k = Math.min(1, (document.documentElement.clientWidth - 8) / 560), f = $('fit'); f.style.transform = k < 1 ? 'scale(' + k + ')' : ''; f.style.marginLeft = k < 1 ? '4px' : ''; f.style.marginBottom = k < 1 ? -640 * (1 - k) + 'px' : ''; }; fit(); addEventListener('resize', fit);
}
