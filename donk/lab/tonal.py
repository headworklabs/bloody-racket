import sys,ctypes;sys.path.insert(0,'../lab')
from an import *; import warnings; warnings.filterwarnings('ignore')
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
L=ctypes.CDLL('./libdonk.so'); kd=lambda s:L.donk_tonal_kind(s)
N=['Pitched-up','Rim','EQ clap','Resonator','Knock','Two-tone']; SR=44100
def rs(s,n=53,k=3,st=5): subprocess.run(['./donk.exe',str(k),str(st),str(s),str(n),'0','0','/tmp/y.wav'],check=True); return sf.read('/tmp/y.wav')[0]
def an2(x):
    x=np.pad(x,(0,max(0,SR//2-len(x))))
    e=np.sqrt(np.convolve(x**2,np.ones(220)/220,'same')); p=e.argmax(); db=20*np.log10(e/e.max()+1e-9)
    t=lambda d:np.where(db[p:]<d)[0][0]/44.1
    N_=1<<16; w=x[:int(.25*SR)]; X=abs(np.fft.rfft(w,N_))**2; f=np.fft.rfftfreq(N_,1/SR); bp=lambda a,b:100*X[(f>=a)&(f<b)].sum()/X[f>60].sum()
    y=x[int(.012*SR):int(.14*SR)]; Y=20*np.log10(abs(np.fft.rfft(y*np.hanning(len(y)),N_))+1e-9); m=(f>150)&(f<3000); i=np.argmax(Y*m-999*(~m)); fr=f[i]; loc=(f>fr/1.6)&(f<fr*1.6)
    b=(f>200)&(f<8000); hf=np.convolve(np.diff(x,2)**2,np.ones(220)/220,'same')**.5; h=20*np.log10(hf/hf.max()+1e-9); q=hf.argmax()
    return dict(t10=t(-10),t20=t(-20),f=fr,prom=Y[i]-np.median(Y[loc]),noise=np.where(h[q:]<-20)[0][0]/44.1,lo=bp(60,250),mid=bp(250,800),um=bp(800,2500),hi=bp(2500,8000),air=bp(8000,22050),flat=np.exp(np.log(X[b]+1e-12).mean())/X[b].mean())
if __name__=='__main__':
    by={i:[] for i in range(6)}
    for s in range(1,100): by[kd(s)].append(s)
    fig,ax=plt.subplots(6,9,figsize=(20,14))
    for i in range(6):
        R=[]
        for j,s in enumerate(by[i]):
            x=rs(s); R.append(an2(x))
            if j<9:
                y=np.pad(x,(200,9000))[:9000]; a=ax[i,j]; a.specgram(y,NFFT=512,Fs=SR,noverlap=460,vmin=-120,vmax=-38,cmap='magma'); a.set_ylim(0,9000); a.set_title(f'{N[i]} {s}',fontsize=9); a.set_xticks([])
        print(N[i].ljust(11),len(R),' '.join(k+' '+'/'.join('%.3g'%v for v in np.percentile([r[k] for r in R],[10,50,90])) for k in R[0]))
    for nm,k,st in(('old Ping',3,0),('Clap',3,2),('Two-tone',3,4)):
        R=[an2(rs(s,53,k,st)) for s in range(1,16)]; print(nm.ljust(11),' '.join(k+' %.3g'%np.median([r[k] for r in R]) for k in R[0]))
    plt.tight_layout(); plt.savefig('../lab/tonal.png',dpi=58)
