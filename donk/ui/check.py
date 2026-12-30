"""Presses every control in the browser version and checks what happens. Needs Playwright. Run build.py first."""
import glob, json, pathlib, sys
from playwright.sync_api import sync_playwright
page_url = (pathlib.Path(__file__).parent / 'dist/dev.html').resolve().as_uri()
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
bad = []
def ok(name, yes, more=''):
    print(('ok   ' if yes else 'FAIL ') + name, more if not yes else '')
    if not yes: bad.append(name)
with sync_playwright() as p:
    found = glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')
    b = p.chromium.launch(executable_path=found[0] if found else None, args=['--autoplay-policy=no-user-gesture-required'])
    g = b.new_page(viewport={'width': 760, 'height': 1010}, accept_downloads=True)
    errors = []; g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(page_url); g.wait_for_timeout(1200)
    name = lambda: g.inner_text('#name'); about = lambda: g.inner_text('#about'); dots = lambda: g.locator('#dots .full').count()
    saved = lambda: json.loads(g.evaluate("localStorage.getItem('donkdev')"))
    def shot(n):
        if out: g.screenshot(path=str(out / f'{n}.png'))
    def drag(sel, dx, dy, steps=6):
        q = g.locator(sel).bounding_box(); x, y = q['x'] + q['width'] / 2, q['y'] + q['height'] / 2
        g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x + dx, y + dy, steps=steps); g.mouse.up()

    ok('starts on the default snare', name() == 'Snare 117' and about() == 'Tonal pitched-up, F3', name() + about())
    g.click('#roll'); ok('Roll adds a dot and keeps the type', dots() == 2 and about().startswith('Tonal'))
    first = name(); g.click('#mutate'); second = name(); g.click('#mutate')
    ok('mutations are b, then c', second == first + 'b' and name() == first + 'c', name())
    g.click('#dots button:nth-child(3)'); ok('an old dot comes back without reordering', name() == first and dots() == 4)
    g.click('#mutate'); ok('a second branch gets a new letter', name() == first + 'd', name())
    for _ in range(5): g.click('#roll')
    ok('history stops at six', dots() == 6)
    note = about().split(', ')[-1]
    g.click('[data-more]'); shot('kinds'); g.click('.kinds [data-n="4"]'); ok('Tonal menu rolls a Knock', about().startswith('Tonal knock'), about())
    types = {}
    for i, e in enumerate(['Kick', 'Tom', 'Donk', 'Snare', 'Perc', 'Metal', 'Hat']):
        g.click(f'[data-e="{i}"]'); n = g.locator('#types [data-t]').count()
        for t in range(1, n):
            g.click(f'#types [data-t="{t}"]'); want = g.inner_text(f'#types [data-t="{t}"]')
            types[e, want] = about()
            ok(f'{e} rolls {want}', about().startswith(want), about())
        fits = g.evaluate("(()=>{const r=document.getElementById('types').getBoundingClientRect(),c=[...document.querySelectorAll('#types>span')].map(e=>e.getBoundingClientRect());return c[0].left>=r.left-1&&c.at(-1).right<=r.right+1})()")
        ok(f'{e} types fit', fits)
    g.click('[data-e="3"]'); g.click('#types [data-t="1"]')
    g.click('#presets'); g.wait_for_timeout(150); shot('bank'); before = dots(); g.locator('#bank button').nth(4).click(); g.locator('#bank button').nth(6).click()
    ok('browsing presets fills one dot', dots() == min(6, before + 1) and g.is_visible('#bank'))
    g.keyboard.press('ArrowDown'); g.keyboard.press('Escape'); ok('Escape shuts the menu', not g.is_visible('#bank'))
    g.click('#keep'); g.click('#presets'); g.wait_for_timeout(100); ok('a saved preset is under Yours', g.inner_text('#bank h2 >> nth=0') == 'Yours' and name() in g.inner_text('#bank button >> nth=0'))
    g.click('#presets'); g.click('#keep'); g.click('#presets'); g.wait_for_timeout(100); ok('and can be taken out again', g.inner_text('#bank h2 >> nth=0') != 'Yours'); g.click('#presets')
    # Tweak
    g.click('#tweak'); g.wait_for_timeout(300)
    val = lambda k: g.inner_text(f'.kn[data-k="{k}"] output')
    for k in range(1, 8):
        a, n, d = val(k), name(), dots(); drag(f'.kn[data-k="{k}"] .turn', 0, 40 if g.evaluate(f"document.querySelector('.kn[data-k=\"{k}\"] .p').getAttribute('d').length") and k in (5,) else -40)
        c = val(k); g.dblclick(f'.kn[data-k="{k}"] .turn'); ok(f'knob {k} turns and goes back', a != c and val(k) == a and dots() == d, f'{a} {c} {val(k)}')
    drag('.kn[data-k="0"] .turn', 0, -24); ok('Tune moves in notes', val(0) != 'x' and about().split(', ')[-1] == val(0), about())
    tuned = val(0); drag('.kn[data-k="7"] .turn', 0, -60); g.hover('.kn[data-k="7"]'); g.click('.kn[data-k="7"] .lock'); held = val(7)
    g.click('#roll'); g.click('#mutate'); ok('a locked knob survives Roll and Mutate', val(7) == held, val(7) + held)
    lv = lambda: g.inner_text('#levelText')
    a = lv(); g.click('#louder'); g.click('#louder'); g.click('#quieter'); ok('Level steps by exactly 0.1', abs(float(lv()[1:-3]) - float(a[1:-3])) < 0.11 and lv() != a, a + lv())
    drag('#thumb', -60, 0); ok('Level drags in half dBs', lv().split(' ')[0][-1] in '05', lv()); g.dblclick('#fader', position={'x': 200, 'y': 20}); ok('double-click is 0 dB', lv() == '0.0 dB', lv())
    g.hover('#mutate'); ok('hover shows the Mutate slider', g.is_visible('#pop')); g.fill('#amt', '20'); ok('and it sets the amount', g.inner_text('#amtText') == '20%'); shot('pop'); g.mouse.move(5, 5); g.wait_for_timeout(600); ok('which goes away again', not g.is_visible('#pop'))
    g.click('[data-mode="1"]'); ok('Multi shows the keys', g.inner_text('[data-e="6"] small') == 'F#3')
    g.click('#beat'); g.wait_for_timeout(1500); shot('beat'); g.click('#beat')
    q = g.locator('#hero').bounding_box(); g.mouse.move(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); g.mouse.down(); g.wait_for_timeout(60); shot('hit'); g.mouse.up()
    with g.expect_download() as d: g.click('#save')
    path = d.value.path(); head = open(path, 'rb').read(44); ok('Save makes a WAV', head[:4] == b'RIFF' and pathlib.Path(path).stat().st_size > 2000, d.value.suggested_filename); print('     ', d.value.suggested_filename)
    g.wait_for_timeout(400); n = name(); g.reload(); g.wait_for_timeout(1200); ok('everything is still there after a reload', name() == n and g.is_visible('#inside') and lv() == '0.0 dB', name() + n)
    g.evaluate("localStorage.setItem('donkdev','{\"v\":1,\"sel\":99,\"eng\":[{\"hist\":[{\"kind\":4}]},null]}')"); g.reload(); g.wait_for_timeout(1000); ok('a damaged save still opens', name() != '')
    ok('the window never scrolls sideways', g.evaluate("ui=document.getElementById('ui'),ui.scrollLeft+ui.scrollTop") == 0)
    ok('no errors', not errors, errors)
    b.close()
print('\nAll good' if not bad else f'\n{len(bad)} failed'); sys.exit(bool(bad))
