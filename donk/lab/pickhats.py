import sys,ctypes;sys.path.insert(0,'../lab')
from an import *; import json
L=ctypes.CDLL('./libdonk.so'); N='crisp resonant tonal aliased phased glitch'.split(); by={i:[] for i in range(6)}
for s in range(1,140):
    x=ren(5,s,53); f=feat(x)
    if f['t20']<=330: by[L.donk_hat_style(s)].append((s,x,f))
out=[]; notes=[53,56,60]
from scipy.signal import stft
for i in range(6):
    V=[]
    for s,x,f in by[i]:
        y=np.pad(x,(0,13230))[:13230]; S=abs(stft(y,44100,nperseg=512,noverlap=256)[2]); b=np.geomspace(12,256,17).astype(int)
        V.append(np.log(np.array([S[b[j]:b[j+1]+1].mean(0) for j in range(16)])+1e-4).ravel())
    V=np.array(V); sel=[int(np.argmin(((V-V.mean(0))**2).sum(1)))]
    while len(sel)<3:
        d=np.min([((V-V[j])**2).sum(1) for j in sel],0); q=np.quantile(d,.88); sel.append(int(np.where(d>=q)[0][np.argmin(d[d>=q])]))
    for n,j in enumerate(sel):
        s,x,f=by[i][j]; out.append([5,s,notes[n]]); print(N[i],s,{a:round(float(b)) for a,b in f.items() if a!='dc'})
json.dump(out,open('../lab/batch2.json','w'))
