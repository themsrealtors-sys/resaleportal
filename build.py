"""Rebuilds worker.js from the files in src/. Run:  python3 build.py
Edit the design in src/page.html and the server logic in src/worker.template.js,
then run this and upload/deploy the new worker.js."""
import base64, json
b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
page = open('src/page.html', encoding='utf-8').read()
tpl = open('src/worker.template.js', encoding='utf-8').read()
out = (tpl.replace('__PAGE__', json.dumps(page, ensure_ascii=False))
          .replace('__LOGO__', b64('src/logo.webp'))
          .replace('__HERO__', b64('src/hero.webp')))
open('worker.js', 'w', encoding='utf-8').write(out)
print('worker.js written,', len(out), 'characters')
