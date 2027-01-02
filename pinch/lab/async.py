# Awkward cases for sounds made in the background: node-free, runs the page in Chromium. Usage: python3 async.py
import http.server,threading,functools
from playwright.sync_api import sync_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='.'); H.log_message=lambda *a:None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=sv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{sv.server_port}/index.html'; bad=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,x); c or bad.append(n)
LOG="window.__ev=[];const S=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(t){if(this.buffer&&this.buffer.numberOfChannels===2)__ev.push(['start',Math.round(this.buffer.length)]);return S.apply(this,arguments)};const X=AudioBufferSourceNode.prototype.stop;AudioBufferSourceNode.prototype.stop=function(t){if(this.buffer&&this.buffer.numberOfChannels===2)__ev.push(['stop',t-this.context.currentTime]);return X.apply(this,arguments)};"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for mode in ('workers','no workers','worker file missing'):
        c=b.new_context(viewport={'width':820,'height':1180}); m=c.new_page(); er=[]; m.on('pageerror',lambda e:er.append(str(e))); m.add_init_script(LOG+("window.Worker=function(){throw Error('no')};" if mode=='no workers' else ''))
        if mode=='worker file missing': m.route('**/worker.js',lambda r:r.fulfill(status=404,body=''))
        m.goto(U); m.wait_for_function('window.__ready'); m.click('#done'); m.wait_for_timeout(1500); m.click('#engines [data-e="0"]'); m.wait_for_timeout(2500)
        about=lambda:m.text_content('#about')
        m.evaluate('__ev.length=0'); m.click('#types [data-t="1"]'); m.wait_for_timeout(2500); ok(mode+': a roll plays once',sum(e[0]=='start' for e in m.evaluate('__ev'))==1)
        # a tap shorter than the making: it must still sound, then stop
        D="n=>document.querySelector('#keys [data-n=\"'+n+'\"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:9,button:0}))"; UP="dispatchEvent(new PointerEvent('pointerup',{pointerId:9}))"
        m.click('#types [data-t="3"]'); m.evaluate('__ev.length=0'); m.evaluate(D,4); m.evaluate(UP); m.wait_for_timeout(3000); ev=m.evaluate('__ev'); ok(mode+': a quick tap sounds and stops',any(e[0]=='start' for e in ev) and ev[-1][0]=='stop' and ev[-1][1]<1.3,ev[-3:])
        # ten fast rolls: only the last is heard, and the panel shows it
        m.evaluate('__ev.length=0'); m.evaluate("for(let i=0;i<10;i++)document.querySelector('#roll').click()"); m.wait_for_timeout(3500); n=sum(e[0]=='start' for e in m.evaluate('__ev')); ok(mode+': ten fast rolls play once',n==1,n); ok(mode+': the panel has its note',', ' in about(),about())
        # fast keys: the newest wins
        m.click('#types [data-t="2"]'); m.evaluate('__ev.length=0'); m.evaluate("()=>{for(const n of[1,3,6,8]){document.querySelector('#keys [data-n=\"'+n+'\"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:20+n,button:0}))}}"); m.wait_for_timeout(3500); n=sum(e[0]=='start' for e in m.evaluate('__ev')); ok(mode+': four keys at once, no pile-up',n<=2,n); m.evaluate("for(const n of[1,3,6,8])dispatchEvent(new PointerEvent('pointerup',{pointerId:20+n}))")
        m.evaluate('__ev.length=0'); m.click('#play'); m.wait_for_timeout(3500); ok(mode+': the beat runs',sum(e[0]=='start' for e in m.evaluate('__ev'))>=3); m.click('#roll'); m.wait_for_timeout(1500); m.click('#play'); m.wait_for_timeout(300); m.evaluate('__ev.length=0'); m.wait_for_timeout(1200); ok(mode+': and stops',not any(e[0]=='start' for e in m.evaluate('__ev')))
        m.click('#again'); m.wait_for_timeout(2500); ok(mode+': resample',m.text_content('#smpName')not in('','Spoken line'),m.text_content('#smpName')); ok(mode+': no errors',not er,er[:2]); c.close()
    b.close()
print('ALL OK' if not bad else 'BAD',bad)
