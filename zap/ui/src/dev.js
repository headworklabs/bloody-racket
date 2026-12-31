// The test strip: a keyboard, a beat and a delay, outside the plugin's window.
function fitPage() {
  scale = Math.min(1, document.documentElement.clientWidth / 660);
  $('stage').style.transform = 'scale(' + scale + ') translateX(-50%)';
  $('rig').style.width = 660 * scale + 'px'; $('rig').style.height = 760 * scale + 'px';
}
{
  const slotOf = (n) => S.multi ? (n < 6 ? n : -1) : S.sel;
  const down = (n, vel) => { const i = slotOf(n); if (i < 0) return; host.strike(i, vel, S.multi ? 0 : n); heard.hit(i, vel); };
  const up = (n) => { const i = slotOf(n); if (i < 0) return; host.release(i); heard.off(i); };
  const whites = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17], blacks = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6, 13: 8, 15: 9 };
  const name = (n) => NOTES[n % 12] + (3 + Math.floor(n / 12)), w = 100 / whites.length;
  $('keys').innerHTML = whites.map((n) => '<button data-n="' + n + '">' + (n % 12 ? '' : name(n)) + '</button>').join('')
    + Object.entries(blacks).map(([n, x]) => '<button class="black" data-n="' + n + '" style="left:' + (x * w - w * 0.3) + '%;width:' + w * 0.6 + '%"></button>').join('');
  for (const b of $('keys').children) b.setAttribute('aria-label', name(+b.dataset.n));
  const light = (n, on) => { const b = $('keys').querySelector('[data-n="' + n + '"]'); if (b) b.classList.toggle('down', on); };
  $('keys').onpointerdown = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const n = +b.dataset.n, r = b.getBoundingClientRect(); down(n, clamp(0.35 + (ev.clientY - r.top) / r.height * 0.8, 0.3, 1)); light(n, true);
    const end = () => { b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); light(n, false); up(n); };
    try { b.setPointerCapture(ev.pointerId); } catch { /* gone */ }
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  };
  $('keys').onkeydown = (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.n && !ev.repeat) { ev.preventDefault(); down(+ev.target.dataset.n, 1); } };
  $('keys').onkeyup = (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.n) up(+ev.target.dataset.n); };
  const row = 'awsedftgyhujkolp;', held = {};
  addEventListener('keydown', (ev) => { if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return; const n = row.indexOf(ev.key.toLowerCase()); if (n >= 0) { held[n] = 1; down(n, ev.shiftKey ? 0.55 : 1); light(n, true); } });
  addEventListener('keyup', (ev) => { const n = row.indexOf(ev.key.toLowerCase()); if (n >= 0 && held[n]) { delete held[n]; light(n, false); if (!Object.keys(held).length) up(n); } });

  // Zap, Zip, Laser, Chirp, Beep, Arp. A gated engine lets go after one step.
  const beat = ['......x.......x.', '...............x', '........x.......', '..x..x....x..x..', 'x.....x...x.....', '............x...'];
  let on = false, step = 0, next = 0, timer;
  const tick = () => {
    const T = 60 / 130 / 4;
    while (next < host.time() + 0.13) {
      beat.forEach((r, i) => {
        if (r[step] !== 'x') return;
        const vel = step % 4 ? 0.85 : 1; host.strike(i, vel, 0, next); host.release(i, next + T);
        setTimeout(() => { if (on) heard.hit(i, vel); }, Math.max(0, (next - host.time()) * 1000));
      });
      next += T; step = (step + 1) % 16;
    }
  };
  $('beat').onclick = () => { on = !on; $('beat').setAttribute('aria-pressed', on); $('beat').textContent = on ? 'Stop' : 'Play a beat'; clearInterval(timer); if (on) { step = 0; next = host.time() + 0.08; tick(); timer = setInterval(tick, 30); } };
  let echo = false; $('delay').onclick = () => { echo = !echo; $('delay').setAttribute('aria-pressed', echo); host.echo(echo); };
}
launch(webHost, fitPage);
