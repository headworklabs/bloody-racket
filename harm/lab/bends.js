// Measures where Bend's pitch starts and ends, landing and leaving, in the finished sound. Semitones from the played note.
const A=require('./engine.js'),SR=44100,d=new Float32Array(SR*2);for(let i=0;i<d.length;i++)for(let k=1;k<10;k++)d[i]+=Math.sin(2*Math.PI*261.63*k*i/SR)/k*.3;
const f0=(x,at,near)=>{const W=2600;let b=-1,bl=0;const lo=Math.floor(SR/(near*1.35)),hi=Math.ceil(SR/(near/1.35));for(let l=lo;l<=hi;l++){let s=0,a=0,e=0;for(let i=0;i<W;i++){const p=x[at+i]||0,q=x[at+i+l]||0;s+=p*q;a+=p*p;e+=q*q}const c=s/Math.sqrt(a*e+1e-9);if(c>b){b=c;bl=l}}return b>.5?12*Math.log2(SR/bl/261.63):NaN};
for(let t=0;t<5;t++)for(const away of[false,true])for(const gate of[false,true]){const h={v:1,e:2,t,s:77,m:[],k:null,away},k=A.natural(h).k.slice(),D=A.knobs(h);k[0]=A.place(D[0],0);k[1]=A.place(D[1],7);k[2]=.5;k[3]=A.place(D[3],1200);k[4]=.95;k[5]=k[6]=k[7]=0;Object.assign(h,A.withK(h,k));
 const o=A.render(h,d,0,{key:0,env:{a:0,d:null,s:0,r:0,gate}}),reg=o.tune.note===null?0:o.tune.note-60,want=[0,.3,.6,.9,1.1,1.5,2.5].filter(s=>s<o.L.length/SR-.1);
 let g=away?0:(t===0||t===4?7:t===3?0:-7);const out=want.map(s=>{const v=f0(o.L,Math.round(s*SR),261.63*2**((g+reg)/12))-reg;if(!isNaN(v))g=v;return s+'s '+(isNaN(v)?'quiet':v.toFixed(1))});console.log(A.ENGINES[2].types[t].padEnd(7),away?'leave':'land ',gate?'gate   ':'trigger',(o.L.length/SR).toFixed(1)+'s |',out.join('  '))}

{ // flight fm's bass, measured: 2 semitones down in a straight line over a bar at 140, then it stays there
  const h0={v:2,e:2,t:0,s:5,m:[],k:null,away:true},D=A.knobs(h0),k=A.natural(h0).k.slice();k[0]=A.place(D[0],0);k[1]=A.place(D[1],2);k[2]=.5;k[3]=A.place(D[3],1710/.94);k[5]=k[6]=k[7]=0;const o=A.render(A.withK(h0,k),d,0,{key:0,env:{a:0,d:null,s:0,r:0,gate:true}}),reg=o.tune.note-60;
  console.log('flight fm',[0,.4,.8,1.2,1.6,2,2.4].map(s=>s+'s '+(f0(o.L,Math.round(s*SR),261.63*2**((reg-1)/12))-reg).toFixed(2)).join('  ')); }
