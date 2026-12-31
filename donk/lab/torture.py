"""Throws a very large number of random hits at the engine, looking for anything broken.

    python3 torture.py ENGINE [SECONDS]        ENGINE is donk-engine.so or donk-engine.dll

First it hunts for anything the engine refuses to play: every type, style, note and sample rate, with mutations
and knobs at their extremes. Then it listens to whole hits for silence, blow-ups, endless tails and slow starts.
The seed is fixed, so a failure can be repeated. Needs nothing but Python.
"""
import array, collections, ctypes, math, os, random, sys, time
L = ctypes.CDLL(os.path.abspath(sys.argv[1])); seconds = float(sys.argv[2]) if len(sys.argv) > 2 else 30
f, u, z, P = ctypes.c_float, ctypes.c_uint32, ctypes.c_size_t, ctypes.c_void_p
L.donk_grown_hit.argtypes = [u, u, u, f, P, z, P, z, f, f, P, z]; L.donk_grown_hit.restype = u
L.blood_last_trap_msg.restype = ctypes.c_char_p
NAMES = ['Donk', 'Tom', 'Perc', 'Snare', 'Metal', 'Hat', 'Kick']; STYLES = [5, 5, 6, 6, 5, 0, 5]; NOTE = [41, 41, 53, 53, 53, 53, 29]
SIZE = 44100 * 20; out = (f * SIZE)(); R = random.Random(20261231)
def hit(k, st, s, note, m, kn, sr, n=SIZE):
    return L.donk_grown_hit(k, st, s, note, (f * len(m))(*m), len(m), (f * len(kn))(*kn), len(kn), sr, 1, out, n)
def muts(most): return [v for _ in range(R.randrange(most + 1)) for v in (R.randint(1, 99999), R.choice([.05, .2, .6, 1]))]
def what(): k = R.randrange(7); return k, R.choice(list(range(STYLES[k])) + [9]), R.randint(1, 9999)
bad = collections.defaultdict(list)
t = time.time(); tried = 0
while time.time() - t < seconds / 2:
    k, st, s = what(); m = muts(20); note = R.randint(-20, 140); kn = R.choice([[], [R.random() for _ in range(8)], [R.randint(0, 1) for _ in range(8)]]); sr = R.choice([22050, 44100, 48000, 88200, 96000, 176400, 192000])
    tried += 1
    if hit(k, st, s, note, m, kn, sr, 64) == 0: bad['refused: ' + (L.blood_last_trap_msg() or b'').decode()[:90]].append((NAMES[k], st, s, note, len(m) // 2, sr))
t = time.time(); heard = odd = 0
while time.time() - t < seconds / 2:
    k, st, s = what(); m = muts(R.choice([0, 0, 2, 20])); kn = [R.random() for _ in range(8)] if R.random() < .3 else []
    n = hit(k, st, s, NOTE[k] + (R.randint(-12, 24) if kn else 0), m, kn, 44100); a = array.array('f', bytes(out)[:n * 4]) if n < 44100 else out[:n]
    heard += 1; top = max(map(abs, a), default=0); tag = (NAMES[k], st, s, len(m) // 2, bool(kn))
    if not math.isfinite(top) or not math.isfinite(sum(a)): bad['not a number'].append(tag)
    elif top < .02: bad['silent'].append(tag)
    elif top > 60: bad['blows up'].append(tag)
    elif n >= SIZE: bad['never ends'].append(tag)
    elif not kn and next(i for i, x in enumerate(a) if abs(x) > .3 * top) > 44100 * .06: odd += 1
print(f'{tried} inputs, {heard} hits heard, {odd} that swell in rather than strike')
for w, e in bad.items(): print('FAIL ', len(e), w, e[:3])
if odd > heard * .01: print('FAIL  too many slow starts'); bad['slow'] = [1]
print('FAILED' if bad else 'All good'); sys.exit(bool(bad))
