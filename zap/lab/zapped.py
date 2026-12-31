"""The built engine, for the other scripts here."""
import ctypes, os
import numpy as np
f, u, z, P = ctypes.c_float, ctypes.c_uint32, ctypes.c_size_t, ctypes.c_void_p
ENGINES = ['Zap', 'Zip', 'Laser', 'Chirp', 'Beep', 'Arp']
def load(path):
    L = ctypes.CDLL(os.path.abspath(path))
    for name, res, args in [('zap_hit', u, [u, u, u, u, f, P, z, P, z, f, f, f, u, P, z]), ('zap_measure', u, [u, u, u, u, P, z, P, z, f, u, u, P, z]), ('zap_natural', u, [u, u, u, u, P, z, P, z]),
                            ('zap_rack_open', ctypes.c_uint64, [f]), ('zap_rack_close', None, [ctypes.c_uint64]), ('zap_rack_quiet', None, [ctypes.c_uint64]), ('zap_rack_release', None, [ctypes.c_uint64, u, f]),
                            ('zap_rack_render', u, [ctypes.c_uint64, u, f, f, P, z]), ('zap_rack_strike', u, [ctypes.c_uint64, u, u, u, u, u, f, P, z, P, z, f, f, u, P, z])]:
        g = getattr(L, name); g.restype, g.argtypes = res, args
    L.blood_last_trap_msg.restype = ctypes.c_char_p
    return L
def floats(x): a = np.asarray(x, np.float32); return a, a.ctypes.data, len(a)
def muts(h): return [v for m in h.get('m') or [] for v in m]
def hit(L, h, sr=44100, tail=0, gate=0, room=44100 * 6, buf={}):
    out = buf.setdefault(room, np.zeros(room, np.float32)); m, mp, mn = floats(muts(h)); k, kp, kn = floats(h.get('k') or [])
    n = L.zap_hit(h['v'], h['e'], h['t'], h['s'], h.get('shift', 0), mp, mn, kp, kn, sr, h.get('vel', 1), tail, gate, out.ctypes.data, room)
    return out[:n].copy()
def natural(L, h):
    out = np.zeros(18); m, mp, mn = floats(muts(h)); L.zap_natural(h['v'], h['e'], h['t'], h['s'], mp, mn, out.ctypes.data, 18); return out
def table(L, h, sr=44100, first=0, count=20):
    out = np.ones(80, np.float32); m, mp, mn = floats(muts(h)); k, kp, kn = floats(h.get('k') or []); L.zap_measure(h['v'], h['e'], h['t'], h['s'], mp, mn, kp, kn, sr, first, count, out.ctypes.data, 80); return out
