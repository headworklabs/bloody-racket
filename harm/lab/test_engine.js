const P=require('./engine.js'),fs=require('fs');const names=fs.readdirSync('samples').map(f=>f.replace('.wav',''));
const load=n=>{const b=fs.readFileSync('samples/'+n+'.wav');const a=new Int16Array(b.buffer.slice(b.byteOffset+44,b.byteOffset+b.length));return Float32Array.from(a,v=>v/32768)};
const S=Object.fromEntries(names.map(n=>[n,load(n)]));
for(const n of names){const p=P.prepare(S[n],0);console.log(n.padEnd(14),'note',p.note===null?'none':P.noteName(p.note)+' '+p.note.toFixed(2),'usable',(p.end/P.SR).toFixed(2))}
const rms=(x,a=0,b=x.length)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return Math.sqrt(s/Math.max(1,b-a))},pk=x=>x.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
let bad=0,worst=0;const rep={};
for(const e of P.LIVE)for(let t=0;t<5;t++){let sm=0,ms=0,c=0,dur=0;for(let s=1;s<=+(process.argv[2]||4);s++)for(const n of names){const h={v:1,e,t,s:s*37+t,m:s%3?[]:[[s,.8]],k:null};const t0=process.hrtime.bigint();let o;try{o=P.render(h,S[n],0)}catch(x){console.log('THROW',e,t,s,n,x.stack.split('\n').slice(0,3).join('|'));bad++;continue}const d=Number(process.hrtime.bigint()-t0)/1e6;ms+=d;worst=Math.max(worst,d);c++;sm+=!!o.smeared;dur+=o.seconds;
 const all=[o.L,o.R,...(o.wet||[])],p=Math.max(...all.map(pk));if(!(p>1e-3)||p*o.gain>1){console.log('LEVEL',e,t,s,n,p,o.gain);bad++}
 const lv=rms(o.noHit?o.wet[0]:o.L)*o.gain;if(lv<.008){console.log('QUIET',P.ENGINES[e].types[t],s,n,lv.toFixed(4))}
 if(o.wet&&!o.noHit){const w=Math.max(...o.wet.map(pk)),dd=pk(o.L);if(w>dd*1.6)console.log('wet louder',P.ENGINES[e].types[t],n,(w/dd).toFixed(2))}}
 console.log(P.ENGINES[e].name,P.ENGINES[e].types[t].padEnd(9),'avg ms',(ms/c).toFixed(0),'smeared',sm+'/'+c,'sec',(dur/c).toFixed(2))}
console.log('bad',bad,'worst ms',worst.toFixed(0));
