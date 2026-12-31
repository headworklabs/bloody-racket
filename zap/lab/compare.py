"""Checks the plugin's engine against the page's, which is where every sound was first made and voted on.

    python3 compare.py ENGINE [EXTRA]       ENGINE is zap-engine.so or .dll

It plays every sound James has heard, those sounds mutated, then EXTRA random ones with odd knobs, notes and strengths.
What is left after taking one from the other must be 60 dB below the sound, and the knobs, note and loudness must match.
A few sounds sit on a knife edge: a leap of exactly three semitones, or a held sample that lands exactly between two. There
the last digit of a sum decides which way it goes, so the waves drift apart while the ear hears the same thing. Those must
match in what the ear goes by instead: how strong each pitch is, moment by moment.
Needs node and numpy.
"""
import json, pathlib, random, subprocess, sys, tempfile
import numpy as np, zapped
here = pathlib.Path(__file__).parent; L = zapped.load(sys.argv[1]); extra = int(sys.argv[2]) if len(sys.argv) > 2 else 600; R = random.Random(20261231)
heard = [dict(e=e, t=t, s=s, v=v, k=k, m=[]) for e, t, s, v, k in json.loads((here / 'heard.json').read_text())]
todo = heard + [{**h, 'k': None, 'm': [[77, .5], [901, .8]]} for h in heard[::4]]
sure = len(todo)
for i in range(extra):
    h = dict(v=R.randint(1, 4), e=R.randrange(6), t=R.randrange(5), s=R.randint(1, 9999), m=[[R.randint(1, 99999), R.randint(5, 100) / 100] for _ in range(R.choice([0, 0, 1, 3, 12]))], k=None)
    if R.random() < .4: h['k'] = [round(R.choice([R.random(), R.randint(0, 1)]), 4) for _ in range(8)]
    if R.random() < .4: h['shift'] = R.randint(-24, 24)
    if R.random() < .4: h['vel'] = R.choice([.15, .5, .8])
    todo.append(h)
with tempfile.TemporaryDirectory() as d:
    (pathlib.Path(d) / 'l').write_text(json.dumps(todo)); subprocess.run(['node', str(here / 'page.js'), d + '/l', d + '/o'], check=True); raw = (pathlib.Path(d) / 'o').read_bytes()
def ear(a, b):
    w = np.hanning(512); g = lambda y: np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(np.pad(y.astype(float), 512), 512)[::128] * w))
    bands = np.unique(np.geomspace(1, 257, 40).astype(int)); f = lambda y: np.sqrt(np.add.reduceat(g(y) ** 2, bands[:-1], axis=1)); p, q = f(a), f(b)
    return 20 * np.log10(np.sqrt(np.sum((p - q) ** 2) / np.sum(q ** 2)) + 1e-12)
at = 0; rows = []
for i, h in enumerate(todo):
    head = np.frombuffer(raw, np.float64, 20, at); n = int(head[0]); page = np.frombuffer(raw, np.float32, n, at + 160); at += 160 + n * 4
    got = zapped.hit(L, h); nat = zapped.natural(L, h)
    off = max(np.abs(nat[:16] - head[4:]).max(), abs(nat[16] - head[2]), abs(nat[17] - head[3]))
    if len(got) != n: rows.append((99, off, 9, i, 0)); continue
    left = 20 * np.log10(np.sqrt(np.mean((got.astype(float) - page) ** 2)) / np.sqrt(np.mean(page.astype(float) ** 2)) + 1e-12)
    lev = zapped.table(L, h, first=11, count=1)[47] if not h.get('shift') else head[1]
    rows.append((left, off, abs(20 * np.log10(lev / head[1])), i, ear(got, page) if left > -60 else -99))
for name, part in (('heard', rows[:sure]), ('others', rows[sure:])):
    if part: a = np.array(part); print(f'{name}: {len(a)} sounds, left over median {np.median(a[:,0]):.0f} dB, worst {a[:,0].max():.0f} dB; knobs out by {a[:,1].max():.1e}; loudness out by {a[:,2].max():.2f} dB')
edge = [r for r in rows if r[0] > -60]; print(f'{len(edge)} on a knife edge, by ear out by {max((r[4] for r in edge), default=-99):.0f} dB at worst')
bad = [r for r in rows if r[4] > -15 or r[1] > 1e-6 or r[2] > (.05 if r[0] < -60 else .5)]
for r in sorted(bad, reverse=True)[:25]: print('  ', f'{r[0]:.0f} dB, by ear {r[4]:.0f} dB, {r[1]:.1e} {r[2]:.2f}', json.dumps(todo[r[3]]))
print(f'FAILED: {len(bad)}' if bad else 'All good'); sys.exit(bool(bad))
