// Renders sounds with the page's own engine, for compare.py.   node lab/page.js LIST.json OUT.bin
// Each entry is { v, e, t, s, m, k, shift, vel }. Writes, for each: sample count, level, length, note, 8 knobs, 8 dice (f64), then f32 samples.
const fs = require('fs'), Z = require('../ui/src/engine.js');
const list = JSON.parse(fs.readFileSync(process.argv[2])), out = fs.openSync(process.argv[3], 'w');
for (const h of list) {
  if (h.vel) h.vel = Math.fround(h.vel);
  if (h.k) h.k = h.k.map(Math.fround);   // the plugin keeps knobs as 32-bit numbers
  const r = Z.render(h), n = Z.natural(h);
  fs.writeSync(out, Buffer.from(new Float64Array([r.length, Z.level(Z.render({ ...h, vel: 1 })), Z.patch({ ...h, k: null, shift: 0 }).L, Z.patch({ ...h, k: null, shift: 0 }).tune, ...n.k, ...n.x]).buffer));
  fs.writeSync(out, Buffer.from(r.buffer));
}
