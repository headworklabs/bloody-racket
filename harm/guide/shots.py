"""Takes the guide's screenshots from the real page, so they never go stale. Run from anywhere: python3 harm/guide/shots.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(HERE.parent / 'lab')))
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 900, 'height': 1000}, device_scale_factor=2)
    page.add_init_script('let r = 20270102; Math.random = () => (r = r * 16807 % 2147483647) / 2147483647;')   # the same roll every time
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
    page.wait_for_function('window.__ready')
    page.evaluate('document.fonts.ready'); page.wait_for_timeout(800)
    page.click('#smp'); page.wait_for_timeout(400)
    strip = page.locator('#strip').bounding_box(); y = strip['y'] + strip['height'] / 2   # drag the start to the second word
    page.mouse.move(strip['x'] + 5, y); page.mouse.down(); page.mouse.move(strip['x'] + strip['width'] * .2, y, steps=6); page.mouse.up(); page.wait_for_timeout(400)
    page.wait_for_timeout(2500); page.locator('#ui').screenshot(path=HERE / 'load.png')
    page.click('#done'); page.click('#engines [data-e="0"]'); page.wait_for_timeout(800)
    page.click('#types [data-t="2"]'); page.mouse.move(5, 5); page.wait_for_timeout(5000)
    page.locator('#ui').screenshot(path=HERE / 'harm.png')
    page.click('#tweak'); page.mouse.move(5, 5); page.wait_for_timeout(800)
    page.locator('#ui').screenshot(path=HERE / 'tweak.png')
