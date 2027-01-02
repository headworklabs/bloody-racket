"""Draws Pinch's hero: an original pop-print Mona Lisa (Leonardo's painting is public domain) in a cartoon gilt frame. Writes hero.svg.txt."""
import math
W,H=400,450; G,GD,GL='#f7b51e','#b86a00','#ffe48a'
def c(x,y,r,f): return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{f}"/>'
def scallops(f,grow=0,dx=0,dy=0):
    o=''; n=9; m=10
    for i in range(n):
        x=52+i*(W-104)/(n-1); o+=c(x+dx,20+dy,15+grow,f)+c(x+dx,H-20+dy,15+grow,f)
    for i in range(m):
        y=56+i*(H-112)/(m-1); o+=c(20+dx,y+dy,15+grow,f)+c(W-20+dx,y+dy,15+grow,f)
    return o
def spiral(x,y,r,turns,a0,sgn=1):
    p=[]; N=34
    for i in range(N+1):
        t=i/N; a=a0+sgn*t*turns*2*math.pi; q=r*(1-t*.86); p.append(f'{x+q*math.cos(a):.1f} {y+q*math.sin(a):.1f}')
    return 'M'+'L'.join(p)
corner=lambda f,s:(f'<path fill="{f}" d="M4 34C-6 8 8-6 34 4 52-6 78 0 84 20 92 38 76 50 62 46 58 58 58 58 46 62 50 76 38 92 20 84 0 78-6 52 4 34Z"/>'
  f'<path fill="none" stroke="{s}" stroke-width="6" stroke-linecap="round" d="{spiral(58,24,15,1.35,2.6,1)}{spiral(24,58,15,1.35,-1.05,-1)}"/>'+c(25,25,10,GL if f==G else f)+(c(25,25,4.5,GD) if f==G else ''))
def corners(f,s,dx=0,dy=0):
    o=''
    for t in ('',f'translate({W} 0) scale(-1 1)',f'translate(0 {H}) scale(1 -1)',f'translate({W} {H}) scale(-1 -1)'): o+=f'<g transform="translate({dx} {dy}) {t}">{corner(f,s)}</g>'
    return o
crest=lambda f,s:f'<g transform="translate(200 16)"><path fill="{f}" d="M-50 20C-58 4-40-8-28 0-30-22-10-30 0-22 10-30 30-22 28 0 40-8 58 4 50 20Z"/>'+(f'<path fill="none" stroke="{s}" stroke-width="5" stroke-linecap="round" d="M0 14V-12M-11 14L-17-8M11 14L17-8M-26 14L-38 6M26 14L38 6"/>' if s else '')+'</g>'
band=lambda f,dx=0,dy=0:f'<path fill="{f}" fill-rule="evenodd" d="M{14+dx} {14+dy}H{W-14+dx}V{H-14+dy}H{14+dx}ZM{54+dx} {54+dy}V{H-54+dy}H{W-54+dx}V{54+dy}Z"/>'
frame=('<g id="gilt"><g transform="translate(5 6)">'+scallops('var(--ink)')+band('var(--ink)')+corners('var(--ink)','var(--ink)')+crest('var(--ink)','')+'</g>'
  +scallops(G)+band(G)+f'<path fill="none" stroke="{GL}" stroke-width="5" d="M31 31H{W-31}V{H-31}H31Z"/><path fill="none" stroke="{GD}" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round" d="M40 40H{W-40}V{H-40}H40Z"/><path fill="none" stroke="{GD}" stroke-width="7" d="M51 51H{W-51}V{H-51}H51Z"/>'
  +scallops(GL,-10,-2,-2)+corners(G,GD)+crest(G,GD)+'</g>')
# The sitter, drawn in a 300-wide space, then shrunk a little so that her folded hands fit
FIG='translate(83 60) scale(.77)'
back='<path d="M150 14C88 12 54 56 54 118 54 160 44 184 40 214 36 246 46 276 62 292H238C256 276 266 246 260 214 254 184 246 160 246 118 246 56 212 12 150 14Z"/>'
face='<path d="M152 36C202 36 218 82 216 130 214 164 204 190 186 207 174 218 164 222 153 222 140 222 128 217 116 206 97 188 88 162 87 130 86 82 104 36 152 36Z"/>'
neck='<path d="M116 190H188L190 240C204 258 232 264 262 282V330H38V282C70 264 102 258 114 240Z"/>'
dress='<path d="M-70 440V372C-44 318 6 288 62 272 76 304 110 322 152 322 194 322 226 304 240 272 296 288 340 318 374 372V440Z"/>'
sleeve='<path d="M-40 420V366C-20 346 20 342 60 350 92 354 120 360 138 370L132 408C90 412 40 414-40 420ZM340 420V372C318 350 280 346 244 354 222 358 206 364 196 372L204 408C250 414 300 416 340 420Z"/>'
hands=('<path d="M116 366C140 352 168 348 192 354 214 358 232 368 236 378 238 386 228 388 218 384 226 390 222 398 210 394 214 402 204 406 194 400 176 404 150 404 130 404 114 402 108 376 116 366Z"/>')
fingers='<path fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" d="M218 384C206 378 194 375 180 375M210 394C198 388 186 385 172 385M194 400C184 396 174 394 162 394M120 364C138 356 150 354 166 356"/>'
hair=('<path d="M150 22C96 20 66 58 66 116 66 158 58 180 53 208 47 242 54 272 72 290 84 294 100 284 102 270 106 246 90 236 92 214 94 196 102 190 96 170 90 148 90 128 93 110 98 76 118 50 152 40 186 50 206 76 211 110 214 128 214 148 208 170 202 190 210 196 212 214 214 236 198 246 202 270 204 284 218 294 230 290 248 272 254 242 248 208 243 180 234 158 234 116 234 58 204 20 150 22Z"/>')
waves='<path fill="none" stroke-width="3.5" stroke-linecap="round" d="M80 92C72 130 82 156 72 186 62 216 74 236 66 262M90 190C76 212 92 234 82 276M220 92C228 130 218 156 228 186 238 216 226 236 234 262M212 190C226 212 208 234 218 276"/>'
veil='<path fill="none" stroke="var(--ink)" stroke-width="2.5" d="M95 92C112 62 130 52 152 50 176 52 196 64 209 92"/>'
ink=('<path d="M216 124C217 160 208 186 190 204 198 184 200 168 202 154 204 142 208 132 216 124Z"/>'
 '<path d="M120 210C138 228 168 228 186 209L188 222C168 238 138 238 118 222Z"/>'
 '<path d="M158 112C163 132 167 146 173 158 174 168 162 172 152 169 162 167 166 163 164 156 158 142 154 128 153 114Z"/>'
 '<path d="M98 108C108 96 130 95 143 109 130 104 112 104 100 114ZM166 109C178 96 202 97 210 109 198 103 180 103 168 110Z"/>'
 '<path d="M60 274C78 306 110 324 152 324 194 324 226 306 242 274L249 277C234 314 198 334 152 334 106 334 68 314 53 277Z"/>'
 '<path d="M138 408L132 372C120 366 104 362 88 358 104 372 112 390 110 410ZM196 372C206 364 220 360 236 356 224 372 220 392 222 410L204 408Z"/>')
folds='<path fill="none" stroke-width="4" stroke-linecap="round" d="M20 340C26 320 36 306 50 298M60 342C60 328 66 318 76 312M104 350C104 340 108 334 114 330M280 340C274 320 264 306 250 298M240 342C240 328 234 318 224 312M196 350C196 340 192 334 186 330M-10 404C10 378 30 366 56 364M310 404C292 380 274 368 250 368"/>'
calm=('<g id="calm"><path fill="#fffaf0" d="M103 127C112 116 133 116 142 128 132 135 114 135 103 127ZM167 128C176 116 197 116 206 127 195 135 177 135 167 128Z"/>'
 '<circle cx="127" cy="125" r="7.500" fill="var(--ink)"/><circle cx="191" cy="125" r="7.500" fill="var(--ink)"/>'
 '<path fill="var(--skin)" d="M101 126C109 108 135 108 144 127 134 119 112 118 101 126ZM165 127C174 108 200 108 208 126 197 118 175 119 165 127Z"/>'
 '<path fill="none" stroke="var(--ink)" stroke-width="3.500" stroke-linecap="round" d="M101 127C111 117 134 117 144 128M165 128C175 117 198 117 208 127"/>'
 '<path fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" d="M108 137C117 141 129 141 137 137M172 137C181 141 193 141 201 137"/>'
 '<path fill="var(--lip)" d="M130 189C138 184 147 183 154 186 161 183 170 184 180 187 172 197 163 200 154 200 145 200 137 196 130 189Z"/>'
 '<path fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" d="M122 184C132 191 144 191 154 190.500 164 191 176 189 188 179"/></g>')
shock=('<g id="shock"><path fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round" d="M98 88C106 75 126 73 137 82M171 82C182 73 202 75 210 88"/>'
 '<circle cx="121" cy="123" r="22" fill="#fffaf0" stroke="var(--ink)" stroke-width="5"/><circle cx="187" cy="123" r="22" fill="#fffaf0" stroke="var(--ink)" stroke-width="5"/><circle cx="123" cy="124" r="6" fill="var(--ink)"/><circle cx="185" cy="124" r="6" fill="var(--ink)"/>'
 '<path fill="var(--lip)" d="M154 173C172 173 180 186 179 199 178 214 168 223 154 223 140 223 130 214 129 199 128 186 136 173 154 173Z"/><path fill="var(--ink)" d="M154 181C166 181 171 190 170 200 169 210 163 216 154 216 145 216 139 210 138 200 137 190 142 181 154 181Z"/><path fill="var(--pop)" d="M143 209C148 202 160 202 165 209 162 214 158 216 154 216 150 216 146 214 143 209Z"/></g>')
F=lambda x:f'<g transform="{FIG}">{x}</g>'
pic=f'''<g clip-path="url(#canvas)"><rect x="50" y="50" width="300" height="350" fill="var(--sheet)"/><g id="land" class="lay"><path id="wave" fill="var(--a)"/><path id="waveLit" fill="var(--paper)" clip-path="url(#lit)"/><path fill="none" stroke="var(--sheet)" stroke-width="9" d="M44 286C80 282 104 268 88 254 70 242 60 236 82 226"/></g>
<g class="lay" id="layA" fill="var(--a)">{F(back+dress)}</g>
<g class="lay" id="layB">{F(f'<g fill="var(--skin)">{neck}</g><g fill="var(--b)">{dress}</g>')}</g>
<g id="head"><g class="lay" id="layD" fill="var(--skin)">{F(face)}</g>
<g class="lay" id="layC" fill="var(--ink)">{F(f'<g filter="url(#solid)">{hair}</g>{veil}<g filter="url(#screen)">{ink}<g stroke="var(--ink)">{folds}</g></g><g stroke="var(--a)">{waves}</g>')}</g>
{F(f'<g fill="var(--skin)">{hands}</g>{fingers}')}{F(calm+shock)}</g></g>'''
plate=f'<g id="plate"><path fill="var(--ink)" d="M85 394H325V446H85Z"/><path fill="#fffaf0" d="M80 388H320V440H80Z"/><circle cx="90" cy="414" r="3.500" fill="{GD}"/><circle cx="310" cy="414" r="3.500" fill="{GD}"/><text id="word" x="200" y="415" text-anchor="middle" font-size="27"></text><text id="about" x="200" y="433" text-anchor="middle"></text></g>'
defs='''<defs><filter id="solid" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter>
<filter id="screen" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 5.600" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in" result="s"/><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="2" result="w"/><feDisplacementMap in="s" in2="w" scale="5"/></filter>
<clipPath id="canvas"><path d="M50 50H350V400H50Z"/></clipPath><clipPath id="lit"><rect id="sweep" x="50" y="50" width="0" height="350"/></clipPath></defs>'''
open('hero.svg.txt','w').write(f'<svg viewBox="0 0 400 450" aria-hidden="true">{defs}{pic}{frame}{plate}</svg>')
