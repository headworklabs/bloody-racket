// The test strip: a keyboard and a beat, outside the plugin's window.
function fitPage() {
  scale = Math.min(1, document.documentElement.clientWidth / 660);
  $('stage').style.transform = 'scale(' + scale + ') translateX(-50%)';
  $('rig').style.width = 660 * scale + 'px'; $('rig').style.height = 760 * scale + 'px';
}
const note = (n, vel) => {
  if (S.multi) { if (n < 7) { host.strike(n, vel); heard.hit(n, vel); } } else { host.strike(S.sel, vel, n); strike(vel); }
};
{
  const whites = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17], blacks = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6, 13: 8, 15: 9 };
  const name = (n) => NOTES[n % 12] + (3 + Math.floor(n / 12)), w = 100 / whites.length;
  $('keys').innerHTML = whites.map((n) => '<button data-n="' + n + '">' + (n % 12 ? '' : name(n)) + '</button>').join('')
    + Object.entries(blacks).map(([n, x]) => '<button class="black" data-n="' + n + '" style="left:' + (x * w - w * 0.3) + '%;width:' + w * 0.6 + '%"></button>').join('');
  for (const b of $('keys').children) b.setAttribute('aria-label', name(+b.dataset.n));
  const light = (n, on) => { const b = $('keys').querySelector('[data-n="' + n + '"]'); if (b) b.classList.toggle('down', on); };
  $('keys').onpointerdown = (ev) => { const b = ev.target.closest('button'); if (!b) return; const n = +b.dataset.n, r = b.getBoundingClientRect(); note(n, clamp(0.35 + (ev.clientY - r.top) / r.height * 0.8, 0.3, 1)); light(n, true); setTimeout(() => light(n, false), 140); };
  $('keys').onkeydown = (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.n) { ev.preventDefault(); note(+ev.target.dataset.n, 1); } };
  const row = 'awsedftgyhujkolp;'; 
  addEventListener('keydown', (ev) => { if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return; const n = row.indexOf(ev.key.toLowerCase()); if (n >= 0) { note(n, ev.shiftKey ? 0.55 : 1); light(n, true); } });
  addEventListener('keyup', (ev) => { const n = row.indexOf(ev.key.toLowerCase()); if (n >= 0) light(n, false); });

  // Kick, Tom, Donk, Snare, Perc, Metal, Hat.
  const beat = ['x.....x...x.....', '.............x.x', '..x..x..x..x..x.', '....x.......x..x', '...x...x.x....x.', '..x...x...x...x.', 'x.xxx.xxx.xxx.xx'];
  const riff = { 1: { 13: 3 }, 2: { 5: 3, 11: -2, 14: 7 } };
  let on = false, step = 0, next = 0, timer;
  const tick = () => {
    const T = 60 / 130 / 4;
    while (next < host.time() + 0.12) {
      beat.forEach((r, i) => {
        if (r[step] !== 'x') return;
        const vel = i === 6 ? [1, 0.6, 0.9, 0.7][step % 4] : step % 4 ? 0.9 : 1;
        host.strike(i, vel, (riff[i] || {})[step] || 0, next);
        setTimeout(() => { if (on) heard.hit(i, vel); }, Math.max(0, (next - host.time()) * 1000));
      });
      next += T * (step % 2 ? 0.94 : 1.06); step = (step + 1) % 16;
    }
  };
  $('beat').onclick = () => { on = !on; $('beat').setAttribute('aria-pressed', on); $('beat').textContent = on ? 'Stop' : 'Play a beat'; clearInterval(timer); if (on) { step = 0; next = host.time() + 0.06; tick(); timer = setInterval(tick, 30); } };
}
launch(webHost, fitPage);
