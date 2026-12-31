"""Uses the browser version the way a person would, listens to what comes out, and takes pictures. Run build.py first.

    python3 check.py [PICTURES_DIR]        Needs Playwright and numpy.
"""
import functools, glob, http.server, json, pathlib, sys, threading
import numpy as np
from playwright.sync_api import sync_playwright
# A real address, because browsers only allow the recorder below on one.
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).parent / 'dist'))); threading.Thread(target=server.serve_forever, daemon=True).start()
page = f'http://127.0.0.1:{server.server_port}/dev.html'; out_dir = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/zap-check'); out_dir.mkdir(parents=True, exist_ok=True); bad = []
# Keeps a copy of everything the page plays.
REC = '''const C=AudioNode.prototype.connect;window.CH=[];window.ON=0;AudioNode.prototype.connect=function(d,...a){if(d===this.context.destination&&!this.context.__r){const x=this.context,src=this;x.__r=1;
x.audioWorklet.addModule(URL.createObjectURL(new Blob(["registerProcessor('rec',class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage([currentFrame,i[0][0].slice()]);return true}})"],{type:'text/javascript'}))).then(()=>{const n=new AudioWorkletNode(x,'rec');n.port.onmessage=e=>{if(window.ON)window.CH.push(e.data)};C.call(src,n);C.call(n,x.destination);window.RDY=1})}return C.call(this,d,...a)}'''
def ok(what, yes, extra=''):
    print('ok   ' if yes else 'FAIL ', what, extra)
    if not yes: bad.append(what)
with sync_playwright() as p:
    found=glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome'); b=p.chromium.launch(executable_path=found[0] if found else None,args=['--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':760,'height':1010}); err=[]
    pg.on('pageerror',lambda e:err.append(str(e))); pg.add_init_script(REC); pg.goto(page); pg.wait_for_timeout(800)
    word=lambda:pg.text_content('#word'); about=lambda:pg.text_content('#about'); out=lambda i:pg.locator('#knobs output').nth(i).text_content(); S=lambda:(pg.wait_for_timeout(260),json.loads(pg.evaluate("localStorage.getItem('zapdev')")))[1]
    pg.locator('#ui').screenshot(path=str(out_dir/f'closed.png')); ok('lands on a Pew',word()=='Pew!',about())
    a=about(); pg.click('#roll'); ok('roll',about()!=a,about()); a=about(); pg.click('#mutate'); ok('mutate adds a letter',about().split(',')[0]==a.split(',')[0]+'b',about()); ok('mutate keeps the version',S()['eng'][0]['hist'][0]['v']==S()['eng'][0]['hist'][1]['v'])
    pg.mouse.move(5,5); pg.wait_for_timeout(500); pg.click('#dots button:nth-child(2)'); ok('history',about()==a)
    pg.click('#presets'); n=pg.locator('#bank button').count(); pg.locator('#ui').screenshot(path=str(out_dir/f'bank.png')); pg.click('#bank button >> nth=6'); pg.keyboard.press('ArrowDown'); ok('presets load',n>25 and len(S()['eng'][0]['hist'])==4,n); pg.keyboard.press('Escape')
    pg.click('#keep'); ok('keeps mine',pg.get_attribute('#keep','aria-pressed')=='true'); pg.click('#presets'); ok('mine come first',pg.locator('#bank h2').first.text_content()=='Yours'); pg.keyboard.press('Escape')
    tot=0
    for e in range(6):
        pg.click(f'#engines button >> nth={e}'); pg.click('#presets'); tot+=pg.locator('#bank button').count(); pg.keyboard.press('Escape'); fit=[]
        for t in range(1,6):
            pg.click(f'#types button >> nth={t}'); fit.append(pg.evaluate("document.querySelector('#word').getComputedTextLength()"))
        ok(f'engine {e} words fit',max(fit)<=506,str([round(f) for f in fit]))
        pg.wait_for_timeout(900); pg.locator('#hero').screenshot(path=str(out_dir/f'h{e}.png'))
    ok('176 factory presets',tot==177,tot)
    pg.click('#tweak'); pg.wait_for_timeout(350); pg.locator('#ui').screenshot(path=str(out_dir/f'open.png'))
    r=pg.evaluate("(()=>{const u=document.querySelector('#ui').getBoundingClientRect(),q=s=>document.querySelector(s).getBoundingClientRect();return [q('#inside').bottom<=u.bottom-9,q('#types').bottom<=q('#hero').top+12,q('#ends').bottom<=q('.shelf').top]})()"); ok('open drawer fits',all(r),str(r))
    pg.click('#engines button >> nth=2'); v=out(3); k=pg.locator('.turn').nth(3).bounding_box(); pg.mouse.move(k['x']+24,k['y']+24); pg.mouse.down(); pg.mouse.move(k['x']+24,k['y']-30,steps=5); pg.mouse.up(); ok('knob turns',out(3)!=v,v+' > '+out(3)); v=out(3)
    pg.hover('.kn >> nth=3'); pg.click('.lock >> nth=3'); pg.click('#roll'); ok('lock holds',out(3)==v,v); pg.hover('.kn >> nth=3'); pg.click('.lock >> nth=3')
    pg.click('#louder'); ok('Level steps 0.1',pg.text_content('#levelText')=='0.1 dB')
    f=pg.locator('#tail').bounding_box(); pg.mouse.click(f['x']+f['width']*.3,f['y']+18); ok('Tail sets a time',pg.text_content('#tailText')=='90 ms',pg.text_content('#tailText')); pg.wait_for_timeout(300); pg.locator('#ui').screenshot(path=str(out_dir/f'tail.png'))
    pg.dblclick('#tail'); ok('double-click is Hard in Trigger',pg.text_content('#tailText')=='Hard'); pg.click('#ends button >> nth=1'); ok('Gate starts at 120 ms',pg.text_content('#tailText')=='120 ms'); pg.mouse.click(f['x']+f['width']*.5,f['y']+18); q=pg.text_content('#tailText'); pg.click('#ends button >> nth=0'); ok('each mode keeps its own Tail',q=='250 ms' and pg.text_content('#tailText')=='Hard',q); pg.click('#ends button >> nth=1'); pg.wait_for_timeout(350); pg.dblclick('#tail'); ok('double-click is 120 in Gate',pg.text_content('#tailText')=='120 ms'); pg.click('#ends button >> nth=0'); pg.click('#tweak')
    # Listen
    pg.click('#presets'); pg.click('#bank button:has-text("Swarm 9400")'); pg.keyboard.press('Escape'); pg.wait_for_timeout(1300)
    def rec(hold):
        h=pg.locator('#hero').bounding_box(); pg.evaluate('window.CH=[];window.ON=1'); pg.mouse.move(h['x']+h['width']/2,h['y']+h['height']/2); pg.mouse.down(); pg.wait_for_timeout(hold); pg.mouse.up(); pg.wait_for_timeout(1200)
        a=np.concatenate([np.array(c) for c in pg.evaluate('(()=>{window.ON=0;return window.CH.map(([f,d])=>Array.from(d))})()')]); on=np.where(abs(a)>.002)[0]; return (on[-1]-on[0])/44.1 if len(on) else 0
    t=rec(120); pg.click('#ends button >> nth=1'); g=rec(120); ok('Trigger plays on, Gate lets go',t>700 and 200<g<380,f'{t:.0f} / {g:.0f} ms')
    ok('Gate is per engine',S()['eng'][2]['gate'] and not S()['eng'][0]['gate']); pg.click('#engines button >> nth=0'); ok('the switch follows the engine',pg.locator('#ends button').nth(0).get_attribute('aria-pressed')=='true')
    pg.click('#modes button >> nth=1'); pg.wait_for_timeout(100); pg.keyboard.down('d'); pg.wait_for_timeout(40); ok('Multi plays by key',pg.locator('#engines .lit').count()==1); pg.keyboard.up('d'); pg.locator('#ui').screenshot(path=str(out_dir/f'multi.png')); pg.click('#modes button >> nth=0')
    pg.click('#beat'); pg.click('#delay'); pg.wait_for_timeout(1500); pg.click('#beat'); pg.click('#delay')
    a=about(); pg.wait_for_timeout(400); pg.reload(); pg.wait_for_timeout(500); ok('remembers after a reload',about()==a)
    for w in (390,): pg.set_viewport_size({'width':w,'height':800}); pg.wait_for_timeout(200); ok('fits a phone',pg.evaluate('document.documentElement.scrollWidth')<=w); pg.screenshot(path=str(out_dir/f'phone.png'))
    ok('no script errors',not err,str(err)); b.close()
print('FAILED' if bad else 'All good', bad); sys.exit(bool(bad))
