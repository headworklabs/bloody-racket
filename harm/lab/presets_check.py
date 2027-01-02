# Make Preset, delete, undo, and presets that travel between devices with their sample. Usage: python3 presets_check.py
import http.server,threading,json,os
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); DB={}; BLOB={}; UP={'files':True}; bad=[]
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=HERE,**k)
    def log_message(s,*a): pass
    def out(s,o): b=json.dumps(o).encode(); s.send_response(200); s.send_header('Content-Type','application/json'); s.end_headers(); s.wfile.write(b)
    def do_GET(s):
        if s.path.startswith('/_db/'): s.out({k.split('/')[1]:v for k,v in DB.items() if k.startswith(s.path[5:]+'/')})
        elif s.path.startswith('/_blob/'): s.wfile.write(b'') if s.path[7:] not in BLOB else (s.send_response(200),s.end_headers(),s.wfile.write(BLOB[s.path[7:]]))
        else: super().do_GET()
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length']))
        if s.path.startswith('/_db/'): DB[s.path[5:]]=json.loads(b); s.out({})
        else: i='blob%d'%len(BLOB); BLOB[i]=b; s.out({'id':i})
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=sv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{sv.server_port}/index.html'
# A stand-in for claude.ai's storage. Like the real one, it refuses lists inside lists.
CLAUDE="""window.claude={use:async n=>{const nest=(v,l)=>Array.isArray(v)?l||v.some(x=>nest(x,1)):v&&typeof v==='object'?Object.values(v).some(x=>nest(x,0)):v===undefined;
if(n==='db')return{doc:p=>({set:async d=>{if(nest(d,0))throw Error('nested');await fetch('/_db/'+p,{method:'POST',body:JSON.stringify(d)})}}),collection:c=>({limit:()=>({get:async()=>{const o=await(await fetch('/_db/'+c)).json();return{docs:Object.entries(o).map(([id,d])=>({id,data:()=>Object.freeze(d)})),metadata:{fromCache:false}}}})})};
if(n==='assets')return FILES?{upload:async b=>await(await fetch('/_up',{method:'POST',body:b})).json()}:null;return null}};"""
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,x if not c or x else ''); c or bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); er=[]
    def device(files=True,w=1000):
        m=b.new_context(viewport={'width':w,'height':1000}).new_page(); m.on('pageerror',lambda e:er.append(str(e))); m.add_init_script(CLAUDE.replace('FILES','true' if files else 'false')); m.goto(U); m.wait_for_function('window.__ready'); m.wait_for_timeout(600); return m
    P=lambda m:[x.strip() for x in m.locator('#presets b').all_text_contents()]; S=lambda m:[x.strip() for x in m.locator('#presets small').all_text_contents()]
    face=lambda m:m.evaluate("[...document.querySelectorAll('.kn output,#adsr output,#echoText,#timingText,#levelText,#octText,#smpName,#word,#about')].map(e=>e.textContent).concat([...document.querySelectorAll('#ends [aria-pressed],#ways [aria-pressed]')].map(e=>e.getAttribute('aria-pressed'))).join('|')")
    m=device(); ok('starts with one built-in preset',P(m)==['Dive 179'],P(m)); ok('no Bin or Keep by the history',m.locator('#make').text_content()=='Make Preset' and not m.locator('main').locator('text=/^(Keep|Bin)$/').count())
    m.set_input_files('#file',HERE+'/samples/night-bird.wav'); m.wait_for_timeout(600); r=m.locator('#strip').bounding_box(); m.mouse.click(r['x']+r['width']*.4,r['y']+40); m.wait_for_timeout(200); m.click('#done'); tens=m.locator('#ten b').all_text_contents()
    ok('the ten test samples stay ten',len(tens)==10 and 'night-bird' not in tens,tens)
    m.click('#engines [data-e="2"]'); m.click('#types [data-t="1"]'); m.click('#ways [data-away="1"]'); m.click('#mutate'); m.wait_for_timeout(500); m.click('#tweak') if not m.is_visible('#knobs') else None
    q=m.locator('.kn[data-k="5"] .turn').bounding_box(); m.mouse.move(q['x']+20,q['y']+20); m.mouse.down(); m.mouse.move(q['x']+20,q['y']-40,steps=5); m.mouse.up(); q=m.locator('#echo').bounding_box(); m.mouse.click(q['x']+q['width']*.4,q['y']+q['height']/2); m.wait_for_timeout(600)
    was=face(m); m.click('#make'); m.wait_for_timeout(1500); said=m.text_content('#msg'); ok('Make Preset adds it',len(P(m))==2 and S(m)[0]=='night-bird',(P(m),S(m),said)); ok('and says so','Saved' in said and 'browser' not in said,said); ok('its sample is stored',len(BLOB)==1 and json.loads(BLOB['blob0'])['name']=='night-bird')
    m.click('#make'); m.wait_for_timeout(200); ok('the same sound twice is one preset',len(P(m))==2,m.text_content('#msg'))
    m.click('#roll'); m.wait_for_timeout(600); m.click('#make'); m.wait_for_timeout(600); ok('a second preset reuses the sample',len(P(m))==3 and len(BLOB)==1)
    d=device(); ok('another device sees all three',len(P(d))==3,P(d)); name=P(m)[1]; d.locator('#presets .tile',has_text=name).first.locator('.go').click(); d.wait_for_timeout(2500); now=face(d); ok('and opens one with its own sample, exactly',now==was,(now,was) if now!=was else ''); ok('which is marked',d.locator('#presets .tile.on b').all_text_contents()==[name])
    d.locator('#presets .tile',has_text=name).first.locator('.x').click(); d.wait_for_timeout(600); ok('X deletes',len(P(d))==2,d.text_content('#pState')); d.click('#pState button'); d.wait_for_timeout(600); ok('Undo brings it back',len(P(d))==3)
    d.locator('#presets [data-p="built-1"] .x').click(); d.wait_for_timeout(600); m.reload(); m.wait_for_function('window.__ready'); m.wait_for_timeout(1200); ok('a deletion reaches the first device, built-in ones too',len(P(m))==2 and 'Dive 179' not in P(m),P(m)); m.reload(); m.wait_for_timeout(1500); ok('and stays deleted',len(P(m))==2)
    n=device(files=False); n.set_input_files('#file',HERE+'/samples/snare.wav'); n.wait_for_timeout(500); n.click('#done'); n.click('#make'); n.wait_for_timeout(900); ok('if the sample cannot be sent, it says so',"hasn" in n.text_content('#msg'),n.text_content('#msg')); n.add_init_script(CLAUDE.replace('FILES','true')); n.reload(); n.wait_for_function('window.__ready'); n.wait_for_timeout(2000); ok('and sends it next time',len(BLOB)==2)
    f=device(w=390); f.evaluate("document.querySelector('#kept').scrollIntoView()"); f.wait_for_timeout(300); ok('fits a phone',f.evaluate('document.documentElement.scrollWidth')==390); f.screenshot(path='/tmp/s-pre-m.png')
    m.click('#prog [data-e="2"]'); m.evaluate("document.querySelector('#kept').scrollIntoView()"); m.wait_for_timeout(400); m.screenshot(path='/tmp/s-pre.png')
    m.locator('#hits button').filter(has=m.locator('b',has_text=__import__('re').compile('^179 tweaked$'))).click(); m.wait_for_timeout(1200); ok('Dive 179 is in the voting list',m.text_content('#jName')=='Dive 179' and m.evaluate("document.querySelector('.kn[data-k=\"1\"] output').textContent")=='7 st' and m.get_attribute('#ways [data-away="1"]','aria-pressed')=='true'); ok('no errors',not er,er[:3]); b.close()
print('ALL OK' if not bad else 'BAD',bad)
