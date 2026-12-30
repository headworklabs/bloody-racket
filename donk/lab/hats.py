import sys,ctypes;sys.path.insert(0,'../lab')
from an import *; import json,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
L=ctypes.CDLL('./libdonk.so'); st=lambda s:L.donk_hat_style(s)
N='crisp resonant tonal aliased phased glitch'.split()
by={i:[] for i in range(6)}
for s in range(1,100): by[st(s)].append(s)
fig,ax=plt.subplots(6,9,figsize=(20,15))
for i in range(6):
    F=[]
    for j,s in enumerate(by[i]):
        x=ren(5,s,53); f=feat(x); X=abs(np.fft.rfft(x))**2; fr=np.fft.rfftfreq(len(x),1/44100); f['air']=100*X[fr>8000].sum()/X.sum(); f['low']=100*X[fr<1500].sum()/X.sum(); F.append(f)
        if j<9:
            y=np.pad(x,(200,9000))[:9000]; a=ax[i,j]; a.specgram(y,NFFT=256,Fs=44100,noverlap=224,vmin=-130,vmax=-40,cmap='magma'); a.set_title(f'{N[i]} {s}',fontsize=9); a.set_xticks([])
    q=lambda k:' '.join('%.0f'%v for v in np.percentile([f[k] for f in F],[0,50,100]))
    print(N[i],len(F),'t20',q('t20'),'| ms',q('ms'),'| cent',q('cent'),'| crest',q('crest'),'| air%',q('air'),'| low%',q('low'))
plt.tight_layout(); plt.savefig('../lab/hats.png',dpi=60)
