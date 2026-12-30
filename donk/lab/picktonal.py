import sys;sys.path.insert(0,'../lab')
from tonal import *; import json
C={i:[] for i in range(6)}
for s in range(1,200): 
    if len(C[kd(s)])<30: C[kd(s)].append((s,an2(rs(s))))
out=[]
for i in range(6):
    V=np.array([[np.log2(r['f'])*1.5,r['t20']/12,(r['mid']+r['um'])/18,np.log2(r['hi']+r['air']+1),r['prom']/9] for _,r in C[i]]); sel=[int(np.argmin(((V-V.mean(0))**2).sum(1)))]
    while len(sel)<7:
        d=np.min([((V-V[j])**2).sum(1) for j in sel],0); q=np.quantile(d,.9); sel.append(int(np.where(d>=q)[0][np.argmin(d[d>=q])]))
    for j in sel: s,r=C[i][j]; out.append([3,s,53,5]); print(N[i],s,'f %d t20 %d body %d%% prom %d'%(r['f'],r['t20'],r['mid']+r['um'],r['prom']))
json.dump(out,open('../lab/batch4.json','w')); print(len(out))
