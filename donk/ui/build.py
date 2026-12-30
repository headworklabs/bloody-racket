"""Builds Donk's interface into single files with nothing to download.

  dist/donk.html   goes inside the plugin
  dist/dev.html    the same interface in a browser, with a keyboard and a beat to try it on

Run `blood build . --target wasm32-unknown-unknown --emit cdylib -o donk.wasm` in ../engine first.
"""
import base64, json, pathlib, re
here = pathlib.Path(__file__).parent; src = here / 'src'
read = lambda n: (src / n).read_text(encoding='utf8')
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
wasm = b64(here / '../engine/donk.wasm')
font = "@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62%% 125%%;src:url(data:font/woff2;base64,%s) format('woff2')}" % b64(src / 'archivo.woff2')
squeeze = lambda n: json.dumps(json.loads(read(n)), separators=(',', ':'))

def page(title, head, body, scripts):
    code = '\n'.join(scripts)
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title><meta name="viewport" content="width=device-width,initial-scale=1">{head}
<style>{font}
{read('style.css')}</style></head><body>
{body}
<script>
{{
{code}
}}
</script></body></html>'''

core = [read('data.js'), 'const FACTORY = %s;\nconst DEFAULTS = %s;' % (squeeze('presets.json'), squeeze('defaults.json')), read('engine.js'), read('app.js')]
load = 'const WASM = Uint8Array.from(atob("%s"), (c) => c.charCodeAt(0));\n' % wasm + read('boot.js')
stage = '<div id="stage" class="stage">' + read('index.html') + '</div>'
(here / 'dist').mkdir(exist_ok=True)
plugin = page('Donk', '', stage, core + [read('host-plugin.js'), load, 'launch(pluginHost, fitWindow);'])
assert plugin.isascii(), 'Web views disagree about encodings: escape anything beyond plain ASCII'
(here / 'dist/donk.html').write_text(plugin, encoding='utf8')
dev = read('dev.html').split('<!--split-->')
(here / 'dist/dev.html').write_text(page('Donk Dev', dev[0], dev[1].replace('@@UI@@', stage), core + [read('host-web.js'), load, read('dev.js')]), encoding='utf8')
print({p.name: p.stat().st_size for p in (here / 'dist').iterdir()})
