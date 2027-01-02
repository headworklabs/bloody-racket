// Makes sounds away from the page, so that nothing you touch ever waits for one. The page starts a few of these.
importScripts('engine.js');
const data = {};
onmessage = ({ data: m }) => {
  if (m.sample) { data[m.sample] = m.data; return; }
  try { const o = PINCH.make(m.h, data[m.smp], m.start, m.opt); postMessage({ n: m.n, o }, [o.L, o.R, ...(o.wet || [])].map((x) => x.buffer)); } catch (e) { postMessage({ n: m.n, fail: String(e) }); }
};
postMessage({ ready: 1 });
