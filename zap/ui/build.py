"""Builds Zap's interface into single files with nothing to download.

  dist/zap.html    goes inside the plugin
  dist/dev.html    the same interface in a browser, with a keyboard, a beat and a delay to try it on
"""
import base64, json, pathlib
here = pathlib.Path(__file__).parent; src = here / 'src'
read = lambda n: (src / n).read_text(encoding='utf8')
face = lambda family, weight, n: "@font-face{font-family:%s;font-weight:%s;src:url(data:font/woff2;base64,%s) format('woff2')}" % (family, weight, base64.b64encode((src / n).read_bytes()).decode())
fonts = '\n'.join([face('Bangers', 400, 'bangers.woff2')] + [face('"Barlow Semi Condensed"', w, f'barlow-{w}.woff2') for w in (500, 600, 700, 800)])

def page(title, head, body, scripts):
    code = '\n'.join(scripts)
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title><meta name="viewport" content="width=device-width,initial-scale=1">{head}
<style>{fonts}
{read('style.css')}</style></head><body>
{body}
<script>
{{
{code}
}}
</script></body></html>'''

core = [read('engine.js'), read('presets.js'), 'const DEFAULTS = %s;' % json.dumps(json.loads(read('defaults.json')), separators=(',', ':')), read('app.js'), read('boot.js')]
stage = '<div id="stage" class="stage">' + read('index.html') + '</div>'
(here / 'dist').mkdir(exist_ok=True)
plugin = page('Zap', '', stage, core + [read('host-plugin.js'), 'launch(pluginHost, fitWindow);'])
assert plugin.isascii(), 'Web views disagree about encodings: escape anything beyond plain ASCII'
(here / 'dist/zap.html').write_text(plugin, encoding='utf8')
dev = read('dev.html').split('<!--split-->')
# The dev page's own styles come last, so that the page can scroll.
(here / 'dist/dev.html').write_text(page('Zap Dev', '', dev[1].replace('@@UI@@', stage), core + [read('host-web.js'), read('dev.js')]).replace('</style></head>', '</style>' + dev[0] + '</head>', 1), encoding='utf8')
print({p.name: p.stat().st_size for p in (here / 'dist').iterdir()})
