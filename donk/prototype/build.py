import base64,json
s=open('index.src.html').read(); J=lambda f:json.load(open(f'../lab/{f}.json'))
new=J('batch4'); punch=[b for b in J('batch3') if b[0]==6 and b[3]==1][0]
for k,v in {'WASM':base64.b64encode(open('../engine/donk.wasm','rb').read()).decode(),'NEW':json.dumps(new),'OLD':json.dumps(J('batch3')+J('batch2')+J('batch')),'SNARE':'hit(%d,%d,%d,%d)'%tuple(new[-6]),'KICK':'hit(%d,%d,%d,%d)'%tuple(punch)}.items(): s=s.replace(f'@@{k}@@',v)
open('index.html','w').write(s)
