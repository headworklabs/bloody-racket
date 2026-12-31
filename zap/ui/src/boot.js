/** Fills the plugin window, whatever size the DAW gives it. */
function fitWindow() {
  scale = Math.min(innerWidth / 660, innerHeight / 760);
  $('stage').style.transform = 'scale(' + scale + ') translateX(-50%)';
}
function launch(makeHost, fit) {
  fit(); addEventListener('resize', fit);
  host = makeHost();
  host.start();
  if (document.fonts) document.fonts.ready.then(() => { if (S) draw(); });
}
