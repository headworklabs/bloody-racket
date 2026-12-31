"""How much of one processor core each kind of sound uses while it plays, and how long a hit takes to start.   python3 speed.py ENGINE [RATE]"""
import json, pathlib, sys, time
import numpy as np, zapped
L = zapped.load(sys.argv[1]); sr = float(sys.argv[2]) if len(sys.argv) > 2 else 48000; here = pathlib.Path(__file__).parent; B = 64
heard = [dict(e=e, t=t, s=s, v=v, k=k) for e, t, s, v, k in json.loads((here / 'heard.json').read_text())]; out = np.zeros(B, np.float32); all_ = {}
rack = L.zap_rack_open(sr); start = []; big = []
for h in heard:
    tb = zapped.table(L, h, sr, 11, 1); tb = np.tile(tb[44:48], 20).astype(np.float32); k, kp, kn = zapped.floats(h['k'] or zapped.natural(L, h)[:8]); best = 9
    for _ in range(3):
        t0 = time.perf_counter(); L.zap_rack_strike(rack, 0, h['v'], h['e'], h['t'], h['s'], 0, None, 0, kp, kn, 1, 0, 0, tb.ctypes.data, 80); t1 = time.perf_counter(); n = 0; top = 0
        while True:
            a = time.perf_counter(); live = L.zap_rack_render(rack, 0, 1, 1, out.ctypes.data, B); top = max(top, time.perf_counter() - a); n += 1
            if not live: break
        best = min(best, (time.perf_counter() - t1) / (n * B / sr))
    start.append(t1 - t0); all_.setdefault((h['e'], h['t']), []).append(best)
for (e, t), v in sorted(all_.items()): print(zapped.ENGINES[e], t, f'mean {100 * np.mean(v):.2f}%  worst {100 * max(v):.2f}%')
print(f'starting a sound: {1e6 * np.median(start):.0f} us, worst {1e6 * max(start):.0f} us')
