import sys;sys.path.insert(0,'../lab')
from an import *; import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt,warnings; warnings.filterwarnings('ignore')
N={6:'Sub Punch Electro Hard Broken',0:'Bounce Hollow Rubber Metallic Dirty',1:'Simmons Deep Ringmod Noisy Pair',2:'Block Ping Zap Ringmod Crushed',3:'Ping Rim Clap Noisy Twotone',4:'Trash Gong Ride Cowbell Shimmer'}
B={6:29,0:41,1:41,2:53,3:53,4:53}
def rs(k,st,s,n,f='/tmp/y.wav'): subprocess.run(['./donk.exe',str(k),str(st),str(s),str(n),'0','0',f],check=True); return sf.read(f)[0]
if __name__=='__main__':
    fig,ax=plt.subplots(6,10,figsize=(22,15))
    for r,k in enumerate(N):
        for st,nm in enumerate(N[k].split()):
            F=[]
            for s in range(1,13):
                x=rs(k,st,s,B[k]); f=feat(x); X=abs(np.fft.rfft(x))**2; fr=np.fft.rfftfreq(len(x),1/44100)
                for a,b in((0,60),(60,200),(200,2000),(2000,8000),(8000,22050)): f[f'{a}+']=100*X[(fr>=a)&(fr<b)].sum()/X.sum()
                F.append(f)
                if s<3:
                    L=22050 if k in(6,1,4) else 13230; y=np.pad(x,(200,L))[:L]; a=ax[r,st*2+s-1]; a.specgram(y,NFFT=512,Fs=44100,noverlap=448,vmin=-130,vmax=-38,cmap='magma'); a.set_yscale('symlog',linthresh=400); a.set_ylim(30,20000); a.set_title(f'{nm} {s}',fontsize=9); a.set_xticks([]); a.set_yticks([])
            m=lambda q:'%.0f'%np.median([f[q] for f in F])
            print(k,f'{nm:9}','t20 %s'%'/'.join('%.0f'%v for v in np.percentile([f['t20'] for f in F],[0,50,100])),'crest',m('crest'),'bands',[m(q) for q in('0+','60+','200+','2000+','8000+')])
    plt.tight_layout(); plt.savefig('../lab/styles.png',dpi=58)
