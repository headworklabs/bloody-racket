"""Makes Pinch Lab's ten test sounds. Speech is CMU Flite through ffmpeg; the rest is synthesised here, so nothing needs clearing."""
import numpy as np, subprocess, wave, pathlib
from scipy.signal import butter, sosfilt, lfilter, resample_poly
SR=44100; out=pathlib.Path(__file__).parent/'samples'; R=np.random.default_rng(7)
T=lambda s:np.arange(int(s*SR))/SR
def filt(x,f,k='low',o=2): return sosfilt(butter(o,f,k,fs=SR,output='sos'),x)
def env(t,a,d): return np.minimum(1,t/a)*np.exp(-t/d)
def saw(f): # band-limited enough: 4x oversampled
    p=np.cumsum(np.repeat(f,4))/(SR*4); return resample_poly(2*(p%1)-1,1,4)[:len(f)]
def reson(x,f,bw,g):
    r=np.exp(-np.pi*bw/SR); return g*lfilter([1-r],[1,-2*r*np.cos(2*np.pi*f/SR),r*r],x)
def room(x,s=.5,mix=.25):
    n=int(s*SR); ir=R.normal(size=n)*np.exp(-np.arange(n)/SR/(s/5)); ir=filt(ir,5000); y=np.convolve(np.pad(x,(0,n)),ir)[:len(x)+n]; y/=np.abs(y).max()+1e-9
    return np.pad(x,(0,n))/np.abs(x).max()*(1-mix)+y*mix
def save(n,x):
    x=filt(np.asarray(x,float),30,'high'); x=x/np.abs(x).max()*.89; k=min(len(x),int(.02*SR)); x[-k:]*=np.linspace(1,0,k); i=min(len(x),40); x[:i]*=np.linspace(0,1,i)
    with wave.open(str(out/(n+'.wav')),'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
    print(n,round(len(x)/SR,2))
def say(text,voice):
    r=subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i',f"flite=text='{text}':voice={voice}",'-ar',str(SR),'-ac','1','-f','f32le','-'],capture_output=True,check=True); return np.frombuffer(r.stdout,'f4').astype(float)
# 1 a sung "aah" sliding to "ooh", G3
t=T(2.6); vib=np.clip((t-.5)*2,0,1)*.28*np.sin(2*np.pi*5.3*t); f=196*2**((vib-1.2*np.exp(-t/.05)+.04*np.cumsum(R.normal(size=len(t)))/200)/12)
g=filt(saw(f),2600,o=1)+.02*filt(R.normal(size=len(t)),2500,'high'); m=np.clip((t-1.1)/.5,0,1)
aah=sum(reson(g,*q) for q in [(730,80,1),(1090,90,.7),(2440,120,.35),(3400,160,.25)]); ooh=sum(reson(g,*q) for q in [(320,70,1),(800,80,.45),(2240,120,.1),(3200,160,.08)])
save('choir-vowel',room((aah*(1-m)+1.5*ooh*m)*np.minimum(1,t/.05)*np.clip((2.6-t)/.35,0,1),.8,.2))
# 2 and 3 speech
save('spoken-line',say('the signal was never meant for us','slt'))
x=say('wake up','awb'); x=np.tanh(3.5*x/np.abs(x).max()); save('shout',room(filt(x,300,'high'),.5,.25))
# 4 one synth note, F2
t=T(1.8); f0=87.31; s=sum(saw(np.full(len(t),f0*2**(c/1200))) for c in (-9,0,8)); s=.25*filt(s,500,o=2)+filt(s,2600,o=2)*np.exp(-t/.35); save('synth-note',s*np.minimum(1,t/.004)*np.clip((1.8-t)/.5,0,1))
# 5 a minor 7th synth chord, C3 root
t=T(1.5); c=sum(saw(np.full(len(t),130.81*2**((n+d/100)/12))) for n in (0,3,7,10) for d in (-7,6)); save('synth-chord',room(filt(c,700+0*1,o=2)*np.exp(-t/.5)+filt(c,5000,o=2)*np.exp(-t/.13),.9,.3))
# 6 a lake bird's wail, made from scratch
t=T(2.2); p=np.interp(t,[0,.12,.5,.62,1.15,1.3,1.9,2.2],[620,690,700,1010,1040,760,690,600]); p*=2**(.25*np.sin(2*np.pi*7*t)*((t>.62)&(t<1.25))/12); ph=2*np.pi*np.cumsum(p)/SR
b=np.sin(ph)+.28*np.sin(2*ph)+.1*np.sin(3*ph); a=np.interp(t,[0,.06,.5,.56,.62,1.2,1.3,1.9,2.2],[0,.6,.6,.35,1,1,.6,.4,0]); save('night-bird',room(b*a+.01*R.normal(size=len(t))*a,1.4,.35))
# 7 a struck metal sheet
t=T(1.9); x=sum(np.sin(2*np.pi*233*r*t+R.uniform(0,6))*np.exp(-t/d)*q for r,d,q in [(1,.9,.7),(1.47,.7,.8),(2.09,.6,1),(2.56,.45,.8),(3.39,.35,.7),(4.08,.3,.7),(5.2,.2,.6),(6.7,.16,.5),(9.1,.1,.4)]); x+=filt(R.normal(size=len(t)),3000,'high')*np.exp(-t/.012)*1.5; save('metal-hit',x)
# 8 a snare
t=T(.42); x=np.sin(2*np.pi*np.cumsum(185+120*np.exp(-t/.012))/SR)*np.exp(-t/.07)+.9*filt(filt(R.normal(size=len(t)),900,'high'),9000)*np.exp(-t/.09); save('snare',np.tanh(1.8*x))
# 9 rain on a tin roof, with a distant rumble
t=T(3); x=.25*filt(R.normal(size=len(t)),[800,6000],'band'); d=np.zeros(len(t)); k=R.integers(0,len(t),420); d[k]=R.exponential(1,420); x+=sum(reson(d,f,60,1) for f in (1900,2750,4100))*3; x+=filt(R.normal(size=len(t)),90)*2.2; save('rain',x)
# 10 a piano chord off a worn record
t=T(2.8); w=1+.004*np.sin(2*np.pi*.9*t)+.001*np.sin(2*np.pi*6*t); x=sum(np.sin(2*np.pi*np.cumsum(f*h*w)/SR+h)*np.exp(-t*(.9+.5*h))/h**1.3 for f in (110,164.81,220,261.63,329.63) for h in range(1,7)); x=filt(filt(x,250,'high'),3200); x/=np.abs(x).max()
c=np.zeros(len(t)); k=R.integers(0,len(t),130); c[k]=R.normal(size=130)*R.exponential(.5,130); save('worn-record',np.tanh(1.5*x)+.5*filt(c,5000)+.02*filt(R.normal(size=len(t)),[400,5000],'band'))
