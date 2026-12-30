import sys;sys.path.insert(0,'../lab')
from an import *; import json
from scipy.signal import stft
notes=[[41,41,44,36,46,48],[41,36,44,41,48,39],[53,56,60,53,51,58],[53,56,53,60,58,53],[53,53,56,53,53,60]]
lim=[(45,150),(120,330),(25,160),(38,85),(28,600)]
out=[]
for k in range(5):
    cand=[]
    for s in range(1,61):
        x=ren(k,s,notes[k][0]); f=feat(x)
        if not(lim[k][0]<=f['t20']<=lim[k][1]): continue
        y=np.pad(x,(0,22050))[:22050]
        S=abs(stft(y,44100,nperseg=1024,noverlap=512)[2]); b=np.geomspace(2,512,17).astype(int)
        v=np.log(np.array([S[b[i]:b[i+1]+1].mean(0) for i in range(16)])+1e-4).ravel()
        cand.append((s,v,f))
    # farthest-point pick so the six are as unlike each other as possible; metals want both short and long
    V=np.array([c[1] for c in cand]); i=np.argmin(((V-V.mean(0))**2).sum(1)); sel=[i]
    while len(sel)<6:
        d=np.min([((V-V[j])**2).sum(1) for j in sel],0); q=d.copy(); lim_=np.quantile(d,.9); sel.append(int(np.where(d>=lim_)[0][np.argmin(d[d>=lim_])]))
    for n,j in enumerate(sel): out.append([k,cand[j][0],notes[k][n]]); print(k,cand[j][0],notes[k][n],{a:round(b) for a,b in cand[j][2].items() if a!='dc'})
json.dump(out,open('../lab/batch.json','w')); print(json.dumps(out))
