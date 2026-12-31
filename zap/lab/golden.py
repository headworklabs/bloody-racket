"""Every sound James has heard must come out exactly as it did when the plugin first shipped, to the last bit of a 24-bit file.

    python3 golden.py ENGINE [save]        "save" is only for adding sounds. It never replaces one that is there.
"""
import hashlib, json, pathlib, sys
import numpy as np, zapped
here = pathlib.Path(__file__).parent; L = zapped.load(sys.argv[1]); f = here / 'golden.json'; was = json.loads(f.read_text()) if f.exists() else {}
heard = [dict(e=e, t=t, s=s, v=v, k=k, m=[]) for e, t, s, v, k in json.loads((here / 'heard.json').read_text())]
todo = heard + [{**h, 'k': None, 'm': [[77, .5], [901, .8]]} for h in heard[::4]] + [{**h, 'vel': .5, 'shift': 7} for h in heard[1::4]]
now = {}
for h in todo:
    y = np.round(zapped.hit(L, h).astype(float) * 8388607).astype('<i4')
    now['-'.join(map(str, [h['e'], h['t'], h['s'], h['v']])) + ('k' if h['k'] else '') + ('-mut' if h['m'] else '') + ('-soft' if 'vel' in h else '')] = hashlib.sha256(y.tobytes()).hexdigest()[:24]
if 'save' in sys.argv: f.write_text(json.dumps({**now, **was}, indent=0) + '\n'); print('saved', len(now))
else:
    bad = [k for k in was if was[k] != now.get(k)]; print(len(was) - len(bad), 'of', len(was), 'identical', bad[:20]); sys.exit(bool(bad))
