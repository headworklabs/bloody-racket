"""Every approved hit and its mutation must render exactly as it did when it was approved. Run from donk/."""
import json,subprocess,hashlib
g=json.load(open('../lab/golden.json')); bad=[]
for k,v in g.items():
    st,kind,s,n,ms,ma=k.split(); subprocess.run(['./donk.exe',kind,st,s,n,ms,ma,'/tmp/g.wav'],check=True)
    if hashlib.sha256(open('/tmp/g.wav','rb').read()).hexdigest()!=v: bad.append(k)
print(len(g)-len(bad),'of',len(g),'identical',bad)
