/** Fills the plugin window, whatever size the DAW gives it. */
function fitWindow() {
  scale = Math.min(innerWidth / 660, innerHeight / 760);
  $('stage').style.transform = 'scale(' + scale + ') translateX(-50%)';
}
async function launch(makeHost, fit) {
  fit(); addEventListener('resize', fit);
  try { synth = makeEngine((await WebAssembly.instantiate(WASM, {})).instance.exports); } catch (e) { text($('about'), 'The sound engine did not load'); throw e; }
  for (const p of FACTORY) p[4] = natural({ kind: p[0], style: p[1], seed: p[2], note: p[3], muts: [] });
  wire(WASM);
  host = makeHost();
  host.start();
  if (document.fonts) document.fonts.ready.then(() => { if (S) draw(); });
}
