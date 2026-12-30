import sys;sys.path.insert(0,'../lab')
from styles import *; import json
notes=[0,3,7,-5]; out=[]
for k in N:
    for st in range(5):
        want=2 if k in(6,4) else 1; c=[]
        for s in range(1,25):
            x=rs(k,st,s,B[k]); f=feat(x); y=np.pad(x,(0,22050))[:22050]; w=np.abs(np.fft.rfft(y[:21504].reshape(-1,1024)*np.hanning(1024),axis=1)); b=np.geomspace(1,512,15).astype(int)
            c.append((s,np.log(np.array([w[:,b[i]:b[i+1]+1].mean(1) for i in range(14)])+1e-3).ravel()))
        V=np.array([v for _,v in c]); i=int(np.argmin(((V-V.mean(0))**2).sum(1))); sel=[i]
        if want==2: d=((V-V[i])**2).sum(1); sel.append(int(np.argsort(d)[-4]))
        for n,j in enumerate(sel): out.append([k,c[j][0],B[k]+(0 if k in(6,4) else notes[st%4]),st])
json.dump(out,open('../lab/batch3.json','w')); print(len(out),out)
