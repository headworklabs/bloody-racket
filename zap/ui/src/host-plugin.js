// Inside the plugin: JUCE plays the sound, keeps the project and reads the MIDI.
function pluginHost() {
  const b = window.__JUCE__.backend, say = (t, o = {}) => b.emitEvent('zap', { t, ...o });
  let gotPresets = null;
  const h = {
    commit: (slot) => say('commit', { slot, json: JSON.stringify(S) }),
    store: () => say('store', { json: JSON.stringify(S) }),
    knob: (slot, i, v) => say('knob', { slot, i, v }),
    grab: (slot, i) => say('grab', { slot, i }),
    drop: (slot, i) => say('drop', { slot, i }),
    strike: (slot, vel) => say('strike', { slot, vel }),
    release: (slot) => say('release', { slot }),
    mode: (on) => say('mode', { on }),
    select: (slot) => say('select', { slot }),
    save: (slot, name) => say('save', { slot, name }),
    drag: (slot, name) => say('drag', { slot, name }),
    savePresets: (list) => say('savePresets', { json: JSON.stringify(list) }),
    presets: () => new Promise((r) => { gotPresets = r; say('presets'); setTimeout(() => r(null), 800); }),
    start: () => say('ready'),
  };
  b.addEventListener('zap', (m) => {
    if (m.t === 'init') { boot(m.json ? JSON.parse(m.json) : null, m.presets ? JSON.parse(m.presets) : []); overlay(m); return; }
    if (!S) return;
    if (m.t === 'hit') heard.hit(m.slot, m.vel);
    else if (m.t === 'off') heard.off(m.slot);
    else if (m.t === 'param') heard.param(m.slot, m.i, m.v);
    else if (m.t === 'mode') heard.mode(m.on);
    else if (m.t === 'select') heard.select(m.slot);
    else if (m.t === 'presets') { const list = JSON.parse(m.json || '[]'); if (gotPresets) { gotPresets(list); gotPresets = null; } else heard.presets(list); }
  });
  // The controls the project really has win over the ones in the saved picture of the page.
  const overlay = (m) => {
    m.knobs.forEach((k, slot) => k.forEach((v, i) => take(S.eng[slot], i, v)));
    S.multi = m.multi; S.sel = m.sel; draw(); say('shown', { agent: navigator.userAgent });
  };
  // Clicking must not steal the space bar and shortcuts from the DAW.
  addEventListener('pointerup', () => { if (!ui.classList.contains('keys')) { if (document.activeElement) document.activeElement.blur(); say('focus'); } });
  addEventListener('keydown', (ev) => { if (ev.key === 'F5' || ((ev.ctrlKey || ev.metaKey) && /^[rpfsou+\-=0]$/i.test(ev.key))) ev.preventDefault(); });
  return h;
}
