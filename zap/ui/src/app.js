// Zap's interface. It owns the state; `host` plays the sound and remembers things.
// Everything under "Hands" behaves as it does in Donk. docs/house-rules.md says why.
const $ = (id) => document.getElementById(id);
const ui = $('ui'), { ENGINES, ORDER } = ZAP;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
// What the host calls the controls that are not one of the eight knobs.
const LEVEL = 8, GATE = 9, TAIL = 10;   // Tail is 10 in Trigger and 11 in Gate
const HISTORY = 6, MIN_DB = -36, MAX_DB = 6, NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

let S = null;            // everything a project saves
let mine = [];           // the user's own presets, shared by every Zap: [{ e, h }]
let host = null;
let menu = null;         // 'bank' or nothing
let browsing = false;    // true once a preset has been picked from the open menu

const E = () => ENGINES[S.sel], X = () => S.eng[S.sel], cur = () => X().hist[X().cur];
// Tail is in milliseconds, and Trigger and Gate each keep their own.
const TAILS = [0, 120], MAX_TAIL = 1000, tailOf = (x) => x.tails[x.gate ? 1 : 0];
/** How much of a sound's end the Tail fades, 0 to 1. Gate leaves at least the first half alone, so short sounds keep their front. */
const tailShare = (x, h) => Math.min(x.gate ? 0.5 : 1, tailOf(x) / 1000 / ZAP.patch(h).L);

//== Sounds ===================================================================
// A sound is { v, e, t, s, m, k, gen }: recipe version, engine, type, seed, mutations, eight knobs, and its letter.
const natural = (h) => ZAP.natural(h).k;
const same = (a, b) => a.v === b.v && a.e === b.e && a.t === b.t && a.s === b.s && a.m.join() === b.m.join() && a.k.every((v, i) => Math.abs(v - b.k[i]) < 0.002);
const random = (n) => Math.floor(Math.random() * n);
const letter = (n) => { const i = (n - 1) % 25, r = Math.floor((n - 1) / 25); return String.fromCharCode(98 + i) + (r ? r + 1 : ''); };
const typeName = (h) => ENGINES[h.e].types[h.t][0];
const number = (h) => h.s + (h.gen ? letter(h.gen) : '');
const title = (h) => typeName(h) + ' ' + number(h);
const noteName = (h) => { const n = ZAP.patch(h).tune; return NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 2); };
const known = (e, t, s, v, k) => { const h = { v, e, t, s, m: [], gen: 0 }; h.k = k || natural(h); return h; };

function fresh(e, want) {
  const t = want < 0 ? random(5) : want;
  return { v: ZAP.fresh(e, t, Math.random()), e, t, s: 1 + random(9999), m: [], gen: 0 };
}
/** Settles the knobs of a new sound: a locked knob stays where it was, the rest go where the sound puts them. */
function settle(h, was, free = (v) => v) {
  const now = ZAP.knobs(h), then = ZAP.knobs(was);
  h.k = natural(h).map((v, i) => X().lock[i] && now[i].name === then[i].name ? was.k[i] : ZAP.place(now[i], ZAP.real(now[i], clamp(free(v, i)))));
  return h;
}
/** Puts a sound at the front of the history and plays it. */
function push(h, replace) {
  const x = X();
  if (replace) x.hist[x.cur] = h;
  else { x.hist = [h, ...x.hist].slice(0, HISTORY); x.cur = 0; }
  changed();
}
function changed() { host.commit(S.sel); draw(); play(); }
function roll() { shut(); push(settle(fresh(S.sel, X().want), cur())); }
function mutate() {
  const h = cur(), was = natural(h), x = X(), key = h.t + '/' + h.s;
  // Each mutation starts from the one on screen, so you can walk a sound somewhere step by step.
  const one = [1 + random(99999), Math.round(S.amt * 100) / 100], m = h.m.length >= 64 ? [...h.m.slice(0, -1), one] : [...h.m, one];
  x.gens = x.gens || {};
  const gen = x.gens[key] = Math.max(x.gens[key] || 0, h.gen) + 1;
  if (Object.keys(x.gens).length > 40) delete x.gens[Object.keys(x.gens)[0]];
  shut();
  // Hand-set knobs stay the centre that mutations move around.
  push(settle({ ...h, m, gen, k: null }, h, (v, i) => v + h.k[i] - was[i]));
}
function play(vel = 1) { host.strike(S.sel, vel); strike(vel); }

//== Presets ==================================================================
const isMine = (h) => mine.findIndex((p) => p.e === E().name && same(p.h, h));
function toggleKeep() {
  const h = cur(), i = isMine(h);
  if (i >= 0) mine.splice(i, 1); else mine.unshift({ e: E().name, h: JSON.parse(JSON.stringify(h)) });
  host.savePresets(mine);
  draw();
}
const BANK = FACTORY.map((p) => known(...p));
let listed = [];
function groups() {
  const out = [], yours = mine.filter((p) => p.e === E().name).map((p) => p.h);
  if (yours.length) out.push(['Yours', yours]);
  for (const t of ORDER[S.sel]) out.push([E().types[t][0], BANK.filter((h) => h.e === S.sel && h.t === t)]);
  return out;
}
// What sets this one apart from its neighbours: how it is made, or how it opens.
const flavour = (h) => { const s = ZAP.recipe(h).o.style; return s || (h.e === 5 && h.v >= 3 && h.k[6] > 0.02 ? 'Swell' : ''); };
function drawBank() {
  listed = [];
  const h = cur();
  $('bank').replaceChildren(...groups().flatMap(([name, all]) => {
    const head = document.createElement('h2'); head.textContent = name;
    return [head, ...all.map((p) => {
      const b = document.createElement('button'), a = document.createElement('span'), z = document.createElement('span');
      b.dataset.p = listed.push(p) - 1; b.className = same(p, h) ? 'now' : '';
      a.textContent = title(p); z.textContent = [flavour(p), noteName(p)].filter(Boolean).join(', ');
      b.append(a, z); return b;
    })];
  }));
}
function pickPreset(i) {
  const h = listed[i];
  X().want = h.t;
  push(JSON.parse(JSON.stringify(h)), browsing);
  browsing = true;
  $('bank').querySelectorAll('button').forEach((b) => b.classList.toggle('now', +b.dataset.p === i));
}
/** Scrolls the list, and nothing else, to the current preset. */
function reveal() {
  const b = $('bank'), n = b.querySelector('.now');
  if (n && (n.offsetTop < b.scrollTop || n.offsetTop + n.offsetHeight > b.scrollTop + b.clientHeight)) b.scrollTop = n.offsetTop - b.clientHeight / 2;
}

//== Menus ====================================================================
function open(which) {
  menu = menu === which ? null : which;
  browsing = false;
  if (menu === 'bank') {
    host.presets().then((p) => { if (p) mine = p; if (menu === 'bank') { drawBank(); reveal(); } });
    drawBank();
  }
  draw();
}
function shut() { if (menu) { menu = null; browsing = false; draw(); } }

//== Drawing ==================================================================
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const ms = (v) => v >= 1000 ? (v / 1000).toFixed(2) + ' s' : v >= 10 ? Math.round(v) + ' ms' : v.toFixed(1) + ' ms';
const db = (v) => (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1) + ' dB';
const minus = (s) => String(s).replace('-', '\u2212');
const say = (d, v, h) => ({ note: () => noteName(h), oct: () => v.toFixed(1) + ' oct', ms: () => ms(v), hz: () => v.toFixed(1) + ' Hz', n: () => v,
  st: () => (d.lo < 0 && v > 0.05 ? '+' : '') + minus(Math.round(v * 10) / 10) + ' st',
  curve: () => Math.abs(v) < 0.06 ? 'Even' : (v > 0 ? 'Early ' : 'Late ') + Math.round(Math.abs(v) * 100) }[d.unit] || (() => Math.round(v)))();
const angle = (v) => (v * 270 - 225) * Math.PI / 180;
const spot = (r, v) => (33 + Math.cos(angle(v)) * r).toFixed(2) + ' ' + (33 + Math.sin(angle(v)) * r).toFixed(2);
const arc = (a, b) => 'M' + spot(29, a) + 'A29 29 0 ' + ((b - a) * 270 > 180 ? 1 : 0) + ' 1 ' + spot(29, Math.max(b, a + 0.001));


$('engines').innerHTML = ENGINES.map((e, i) => '<button data-e="' + i + '"><b>' + e.name + '</b><small hidden>' + NOTES[i] + '3</small></button>').join('');
$('knobs').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<div class="kn" data-k="' + i + '"><button class="turn" title="Drag. Double-click to go back to the roll"><svg width="48" height="48" viewBox="0 0 66 66" aria-hidden="true">'
  + '<path d="' + arc(0, 1) + '" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5"/><path class="a" fill="none" stroke="#2f8ffb" stroke-width="5"/>'
  + '<circle cx="33" cy="33" r="21" fill="#ffe01c"/><path class="t" stroke="#ff3b40" stroke-width="4"/><path class="p" stroke="#0b0b0d" stroke-width="5"/></svg></button>'
  + '<span><b></b><output></output></span><button class="lock"><svg width="13" height="16" viewBox="0 0 20 24" aria-hidden="true"><rect x="2" y="11" width="16" height="11" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2.8"/></svg></button></div>').join('');
$('dots').innerHTML = Array.from({ length: HISTORY }, (_, i) => '<button data-h="' + i + '"><span></span></button>').join('');
const knobEls = [...$('knobs').children].map((el) => ({ el, i: +el.dataset.k, turn: el.querySelector('.turn'), a: el.querySelector('.a'), t: el.querySelector('.t'), p: el.querySelector('.p'), name: el.querySelector('b'), out: el.querySelector('output'), lock: el.querySelector('.lock'), shackle: el.querySelector('.lock path') }));

function drawKnobs(h) {
  const D = ZAP.knobs(h), n0 = natural(h), print = D.map((d, i) => String(say(d, ZAP.real(d, h.k[i]), h)));
  text($('summary'), D[1].name + ' ' + print[1] + ', Length ' + print[3] + ', Level ' + db(X().level));
  for (const n of knobEls) {
    const v = h.k[n.i], on = !!X().lock[n.i], name = D[n.i].name;
    n.a.setAttribute('d', arc(0, v)); n.p.setAttribute('d', 'M' + spot(8, v) + 'L' + spot(20, v)); n.t.setAttribute('d', 'M' + spot(26, n0[n.i]) + 'L' + spot(33, n0[n.i]));
    text(n.name, name); text(n.out, print[n.i]);
    n.turn.setAttribute('aria-label', name + ', ' + print[n.i]);
    n.lock.setAttribute('aria-pressed', on);
    n.lock.title = (on ? 'Unlock ' : 'Lock ') + name; n.lock.setAttribute('aria-label', n.lock.title);
    n.shackle.setAttribute('d', on ? 'M5.5 11V7a4.5 4.5 0 0 1 9 0v4' : 'M5.5 11V6a4.5 4.5 0 0 1 8.7-1.6');
  }
}
function drawEnds(h) {
  const x = X(), t = tailOf(x), w = Math.sqrt(t / MAX_TAIL) * 100 + '%', s = t ? ms(t) : 'Hard'; $('tailMark').style.left = Math.sqrt(TAILS[x.gate ? 1 : 0] / MAX_TAIL) * 100 + '%';
  for (const b of $('ends').children) b.setAttribute('aria-pressed', (b.dataset.gate === '1') === !!x.gate);
  $('tailFill').style.width = w; $('tailThumb').style.left = w; text($('tailText'), s); $('tail').setAttribute('aria-label', E().name + ' tail, ' + s);
}
function drawLevel() {
  const v = X().level, w = (v - MIN_DB) / (MAX_DB - MIN_DB) * 100 + '%';
  $('fill').style.width = w; $('thumb').style.left = w;
  text($('levelText'), db(v));
  $('fader').setAttribute('aria-label', E().name + ' level, ' + db(v));
}
function draw() {
  if (!S) return;
  const e = E(), x = X(), h = cur();
  ui.classList.toggle('open', S.open);
  for (const b of $('modes').children) b.setAttribute('aria-pressed', +b.dataset.mode === +S.multi);
  [...$('engines').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === S.sel); b.lastElementChild.hidden = !S.multi; });
  $('types').innerHTML = [-1, ...ORDER[S.sel]].map((t) => '<button data-t="' + t + '" aria-pressed="' + (x.want === t) + '">' + (t < 0 ? 'Any' : e.types[t][0]) + '</button>').join('');
  $('hero').setAttribute('aria-label', 'Play ' + title(h));
  [...$('dots').children].forEach((b, i) => {
    const q = x.hist[i], on = i === x.cur;
    b.disabled = !q; b.className = (q ? 'full' : '') + (on ? ' now' : '');
    b.title = q ? title(q) : ''; b.setAttribute('aria-label', q ? b.title : 'Empty');
  });
  $('histLine').style.width = (x.hist.length - 1) * 42 + 'px';
  text($('presetName'), e.name + ' presets');
  $('presets').setAttribute('aria-expanded', menu === 'bank'); $('bank').hidden = menu !== 'bank';
  const kept = isMine(h) >= 0;
  $('keep').setAttribute('aria-pressed', kept); $('keep').title = kept ? 'Remove from your presets' : 'Save to your presets'; $('keep').setAttribute('aria-label', $('keep').title);
  $('keepIcon').setAttribute('d', kept ? 'M4 11.5l5 5L18 6' : 'M11 4v14M4 11h14');
  $('tweak').setAttribute('aria-expanded', S.open); $('inside').hidden = !S.open;
  $('chevron').setAttribute('d', S.open ? 'M1.5 1.5L6 6l4.5-4.5' : 'M1.5 6L6 1.5L10.5 6');
  const pct = Math.round(S.amt * 100);
  $('amt').value = pct; $('amt').style.setProperty('--at', (pct - 5) / 95 * 100 + '%'); text($('amtText'), pct + '%'); $('mutate').setAttribute('aria-label', 'Mutate, amount ' + pct + ' percent');
  drawKnobs(h); drawEnds(h); drawLevel(); drawBurst(h);
}

//== The burst ================================================================
// The burst is the same for every sound on an engine. Only the streak inside it shows the sound:
// left to right is time, height is pitch, thickness is loudness.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const BURSTS = ENGINES.map((_, e) => {
  const N = 17, q = ZAP.rng(e * 13 + 5), pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i + (q() - 0.5) * 0.3) / N * 6.2832 - 1.5708, R = 0.84 + q() * 0.16, b = a + 3.1416 / N, I = 0.67 + q() * 0.05;
    pts.push([320 + Math.cos(a) * 314 * R, 260 + Math.sin(a) * 256 * R], [320 + Math.cos(b) * 314 * I, 260 + Math.sin(b) * 256 * I]);
  }
  return 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
});
function streak(h, tail) {
  const { seconds, strokes } = ZAP.shape(h), W = 380, H = 190, w = W * clamp(0.3 + 0.7 * Math.log(seconds / 0.025) / Math.log(32), 0.3), all = strokes.flatMap((s) => s.pts.map((p) => p[1]));
  const lo = Math.min(...all), hi = Math.max(...all), span = Math.max(22, hi - lo), x0 = 320 - w / 2, x = (p) => x0 + p * w, y = (n) => 185 - (n - (lo + hi) / 2) / span * H * 0.84;
  let d = '';
  for (const { pts } of strokes) {
    const up = [], down = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = x(b[0]) - x(a[0]), dy = y(b[1]) - y(a[1]), l = Math.hypot(dx, dy) || 1, q = Math.max(0.7, 16 * Math.pow(p[2] * ZAP.fade(p[0], tail), 0.75));
      up.push([x(p[0]) - dy / l * q, y(p[1]) + dx / l * q]); down.unshift([x(p[0]) + dy / l * q, y(p[1]) - dx / l * q]);
    });
    d += 'M' + [...up, ...down].map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  }
  return { d, x0, w, seconds };
}
let line = null;
function drawBurst(h) {
  for (const id of ['burstShade', 'burstFill', 'burstLine', 'burstEdge']) $(id).setAttribute('d', BURSTS[S.sel]);
  line = streak(h, tailShare(X(), h));
  for (const id of ['streakShade', 'streak', 'streakLit']) $(id).setAttribute('d', line.d);
  $('sweep').setAttribute('x', line.x0 - 20);
  // The button shouts the Type, and long words shrink to fit.
  const word = $('word'), big = 132; text(word, typeName(h) + '!'); word.setAttribute('font-size', big);
  const wide = word.getComputedTextLength(), room = 500; if (wide > room) word.setAttribute('font-size', Math.floor(big * room / wide));
  text($('about'), E().name + ' ' + number(h) + ', ' + noteName(h));
  // A caption box, as in a comic panel. The text stays the same size on screen whether the drawer is open or not.
  const size = S.open ? 36 : 25, tall = size * 1.5, a = $('about'), c = $('caption'); a.setAttribute('font-size', size); a.setAttribute('y', 462 + size * 0.34);
  const box = a.getComputedTextLength() + size * 1.3; for (const [k, v] of [['x', 320 - box / 2], ['y', 462 - tall / 2], ['width', box], ['height', tall]]) c.setAttribute(k, v);
}
let run = 0, dropped = 0;
/** The burst jumps as hard as it was hit, and the streak lights up along its length. */
function strike(vel) {
  const me = ++run, t0 = performance.now(), T = Math.max(140, line.seconds * 1000), wide = line.w + 40, art = $('art'), lit = $('streakLit');
  dropped = 0; lit.style.opacity = 1;
  if (!calm.matches) { art.style.setProperty('--hit', 0.02 + 0.07 * vel); art.classList.remove('hit'); void art.getBoundingClientRect(); art.classList.add('hit'); }
  const step = (now) => {
    if (me !== run) return;
    const t = now - t0, p = clamp(t / T), end = dropped || t0 + T, fall = clamp((now - end) / (dropped ? Math.max(90, tailMs()) : 160));
    if (!dropped) $('sweep').setAttribute('width', wide * p);
    lit.style.opacity = 1 - fall;
    if (fall < 1) requestAnimationFrame(step); else $('sweep').setAttribute('width', 0);
  };
  step(t0);
}
const tailMs = () => tailOf(X());
function fall() { dropped = performance.now(); }

//== Hands ====================================================================
/** Follows a drag. `move` gets the distance from the start; `up` hears whether it moved at all. */
function follow(ev, move, up) {
  ev.preventDefault();
  const el = ev.currentTarget || ev.target, x0 = ev.clientX, y0 = ev.clientY; let far = false;
  try { el.setPointerCapture(ev.pointerId); } catch { /* the pointer has already gone */ }
  const mv = (e) => { if (!far && Math.hypot(e.clientX - x0, e.clientY - y0) > 2) far = true; if (far) move(e.clientX - x0, y0 - e.clientY, e); };
  const end = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); if (up) up(far); };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
const stepOf = (i) => { const d = ZAP.knobs(cur())[i]; return d.kind === 'int' ? 1 / (d.hi - d.lo) : 0.01; };
function setKnob(i, v) {
  v = clamp(v); if (ZAP.knobs(cur())[i].kind === 'int') v = Math.round(v / stepOf(i)) * stepOf(i);
  if (cur().k[i] === v) return;
  cur().k[i] = v; host.knob(S.sel, i, v); draw();
}
/** One finished move: tell the host it is a single gesture, then play the result. */
function nudge(i, v) { host.grab(S.sel, i); setKnob(i, v); host.drop(S.sel, i); host.store(); }
for (const n of knobEls) {
  n.turn.onpointerdown = (ev) => {
    if (ev.button) return;
    shut();
    let base = cur().k[n.i], from = 0, fine = false;
    host.grab(S.sel, n.i);
    follow(ev, (dx, dy, e) => {
      const d = dy + dx * 0.35;
      if (e.shiftKey !== fine) { fine = e.shiftKey; base = cur().k[n.i]; from = d; }
      setKnob(n.i, base + (d - from) / scale / (fine ? 1200 : 190));
    }, (moved) => { host.drop(S.sel, n.i); if (moved) { host.store(); play(); } });
  };
  n.turn.ondblclick = () => { nudge(n.i, natural(cur())[n.i]); play(); };
  n.turn.onkeydown = (ev) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key];
    if (d) { ev.preventDefault(); nudge(n.i, cur().k[n.i] + d * stepOf(n.i)); play(); }
  };
  let idle;
  n.turn.addEventListener('wheel', (ev) => { ev.preventDefault(); nudge(n.i, cur().k[n.i] - Math.sign(ev.deltaY) * stepOf(n.i)); clearTimeout(idle); idle = setTimeout(() => play(), 160); }, { passive: false });
  n.lock.onclick = () => { X().lock[n.i] = X().lock[n.i] ? 0 : 1; host.store(); draw(); };
}
function setLevel(v) { v = clamp(Math.round(v * 10) / 10, MIN_DB, MAX_DB); if (v === X().level) return; X().level = v; host.knob(S.sel, LEVEL, v); draw(); }
const nudgeLevel = (v) => { host.grab(S.sel, LEVEL); setLevel(v); host.drop(S.sel, LEVEL); host.store(); };
$('fader').onpointerdown = (ev) => {
  if (ev.button) return;
  shut(); host.grab(S.sel, LEVEL);
  const at = (x) => { const b = $('fader').getBoundingClientRect(); setLevel(Math.round(((x - b.left) / b.width * (MAX_DB - MIN_DB) + MIN_DB) * 2) / 2); };
  // Grabbing the thumb does not move it; pressing the track does.
  const t = $('thumb').getBoundingClientRect(), on = ev.clientX >= t.left - 4 && ev.clientX <= t.right + 4, off = on ? ev.clientX - (t.left + t.width / 2) : 0;
  if (!on) at(ev.clientX);
  follow(ev, (dx, dy, e) => at(e.clientX - off), () => { host.drop(S.sel, LEVEL); host.store(); });
};
$('fader').ondblclick = () => nudgeLevel(0);
$('fader').onkeydown = (ev) => { const d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[ev.key]; if (d) { ev.preventDefault(); nudgeLevel(X().level + d); } };
$('fader').addEventListener('wheel', (ev) => { ev.preventDefault(); nudgeLevel(X().level - Math.sign(ev.deltaY) * 0.1); }, { passive: false });
for (const [id, d] of [['quieter', -0.1], ['louder', 0.1]]) {
  // Hold to keep going.
  $(id).onpointerdown = (ev) => { if (ev.button) return; nudgeLevel(X().level + d); let every; const wait = setTimeout(() => { every = setInterval(() => nudgeLevel(X().level + d), 60); }, 380); follow(ev, () => {}, () => { clearTimeout(wait); clearInterval(every); }); };
  $(id).onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); nudgeLevel(X().level + d); } };
}

$('modes').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; S.multi = b.dataset.mode === '1'; host.mode(S.multi); host.store(); shut(); draw(); };
$('engines').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; shut(); S.sel = +b.dataset.e; host.select(S.sel); host.store(); draw(); play(0.9); };
$('types').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; X().want = +b.dataset.t; roll(); };
$('roll').onclick = roll;
$('mutate').onclick = mutate;
$('presets').onclick = () => open('bank');
$('bank').onclick = (ev) => { const b = ev.target.closest('button'); if (b) pickPreset(+b.dataset.p); };
$('keep').onclick = toggleKeep;
$('tweak').onclick = () => { S.open = !S.open; host.store(); shut(); draw(); };
$('dots').onclick = (ev) => { const b = ev.target.closest('button'); if (!b || b.disabled) return; X().cur = +b.dataset.h; shut(); changed(); };
$('hero').onpointerdown = (ev) => {
  if (ev.button) return;
  ev.preventDefault();
  // The middle hits hardest. In Gate, letting go ends it.
  const b = $('hero').getBoundingClientRect(), d = Math.hypot((ev.clientX - b.left - b.width / 2) / b.width, (ev.clientY - b.top - b.height / 2) / b.height) * 2;
  shut(); play(clamp(1.12 - d * 0.8, 0.3, 1)); holding = true;
  follow(ev, () => {}, letGo);
};
let holding = false;
function letGo() { if (!holding) return; holding = false; if (X().gate) { host.release(S.sel); fall(); } }
$('hero').onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (!ev.repeat) { play(); holding = true; } } };
$('hero').onkeyup = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') letGo(); };
$('hero').onblur = letGo;
$('ends').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; const on = b.dataset.gate === '1'; if (X().gate !== on) { X().gate = on; host.grab(S.sel, GATE); host.knob(S.sel, GATE, on ? 1 : 0); host.drop(S.sel, GATE); } host.store(); draw(); };

// Tail works like Level. Short times get more of the track, because that is where the ear can tell.
function setTail(v) { v = clamp(v, 0, MAX_TAIL); v = v < 100 ? Math.round(v) : Math.round(v / 5) * 5; const x = X(), i = x.gate ? 1 : 0; if (v === x.tails[i]) return; x.tails[i] = v; host.knob(S.sel, TAIL + i, v); draw(); }
const nudgeTail = (v) => { const i = TAIL + (X().gate ? 1 : 0); host.grab(S.sel, i); setTail(v); host.drop(S.sel, i); host.store(); };
$('tail').onpointerdown = (ev) => {
  if (ev.button) return;
  shut(); const which = TAIL + (X().gate ? 1 : 0); host.grab(S.sel, which);
  const at = (x) => { const b = $('tail').getBoundingClientRect(); setTail(Math.pow(clamp((x - b.left) / b.width), 2) * MAX_TAIL); };
  const t = $('tailThumb').getBoundingClientRect(), on = ev.clientX >= t.left - 4 && ev.clientX <= t.right + 4, off = on ? ev.clientX - (t.left + t.width / 2) : 0;
  if (!on) at(ev.clientX);
  follow(ev, (dx, dy, e) => at(e.clientX - off), () => { host.drop(S.sel, which); host.store(); play(); });
};
$('tail').ondblclick = () => { nudgeTail(TAILS[X().gate ? 1 : 0]); play(); };
$('tail').onkeydown = (ev) => { const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[ev.key]; if (d) { ev.preventDefault(); nudgeTail(tailOf(X()) + d); } };
$('tail').addEventListener('wheel', (ev) => { ev.preventDefault(); nudgeTail(tailOf(X()) - Math.sign(ev.deltaY) * 5); }, { passive: false });

let popTimer;
const popIn = () => { clearTimeout(popTimer); $('pop').hidden = false; };
// A finger leaves at once, so it gets longer to reach the slider.
const popOut = (ev) => { clearTimeout(popTimer); popTimer = setTimeout(() => { $('pop').hidden = true; }, ev && ev.pointerType === 'touch' ? 2600 : 420); };
for (const id of ['mutate', 'pop']) { $(id).onpointerenter = popIn; $(id).onpointerleave = popOut; }
$('mutate').onfocus = () => { if (ui.classList.contains('keys')) popIn(); }; $('mutate').onblur = popOut; $('amt').onfocus = popIn; $('amt').onblur = popOut;
const setAmount = (v) => { S.amt = clamp(v, 0.05, 1); draw(); };
$('amt').oninput = () => setAmount($('amt').value / 100);
$('amt').onchange = () => host.store();
let amtTimer;
$('mutate').addEventListener('wheel', (ev) => { ev.preventDefault(); popIn(); setAmount(S.amt - Math.sign(ev.deltaY) * 0.05); clearTimeout(amtTimer); amtTimer = setTimeout(() => host.store(), 300); }, { passive: false });

const fileName = () => { const h = cur(); return (E().name + ' ' + title(h) + ' ' + noteName(h)).replace('#', 's') + '.wav'; };
$('save').onclick = () => host.save(S.sel, fileName());
$('drag').onclick = () => { if (!host.drag) host.save(S.sel, fileName()); };
$('drag').onpointerdown = (ev) => {
  if (ev.button || !host.drag) return;
  let gone = false;
  follow(ev, () => { if (!gone) { gone = true; host.drag(S.sel, fileName()); } }, (moved) => { if (!moved) play(); });
};

document.addEventListener('pointerdown', (ev) => { ui.classList.remove('keys'); if (menu && !ev.target.closest('.menu,#presets')) shut(); }, true);
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Tab') ui.classList.add('keys');
  if (ev.key === 'Escape') { shut(); $('pop').hidden = true; }
  if (menu === 'bank' && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
    ev.preventDefault();
    const all = [...$('bank').querySelectorAll('button')], at = all.findIndex((b) => b.classList.contains('now')), n = all[clamp(at + (ev.key === 'ArrowDown' ? 1 : -1), 0, all.length - 1)];
    if (n) { pickPreset(+n.dataset.p); reveal(); }
  }
});
document.addEventListener('contextmenu', (ev) => ev.preventDefault());
for (const n of ['dragover', 'drop']) document.addEventListener(n, (ev) => ev.preventDefault());

//== What the host tells us ===================================================
const flash = {};
/** Puts a value from the host where the page keeps it. */
function take(x, i, v) {
  if (i < LEVEL) x.hist[x.cur].k[i] = v;
  else if (i === LEVEL) x.level = Math.round(v * 10) / 10;
  else if (i === GATE) x.gate = v > 0.5;
  else x.tails[i - TAIL] = v < 100 ? Math.round(v) : Math.round(v / 5) * 5;
}
const heard = {
  /** A note arrived. */
  hit(slot, vel) {
    if (slot === S.sel) strike(vel);
    const b = $('engines').children[slot];
    if (S.multi) { b.classList.add('lit'); clearTimeout(flash[slot]); flash[slot] = setTimeout(() => b.classList.remove('lit'), 90); }
  },
  /** A gated note was let go. */
  off(slot) { if (slot === S.sel && X().gate) fall(); },
  /** Automation, or a knob on a controller, moved something. */
  param(slot, i, v) { take(S.eng[slot], i, v); if (slot === S.sel) draw(); },
  mode(on) { S.multi = !!on; draw(); },
  select(i) { S.sel = clamp(i, 0, 5); draw(); },
  presets(p) { mine = p || []; draw(); },
};

//== Start ====================================================================
let scale = 1;
const newState = () => JSON.parse(JSON.stringify(DEFAULTS));
function boot(saved, presets) {
  S = saved && saved.v === 1 && saved.eng && saved.eng.length === ENGINES.length ? saved : newState();
  mine = presets || [];
  draw();
}
