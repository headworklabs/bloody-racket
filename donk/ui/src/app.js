// Donk's interface. It owns the state; `host` plays the sound and remembers things.
const $ = (id) => document.getElementById(id);
const ui = $('ui');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const INK = '#160d0b', BONE = '#f6ecdc', RED = '#e8391d', DEEP = '#5c0d04';

let S = null;            // everything a project saves
let synth = null;        // the Blood engine
let mine = [];           // the user's own presets, shared by every Donk: [{ e, h }]
let host = null;
let menu = null;         // 'kinds', 'bank' or nothing
let browsing = false;    // true once a preset has been picked from the open menu

const E = () => ENGINES[S.sel], X = () => S.eng[S.sel], cur = () => X().hist[X().cur];

//== Sounds ===================================================================
const natural = (h) => synth.ask({ ...h, k: null }).slice(0, 8);
const same = (a, b) => a.kind === b.kind && a.style === b.style && a.seed === b.seed && a.note === b.note
  && a.muts.join() === b.muts.join() && a.k.every((v, i) => Math.abs(v - b.k[i]) < 0.002);
const random = (n) => Math.floor(Math.random() * n);
const letter = (n) => { const i = (n - 1) % 25, r = Math.floor((n - 1) / 25); return String.fromCharCode(98 + i) + (r ? r + 1 : ''); };

const engineOf = (h) => ENGINES.find((e) => e.kind === h.kind);
const title = (h) => engineOf(h).name + ' ' + h.seed + (h.gen ? letter(h.gen) : '');
const isTonalSnare = (h) => h.kind === 3 && h.style === 5;
function typeIndex(h) {
  const sub = h.kind === 5 ? synth.hatStyle(h.seed) : undefined;
  return engineOf(h).types.findIndex((t) => t[1] === h.style && t[2] === sub);
}
const inWords = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
function typeName(h) {
  if (isTonalSnare(h)) return 'Tonal ' + inWords(TONAL[synth.tonalKind(h.seed)]);
  const t = engineOf(h).types[typeIndex(h)];
  return t ? t[0] : 'Free roll';
}
function noteName(h, said) {
  const e = engineOf(h), a = said || synth.ask(h);
  const n = isTonalSnare(h) && a[16] > 0 ? Math.round(69 + 12 * Math.log2(a[16] / 440)) : h.note + (e.up || 0) + Math.round((h.k[0] * 2 - 1) * 12);
  return NOTES[((n % 12) + 12) % 12] + (e.letter ? '' : Math.floor(n / 12) - 2);
}
const about = (h, said) => typeName(h) + ', ' + noteName(h, said);

/** A new hit of the wanted type. `kind` narrows a Tonal snare; -1 is the top three. */
function fresh(e, want, kind, note) {
  let t = e.types[want - 1];
  if (!want) {
    // Any: every type, and the free roll where the engine has one of its own.
    const free = e.kind !== 5 && e.kind !== 6, i = random(e.types.length + (free ? 1 : 0));
    t = e.types[i] || ['', FREE];
  }
  const fits = (seed) => e.kind === 5 ? synth.hatStyle(seed) === t[2]
    : e.kind === 3 && t[1] === 5 ? (kind < 0 ? TOP_THREE.includes(synth.tonalKind(seed)) : synth.tonalKind(seed) === kind) : true;
  let seed = 1 + random(9999);
  for (let i = 0; i < 500 && !fits(seed); i++) seed = 1 + random(9999);
  return { kind: e.kind, style: t[1], seed, note, muts: [], gen: 0, k: null };
}
/** Settles the knobs of a new hit: a locked knob stays where it was, the rest go where the sound puts them. */
function settle(h, was, free = (v) => v) {
  const n = natural(h);
  h.k = n.map((v, i) => X().lock[i] ? was.k[i] : clamp(free(v, i)));
  return h;
}
/** Puts a hit at the front of the history and plays it. */
function push(h, replace) {
  const x = X();
  if (replace) x.hist[x.cur] = h;
  else { x.hist = [h, ...x.hist].slice(0, HISTORY); x.cur = 0; }
  changed();
}
function changed() { host.commit(S.sel); draw(); play(); }

function roll() {
  const x = X(), h = cur();
  shut();
  push(settle(fresh(E(), x.want, x.tonal, h.note), h));
}
function mutate() {
  const h = cur(), was = natural(h), x = X(), key = h.style + '/' + h.seed;
  // Each mutation starts from the one on screen, so you can walk a sound somewhere step by step.
  const one = [1 + random(99999), Math.round(S.amt * 100) / 100];
  const muts = h.muts.length >= 128 ? [...h.muts.slice(0, -2), ...one] : [...h.muts, ...one];
  x.gens = x.gens || {};
  const gen = x.gens[key] = Math.max(x.gens[key] || 0, h.gen) + 1;
  if (Object.keys(x.gens).length > 40) delete x.gens[Object.keys(x.gens)[0]];
  shut();
  // Hand-set knobs stay the centre that mutations move around.
  push(settle({ ...h, muts, gen, k: null }, h, (v, i) => v + h.k[i] - was[i]));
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
function groups() {
  const e = E(), out = [], yours = mine.filter((p) => p.e === e.name).map((p) => p.h);
  if (yours.length) out.push(['Yours', yours]);
  const all = FACTORY.filter((p) => p[0] === e.kind).map(([kind, style, seed, note, k]) => ({ kind, style, seed, note, muts: [], gen: 0, k }));
  const by = (name, hits) => hits.length && out.push([name, hits]);
  e.types.forEach((t, i) => {
    const hits = all.filter((h) => typeIndex(h) === i);
    if (e.kind === 3 && t[1] === 5) KIND_MENU.slice(1).forEach((n) => by('Tonal ' + inWords(TONAL[n]), hits.filter((h) => synth.tonalKind(h.seed) === n)));
    else by(t[0], hits);
  });
  by('Free roll', all.filter((h) => typeIndex(h) < 0));
  return out;
}
let banked = [];
function drawBank() {
  const now = cur();
  banked = [];
  $('bank').innerHTML = groups().map(([name, hits]) => '<h2>' + name + '</h2>' + hits.map((h) => {
    banked.push(h);
    return '<button data-p="' + (banked.length - 1) + '"' + (same(h, now) ? ' class="now"' : '') + '><span>' + title(h) + '</span><span>' + noteName(h) + '</span></button>';
  }).join('')).join('');
}
function pickPreset(i) {
  const h = banked[i];
  if (!h) return;
  // Trying presets one after another fills one dot, not the whole history.
  const x = X(), n = typeIndex(h) + 1;
  x.want = n; if (isTonalSnare(h)) x.tonal = TOP_THREE.includes(synth.tonalKind(h.seed)) ? -1 : synth.tonalKind(h.seed);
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
const angle = (v) => (v * 270 - 225) * Math.PI / 180;
const spot = (r, v) => (33 + Math.cos(angle(v)) * r).toFixed(2) + ' ' + (33 + Math.sin(angle(v)) * r).toFixed(2);
const arc = (a, b) => 'M' + spot(29, a) + 'A29 29 0 ' + ((b - a) * 270 > 180 ? 1 : 0) + ' 1 ' + spot(29, Math.max(b, a + 0.001));

$('engines').innerHTML = ENGINES.map((e, i) => '<button data-e="' + i + '"><b>' + e.name + '</b><small hidden>' + NOTES[i] + '3</small></button>').join('');
$('knobs').innerHTML = LAYOUT.map((i) => '<div class="kn" data-k="' + i + '"><button class="turn" title="Drag. Double-click to go back to the roll"><svg width="48" height="48" viewBox="0 0 66 66" aria-hidden="true">'
  + '<path d="' + arc(0, 1) + '" fill="none" stroke="#f6ecdc" stroke-opacity=".25" stroke-width="4.5" stroke-linecap="round"/><path class="a" fill="none" stroke="#f6ecdc" stroke-width="4.5" stroke-linecap="round"/>'
  + '<circle cx="33" cy="33" r="21" fill="#e8391d"/><path class="t" stroke="#e8391d" stroke-width="3.5" stroke-linecap="round"/><path class="p" stroke="#160d0b" stroke-width="4" stroke-linecap="round"/></svg></button>'
  + '<span><b>' + KNOBS[i] + '</b><output></output></span><button class="lock"><svg width="13" height="16" viewBox="0 0 20 24" aria-hidden="true"><rect x="2" y="11" width="16" height="11" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2.8"/></svg></button></div>').join('');
$('dots').innerHTML = Array.from({ length: HISTORY }, (_, i) => '<button data-h="' + i + '"><span></span></button>').join('');
const knobEls = [...$('knobs').children].map((el) => ({ el, i: +el.dataset.k, turn: el.querySelector('.turn'), a: el.querySelector('.a'), t: el.querySelector('.t'), p: el.querySelector('.p'), out: el.querySelector('output'), lock: el.querySelector('.lock'), shackle: el.querySelector('.lock path') }));

let typesKey = '';
function drawTypes() {
  const e = E(), x = X(), key = [S.sel, x.want, x.tonal, menu === 'kinds'].join();
  if (key === typesKey) return;
  typesKey = key;
  $('types').innerHTML = ['Any', ...e.types.map((t) => t[0])].map((name, i) => {
    const on = x.want === i, tonal = e.kind === 3 && name === 'Tonal';
    return '<span class="' + (on ? 'on' : '') + '"><button data-t="' + i + '" aria-pressed="' + on + '">' + name + '</button>'
      + (tonal ? '<button class="more" data-more aria-label="Kinds of Tonal" aria-expanded="' + (menu === 'kinds') + '"><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button>' : '')
      + (tonal && menu === 'kinds' ? '<div class="menu kinds">' + KIND_MENU.map((n) => '<button data-n="' + n + '" aria-pressed="' + (x.tonal === n) + '">' + (n < 0 ? 'Top three' : TONAL[n]) + '</button>').join('') + '</div>' : '') + '</span>';
  }).join('');
}
function drawKnobs(h, a) {
  const say = a.slice(8, 16), print = [noteName(h, a), Math.round(say[1]) + ' st', ms(say[2]), ...say.slice(3, 7).map((v) => String(Math.round(v))), ms(say[7])];
  text($('summary'), 'Drop ' + print[1] + ', Decay ' + print[7] + ', Level ' + db(X().level));
  for (const n of knobEls) {
    const v = h.k[n.i], on = !!X().lock[n.i], name = KNOBS[n.i];
    n.a.setAttribute('d', arc(0, v));
    n.p.setAttribute('d', 'M' + spot(9, v) + 'L' + spot(18, v));
    n.t.setAttribute('d', 'M' + spot(27, a[n.i]) + 'L' + spot(33, a[n.i]));
    text(n.out, print[n.i]);
    n.turn.setAttribute('aria-label', name + ', ' + print[n.i]);
    n.lock.setAttribute('aria-pressed', on);
    n.lock.title = (on ? 'Unlock ' : 'Lock ') + name; n.lock.setAttribute('aria-label', n.lock.title);
    n.shackle.setAttribute('d', on ? 'M5.5 11V7a4.5 4.5 0 0 1 9 0v4' : 'M5.5 11V6a4.5 4.5 0 0 1 8.7-1.6');
  }
}
function drawLevel() {
  const v = X().level, w = (v - MIN_DB) / (MAX_DB - MIN_DB) * 100 + '%';
  $('fill').style.width = w; $('thumb').style.left = w;
  text($('levelText'), db(v));
  $('fader').setAttribute('aria-label', E().name + ' level, ' + db(v));
}
function draw() {
  if (!S) return;
  const e = E(), x = X(), h = cur(), a = synth.ask(h);
  ui.classList.toggle('open', S.open);
  for (const b of $('modes').children) b.setAttribute('aria-pressed', +b.dataset.mode === +S.multi);
  [...$('engines').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === S.sel); b.lastElementChild.hidden = !S.multi; });
  drawTypes();
  const t = title(h);
  text($('name'), t); text($('about'), about(h, a));
  // Long names shrink to stay inside the ring.
  const nm = $('name'), room = S.open ? 102 : 186; nm.style.fontSize = '';
  if (nm.offsetWidth > room) nm.style.fontSize = Math.floor((S.open ? 19 : 29) * room / nm.offsetWidth) + 'px';
  $('hero').setAttribute('aria-label', 'Play ' + t);
  [...$('dots').children].forEach((b, i) => {
    const q = x.hist[i], on = i === x.cur;
    b.disabled = !q; b.className = (q ? 'full' : '') + (on ? ' now' : '');
    b.title = q ? title(q) + ', ' + typeName(q) : ''; b.setAttribute('aria-label', q ? b.title : 'Empty');
  });
  $('histLine').style.width = (x.hist.length - 1) * 42 + 'px';
  text($('presetName'), e.name + ' presets');
  $('presets').setAttribute('aria-expanded', menu === 'bank'); $('bank').hidden = menu !== 'bank';
  const kept = isMine(h) >= 0;
  $('keep').setAttribute('aria-pressed', kept); $('keep').title = kept ? 'Remove from your presets' : 'Save to your presets'; $('keep').setAttribute('aria-label', $('keep').title);
  $('keepIcon').setAttribute('d', kept ? 'M4 11.500l5 5L18 6' : 'M11 4v14M4 11h14');
  $('tweak').setAttribute('aria-expanded', S.open); $('inside').hidden = !S.open;
  $('chevron').setAttribute('d', S.open ? 'M1.500 1.500L6 6l4.500-4.500' : 'M1.500 6L6 1.500L10.500 6');
  const pct = Math.round(S.amt * 100);
  $('amt').value = pct; $('amt').style.setProperty('--at', (pct - 5) / 95 * 100 + '%'); text($('amtText'), pct + '%'); $('mutate').setAttribute('aria-label', 'Mutate, amount ' + pct + ' percent');
  drawKnobs(h, a); drawLevel(); askWave(h);
}

//== The button ===============================================================
// The disc is drawn once, then its left side is cut into strips and pulled sideways. At rest the cut is
// frozen. While a hit sounds, the cut follows how loud it is right now, and Dirt makes it deeper.
const cv = $('cv'), ctx = cv.getContext('2d'), W = 760, back = document.createElement('canvas'), pen = back.getContext('2d');
back.width = back.height = W;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
let shape = null, raf = 0, struck = 0, force = 0;
const dice = (seed) => { let a = Math.imul(seed, 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
function ring(from, to, dy, tall) {
  const n = shape.line.length;
  pen.beginPath();
  for (let i = Math.floor(from * n); i <= to * n; i++) {
    const a = i / n * 6.283185 - 1.570796, q = 226 + (shape.line[i % n] || 0) * tall;
    pen.lineTo(380 + Math.cos(a) * q, 380 + dy + Math.sin(a) * q);
  }
  pen.stroke();
}
function paint(loud, head, now) {
  const h = cur(), dirt = h.k[6], dy = loud * 9;
  pen.clearRect(0, 0, W, W);
  pen.fillStyle = DEEP; pen.beginPath(); pen.arc(380, 400, 306, 0, 7); pen.fill();
  pen.fillStyle = BONE; pen.beginPath(); pen.arc(380, 380 + dy, 306, 0, 7); pen.fill();
  if (shape) {
    pen.lineJoin = 'round'; pen.lineCap = 'round'; pen.strokeStyle = INK; pen.lineWidth = 3.6;
    ring(0, 1, dy, 78 * (1 + loud * 0.2));
    if (head >= 0) { pen.strokeStyle = RED; pen.lineWidth = 5; ring(Math.max(0, head - 0.07), Math.min(1, head), dy, 78 * (1 + loud * 0.2)); }
  }
  ctx.clearRect(0, 0, W, W); ctx.drawImage(back, 0, 0);
  const amt = 14 + dirt * 74 + loud * (70 + dirt * 110), r = dice(h.seed + h.gen * 7 + (loud ? Math.floor(now / 45) : 0) + 99);
  for (let y = 60; y < 716;) {
    const tall = 3 + Math.floor(r() * r() * 26), on = r() < 0.42 + dirt * 0.4 + loud * 0.3, d = on ? (r() * r() * 1.25 - 0.12) * amt : 0;
    if (on) { ctx.clearRect(0, y, 320, tall); ctx.drawImage(back, 0, y, 320, tall, -d, y, 320 + d, tall); }
    y += tall;
  }
}
function strike(vel) {
  force = 0.35 + 0.65 * vel; struck = performance.now();
  if (calm.matches) return;
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(now) {
  const t = Math.max(0, now - struck) / 1000, env = shape ? shape.env : [], i = Math.floor(t / (shape ? shape.step : 1));
  // Even the shortest tick gets a visible thump.
  const loud = force * Math.max((env[i] || 0), Math.pow(Math.max(0, 1 - t / 0.16), 2) * 0.9);
  if (t > 0.17 && i >= env.length) { raf = 0; paint(0, -1, 0); return; }
  paint(loud, shape && t < shape.span ? t / shape.span : -1, now);
  raf = requestAnimationFrame(frame);
}
let waveKey = '', busy = false, waiting = null;
function askWave(h) {
  const key = JSON.stringify([h.kind, h.style, h.seed, h.note, h.muts, h.k.map((v) => Math.round(v * 2000))]);
  if (key === waveKey) { if (!raf) paint(0, -1, 0); return; }
  waveKey = key; waiting = { kind: h.kind, style: h.style, seed: h.seed, note: h.note, muts: h.muts, k: h.k };
  if (!busy) nextWave();
  if (!raf) paint(0, -1, 0);
}
function nextWave() {
  if (!waiting) { busy = false; return; }
  busy = true;
  const h = waiting; waiting = null;
  drawer(h, (s) => { shape = s; if (!raf) paint(0, -1, 0); nextWave(); });
}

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
const stepOf = (i) => i ? 0.01 : 1 / 24;
function setKnob(i, v) {
  v = clamp(v); if (i === 0) v = Math.round(v * 24) / 24;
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
function setLevel(v) { v = clamp(Math.round(v * 10) / 10, MIN_DB, MAX_DB); if (v === X().level) return; X().level = v; host.knob(S.sel, 8, v); draw(); }
const nudgeLevel = (v) => { host.grab(S.sel, 8); setLevel(v); host.drop(S.sel, 8); host.store(); };
$('fader').onpointerdown = (ev) => {
  if (ev.button) return;
  shut(); host.grab(S.sel, 8);
  const at = (x) => { const b = $('fader').getBoundingClientRect(); setLevel(Math.round(((x - b.left) / b.width * (MAX_DB - MIN_DB) + MIN_DB) * 2) / 2); };
  // Grabbing the thumb does not move it; pressing the track does.
  const t = $('thumb').getBoundingClientRect(), on = ev.clientX >= t.left - 4 && ev.clientX <= t.right + 4, off = on ? ev.clientX - (t.left + t.width / 2) : 0;
  if (!on) at(ev.clientX);
  follow(ev, (dx, dy, e) => at(e.clientX - off), () => { host.drop(S.sel, 8); host.store(); });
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
$('engines').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; shut(); S.sel = +b.dataset.e; host.select(S.sel); host.store(); shape = null; waveKey = ''; draw(); play(0.9); };
$('types').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if ('more' in b.dataset) return open('kinds');
  if (b.dataset.n !== undefined) { X().tonal = +b.dataset.n; X().want = 1; } else X().want = +b.dataset.t;
  roll();
};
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
  // The middle hits hardest.
  const b = $('hero').getBoundingClientRect(), d = Math.hypot(ev.clientX - b.left - b.width / 2, ev.clientY - b.top - b.height / 2) / (b.width / 2);
  shut(); play(clamp(1.12 - d * 0.8, 0.3, 1));
};
$('hero').onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (!ev.repeat) play(); } };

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

const fileName = () => { const h = cur(); return (title(h) + ' ' + typeName(h) + ' ' + noteName(h)).replace('#', 's') + '.wav'; };
$('save').onclick = () => host.save(S.sel, fileName());
$('drag').onclick = () => { if (!host.drag) host.save(S.sel, fileName()); };
$('drag').onpointerdown = (ev) => {
  if (ev.button || !host.drag) return;
  let gone = false;
  follow(ev, () => { if (!gone) { gone = true; host.drag(S.sel, fileName()); } }, (moved) => { if (!moved) play(); });
};

document.addEventListener('pointerdown', (ev) => { ui.classList.remove('keys'); if (menu && !ev.target.closest('.menu,#presets,.more')) shut(); }, true);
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
const heard = {
  /** A note arrived. */
  hit(slot, vel) {
    if (slot === S.sel) strike(vel);
    const b = $('engines').children[slot];
    if (S.multi) { b.classList.add('lit'); clearTimeout(flash[slot]); flash[slot] = setTimeout(() => b.classList.remove('lit'), 90); }
  },
  /** Automation, or a knob on a controller, moved something. */
  param(slot, i, v) { const x = S.eng[slot]; if (i === 8) x.level = Math.round(v * 10) / 10; else x.hist[x.cur].k[i] = v; if (slot === S.sel) draw(); },
  mode(on) { S.multi = !!on; draw(); },
  select(i) { S.sel = clamp(i, 0, 6); shape = null; waveKey = ''; draw(); },
  presets(p) { mine = p || []; draw(); },
};

//== Start ====================================================================
let scale = 1, drawer = null;
function wire(bytes) {
  // The worker keeps long gongs from stalling the knobs. Without one, the page draws them itself.
  const local = (h, done) => setTimeout(() => done(sketch(synth.render(h, 44100), 44100)), 0);
  drawer = local;
  try {
    const src = makeEngine + '\n' + sketch + '\nlet s;onmessage=async(e)=>{if(e.data.bytes){s=makeEngine((await WebAssembly.instantiate(e.data.bytes,{})).instance.exports);postMessage({ready:1});return}const o=sketch(s.render(e.data.h,44100),44100);postMessage(o)}';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    let waitingFor = null, last = null;
    const giveUp = () => { drawer = local; if (last) { const [h, done] = last; last = null; local(h, done); } };
    w.onerror = giveUp; w.onmessageerror = giveUp;
    w.onmessage = (e) => { if (e.data.ready) { drawer = (h, done) => { last = [h, done]; waitingFor = done; w.postMessage({ h }); }; return; } const f = waitingFor; waitingFor = null; last = null; if (f) f(e.data); };
    w.postMessage({ bytes });
  } catch { /* no workers here */ }
}
/** Old or damaged saves fall back to the default, one engine at a time. */
function mend(s) {
  const d = JSON.parse(JSON.stringify(DEFAULTS));
  if (!s || !Array.isArray(s.eng)) return d;
  const good = (h, e) => h && h.kind === e.kind && Number.isFinite(h.seed) && Number.isFinite(h.style) && Number.isFinite(h.note) && Array.isArray(h.muts) && Array.isArray(h.k) && h.k.length === 8 && h.k.every(Number.isFinite);
  d.eng = d.eng.map((x, i) => {
    const y = s.eng[i]; if (!y || !Array.isArray(y.hist)) return x;
    const hist = y.hist.filter((h) => good(h, ENGINES[i])).slice(0, HISTORY); if (!hist.length) return x;
    return { ...x, ...y, hist, cur: clamp(y.cur | 0, 0, hist.length - 1), want: clamp(y.want | 0, 0, ENGINES[i].types.length), lock: KNOBS.map((_, j) => y.lock && y.lock[j] ? 1 : 0) };
  });
  return { ...d, sel: clamp(s.sel | 0, 0, 6), multi: !!s.multi, open: !!s.open, amt: clamp(+s.amt || 0.6, 0.05, 1) };
}
function boot(saved, list) { S = mend(saved); mine = Array.isArray(list) ? list : mine; menu = null; typesKey = ''; waveKey = ''; shape = null; draw(); }
