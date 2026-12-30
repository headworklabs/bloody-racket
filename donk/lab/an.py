import subprocess,numpy as np,sys,soundfile as sf,os
def ren(k,s,n,ms=0,ma=0,f='/tmp/x.wav'):
    subprocess.run(['./donk.exe',str(k),str(s),str(n),str(ms),str(ma),f],check=True); return sf.read(f)[0]
def feat(x,sr=44100):
    e=np.sqrt(np.convolve(x**2,np.ones(220)/220,'same')); p=e.argmax()
    db=20*np.log10(e/e.max()+1e-9); b=np.where(db[p:]<-20)[0]; t20=(b[0]/sr*1000 if len(b) else 999)
    on=np.argmax(abs(x)>.1)/sr*1000
    X=abs(np.fft.rfft(x*1,65536)); f=np.fft.rfftfreq(65536,1/sr); c=(X*f).sum()/X.sum()
    return dict(ms=len(x)/sr*1000,t20=t20,on=on,cent=c,crest=20*np.log10(1/np.sqrt(np.mean(x[:4410]**2))),dc=abs(x.mean()))
def strongest(x,lo,hi,sr=44100,a=.03,b=.25):
    y=x[int(a*sr):int(b*sr)]; y=y*np.hanning(len(y)); X=abs(np.fft.rfft(y,1<<18)); f=np.fft.rfftfreq(1<<18,1/sr); m=(f>lo)&(f<hi); return f[m][X[m].argmax()]
if __name__=='__main__':
    names=['Donk','Tom','Perc','Snare','Metal']; base=[41,41,53,53,53]
    for k in range(5):
        print(names[k])
        for s in range(1,17):
            x=ren(k,s,base[k]); assert np.isfinite(x).all()
            f=feat(x); t=440*2**((base[k]-69)/12)*(2 if k in(2,3) else 1)
            g=strongest(x,t*.7,t*1.45) if len(x)>4000 else 0
            print(s,' '.join(f'{a}={v:.0f}' if a!='dc' else f'dc={v:.4f}' for a,v in f.items()),f'cents={1200*np.log2(g/t):.0f}' if g and k<4 else '')
