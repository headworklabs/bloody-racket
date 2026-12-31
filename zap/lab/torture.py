"""Throws a very large number of random sounds at the engine, looking for anything broken.

    python3 torture.py ENGINE [SECONDS]

First it plays short bursts through the live rack: every type, version, rate, key and strength, with mutations and knobs at
their extremes, struck again and let go at any moment. Then it listens to whole sounds for silence, blow-ups, endless tails
and slow starts. The seed is fixed, so a failure can be repeated.
"""
import collections, random, sys, time
import numpy as np, zapped
L = zapped.load(sys.argv[1]); seconds = float(sys.argv[2]) if len(sys.argv) > 2 else 30; R = random.Random(20261231); bad = collections.defaultdict(list)
def what(): return dict(v=R.randint(1, 4), e=R.randrange(6), t=R.randrange(5), s=R.choice([R.randint(1, 9999), R.randint(0, 2 ** 32 - 1)]))
def muts(most): return [[R.randint(1, 99999), R.choice([.05, .2, .6, 1])] for _ in range(R.randrange(most + 1))]
def knobs(): return R.choice([None, [R.random() for _ in range(8)], [R.randint(0, 1) for _ in range(8)]])
trap = lambda: (L.blood_last_trap_msg() or b'').decode()[:90]
t0 = time.time(); struck = 0
while time.time() - t0 < seconds / 2:
    sr = R.choice([22050, 44100, 48000, 88200, 96000, 176400, 192000]); rack = L.zap_rack_open(sr); out = np.zeros(4096, np.float32); tables = {}
    for _ in range(60):
        h = {**what(), 'm': muts(30), 'k': knobs()}; slot = R.randrange(6); m, mp, mn = zapped.floats(zapped.muts(h)); k, kp, kn = zapped.floats(h['k'] or [])
        table = zapped.table(L, h, sr, 11, 1) if R.random() < .1 else np.ones(80, np.float32)
        if L.zap_rack_strike(rack, slot, h['v'], h['e'], h['t'], h['s'], R.uniform(-80, 80), mp, mn, kp, kn, R.random(), R.uniform(0, 2000), R.randrange(2), table.ctypes.data, 80) == 0: bad['refused: ' + trap()].append((sr, h)); rack = L.zap_rack_open(sr)
        struck += 1
        for _ in range(R.randrange(6)):
            n = R.choice([1, 7, 64, 441, 2048]); s = R.randrange(6); out[:n] = 0; L.zap_rack_render(rack, s, R.random(), R.random(), out.ctypes.data, n)
            if not np.isfinite(out[:n]).all() or np.abs(out[:n]).max() > 40: bad['blows up live'].append((sr, h))
            if R.random() < .1: L.zap_rack_release(rack, s, R.uniform(0, 1000))
        if trap(): bad['trap: ' + trap()].append((sr, h)); break
    L.zap_rack_quiet(rack); L.zap_rack_close(rack)
t0 = time.time(); heard = late = 0
while time.time() - t0 < seconds / 2:
    h = {**what(), 'm': muts(R.choice([0, 0, 2, 30])), 'k': knobs() if R.random() < .3 else None}; sr = R.choice([44100, 48000, 96000]); y = np.abs(zapped.hit(L, h, sr)); heard += 1
    if not len(y): bad['refused: ' + trap()].append(h); continue
    if not np.isfinite(y).all(): bad['not a number'].append(h)
    elif y.max() < .5: bad['silent'].append(h)
    elif y.max() > .9: bad['too loud'].append(h)
    elif len(y) > sr * 1.3: bad['never ends'].append(h)
    elif h['k'] is None and h['e'] != 5 and h['e'] != 1 and np.argmax(y > .1) > sr * .02: late += 1
print(f'{struck} live strikes, {heard} whole sounds, {late} that start late')
for w, e in bad.items(): print('FAIL ', len(e), w, e[:3])
if late > heard * .01: print('FAIL  too many slow starts'); bad['slow'] = [1]
print('FAILED' if bad else 'All good'); sys.exit(bool(bad))
