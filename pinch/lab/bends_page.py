# Presses every Bend in the voting list and checks the page shows the settings written in batch3.js. Presets already saved must survive.
import re,io,contextlib
src=open(__file__.replace('bends_page','presets_check')).read().split("with sync_playwright() as p:")[0]; exec(src)
ROWS=[[x.strip().strip("'") for x in r.split(',')] for r in re.findall(r"^  \[(\d, \d+, '(?:land|leave)'.*?)\],$",open(HERE+'/batch3.js').read(),re.M)]
mine=lambda i,s,t,way,k,n:{'id':i,'at':2,'attack':44,'echo':{'amt':0,'step':-1},'h':{'away':way,'e':2,'g':2,'k':k,'m':[],'s':s,'t':t,'v':1},'level':0,'made':2+t,'name':n,'shape':{'away':way,'d':1,'gate':True,'oct':0,'s':0,'tails':[0,1000]},'smp':'metal-hit','smpName':'Metal hit','start':0}
DB['presets/a']=mine('a',199,1,False,[.5,.69,.747,.845,.71,.549,.059,.282],'Lift 199'); DB['presets/b']=mine('b',179,0,True,[.5,.543,1,.857,.507,.45,0,0],'Dive 179 (2)'); DB['presets/built-1']={**mine('built-1',179,0,True,[.5]*8,'Dive 179'),'removed':True}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); er=[]; m=b.new_context(viewport={'width':390,'height':844}).new_page(); m.on('pageerror',lambda e:er.append(str(e))); m.add_init_script(CLAUDE.replace('FILES','true')); m.goto(U); m.wait_for_function('window.__ready'); m.wait_for_timeout(1000)
    names=lambda:sorted(x.strip() for x in m.locator('#presets b').all_text_contents()); ok('saved presets are still there',names()==['Dive 179 (2)','Lift 199'],names())
    m.click('#prog [data-e="2"]'); m.wait_for_timeout(300); got=[x.strip() for x in m.locator('#hits button b').all_text_contents()]; ok('thirty Bends, no old ones',sorted(got)==sorted([r[1] for r in ROWS]+['179 tweaked']),len(got)); wrong=[]
    for t,s,way,reach,curve,glide,*tone in ROWS:
        m.locator('#hits button').filter(has=m.locator('b',has_text=re.compile('^'+s+'$'))).click(); m.wait_for_timeout(60)
        o=m.evaluate("[...document.querySelectorAll('.kn output')].map(e=>e.textContent)"); w=m.evaluate("[...document.querySelectorAll('#ways button')].map(e=>e.getAttribute('aria-pressed'))"); c=int(curve); g=int(glide)
        nums=[abs(float(re.sub('[^0-9.]','',x) or 0)) for x in o]; sec=nums[3]*(1 if ' s' in o[3] else .001)
        if not(nums[1]==int(reach) and nums[2]==abs(c) and (c==0 or ('Late' in o[2])==(c>0)) and abs(sec-g/1000)<.02 and w==[str(way=='land').lower(),str(way=='leave').lower()] and [round(x) for x in nums[4:8]]==[int(x) for x in tone]): wrong.append((s,o,w))
    ok('every one shows its own settings',not wrong,wrong[:3]); m.locator('#presets [data-p="b"] .go').click(); m.wait_for_timeout(600); ok('a saved preset still opens',m.text_content('#jName')=='Dive 179'); ok('no errors',not er,er); ok('fits a phone',m.evaluate('document.documentElement.scrollWidth')<=390)
    m.evaluate("document.querySelector('#round').scrollIntoView()"); m.screenshot(path='/tmp/r.png')
print('ALL OK' if not bad else bad)
