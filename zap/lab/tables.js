// Writes engine/recipes.blood from ui/src/engine.js, so the two can never disagree about a number.
//   node lab/tables.js > engine/recipes.blood
//   node lab/tables.js dials > plugin/src/Dials.h     the knobs' names and ranges, for the DAW's automation lanes
const fs = require('fs'), src = fs.readFileSync(__dirname + '/../ui/src/engine.js', 'utf8');
const cut = src.replace('return { SR, ENGINES,', 'return { V2, V3, V4, SETS, SR, ENGINES,').replace(/if \(typeof module[\s\S]*$/, '') + '\nreturn ZAP;';
const Z = new Function(cut)(), f = (v) => { const s = String(v).replace(/^(-?)\./, '$10.'); return /[.e]/.test(s) ? s : s + '.0' };
const PAIRS = ['d', 'shot', 'fall'], NUMS = ['oct', 'floor', 'ramp', 'ring', 'pat'], SKIP = ['style'], seen = new Set();
const traits = (o) => {
  const out = [];
  for (const [k, v] of Object.entries(o)) {
    if (SKIP.includes(k) || v === 0) continue;
    if (PAIRS.includes(k)) out.push(`${k}: true`, `${k}_lo: ${f(v[0])}`, `${k}_hi: ${f(v[1])}`);
    else if (NUMS.includes(k)) out.push(`${k}: ${k === 'pat' ? v : f(v)}`);
    else { seen.add(k); out.push(`${k}: true`) }
  }
  return out.length ? `Traits { ${out.join(', ')} }` : 'Traits {}';
};
const row = (R, o) => `Recipe { r: [${R.flat().map(f).join(', ')}], o: ${traits(o)} }`;
const L = []; const p = (s) => L.push(s), arms = [];
for (let e = 0; e < 6; e++) for (let t = 0; t < 5; t++) {
  const [name, R, o] = Z.ENGINES[e].types[t], key = e + '-' + t;
  for (const [v, T] of [[4, Z.V4], [3, Z.V3], [2, Z.V2], [1, null]]) {
    const n = T ? T[key] : { R, o, alt: [] }; if (!n) continue;
    const fn = `${Z.ENGINES[e].name}_${name}_v${v}`.toLowerCase();
    arms.push([e, t, v, fn]);
    p(`\npriv fn ${fn}(die: f64) -> Recipe {`);
    if (n.alt.length) {
      p('    let left = die');
      for (const [w, r2, o2] of n.alt) { p(`    if left < ${f(w)} { return ${row(n.R.map((x, i) => r2[i] || x), { ...n.o, ...o2 })} }`); p(`    left -= ${f(w)}`) }
    }
    p(`    ${row(n.R, n.o)}`); p('}');
  }
}
if (process.argv[2] === 'dials') {
  // Arp's seventh knob is Rise on everything rolled today. Only the first two versions had Fizz there.
  const name = (e, i, k) => (e === 5 && i === 6 ? 'Rise' : k.name), unit = { note: 'note', oct: 'oct', ms: 'ms', hz: 'Hz', st: 'st', curve: 'curve', n: '', '%': '%' };
  console.log(`// Written by lab/tables.js from ui/src/engine.js: change it there.
#pragma once

struct Dial { const char* name; const char* unit; float lo, hi; int kind; };   // kind: 0 even, 1 by ear, 2 whole numbers

inline constexpr const char* engineNames[6] { ${Z.ENGINES.map((e) => `"${e.name}"`).join(', ')} };
inline constexpr Dial dialsOf[6][8] {
${Z.ENGINES.map((e, x) => '    { ' + e.knobs.map((k, i) => `{ "${name(x, i, k)}", "${unit[k.unit]}", ${f(k.lo)}f, ${f(k.hi)}f, ${{ lin: 0, log: 1, int: 2 }[k.kind]} }`).join(', ') + ' },').join('\n')}
};`);
  process.exit();
}
const flags = [...seen].sort();
console.log(`/// What each Type of each engine is made of. Written by lab/tables.js from ui/src/engine.js: change it there.
/// A recipe is never edited once anyone has heard it. A new idea gets a new version, so old sounds stay as they were.
namespace zap

/// The parts a Type can switch on.
@derive(Copy)
pub struct Traits {
${flags.map((k) => `    pub ${k}: bool = false`).join('\n')}
${PAIRS.map((k) => `    pub ${k}: bool = false\n    pub ${k}_lo: f64 = 0.0\n    pub ${k}_hi: f64 = 0.0`).join('\n')}
    pub oct: f64 = 0.0
    pub floor: f64 = 0.0
    pub ramp: f64 = 0.0
    pub ring: f64 = 0.0
    pub pat: u32 = 0u32
}

/// \`r\` holds the lowest and highest place a roll may put each of the eight knobs, in real units.
@derive(Copy)
pub struct Recipe {
    pub r: [f64; 16]
    pub o: Traits
}
${L.join('\n')}

/// The recipe for version \`v\` of a Type, or the newest one before it. \`die\` picks between its alternatives.
pub fn recipe_for(v: u32, e: u32, t: u32, die: f64) -> Recipe {
    let at = e * 10u32 + t
${arms.map(([e, t, v, fn]) => `    if at == ${e * 10 + t}u32${v > 1 ? ` && v >= ${v}u32` : ''} { return ${fn}(die) }`).join('\n')}
    zap_pew_v1(die)
}

/// Lowest and highest value of each knob, two by two, then its kind: 0 even, 1 by ear, 2 whole numbers.
pub fn dials_of(e: u32) -> [f64; 24] {
${Z.ENGINES.map((e, i) => `    ${i < 5 ? `if e == ${i}u32 { return ` : ''}[${e.knobs.map((k) => [f(k.lo), f(k.hi), { lin: '0.0', log: '1.0', int: '2.0' }[k.kind]].join(', ')).join(', ')}]${i < 5 ? ' }' : ''}`).join('\n')}
}`);
