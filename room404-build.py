"""يبني النسخة ذات الملف الواحد وملف ZIP:  python3 room404-build.py"""
import base64, os, re, zipfile, json
R = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(R, 'room404')
rd = lambda p: open(os.path.join(G, p), encoding='utf-8').read()
b64 = lambda p, m: f'data:{m};base64,' + base64.b64encode(open(os.path.join(G, p), 'rb').read()).decode()
html = rd('index.html')
css = re.sub(r'url\(\.\./(assets/fonts/[^)]+)\)', lambda m: f'url({b64(m[1], "font/woff2")})', rd('css/style.css'))
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>' + css + '</style>')
html = html.replace('assets/icon-180.png', b64('assets/icon-180.png', 'image/png'))
imgs = {f: b64('assets/img/' + f, 'image/jpeg') for f in sorted(os.listdir(os.path.join(G, 'assets/img')))}
html = html.replace('<script src="js/data.js">', '<script>window.EMBED=' + json.dumps(imgs) + '</script>\n<script src="js/data.js">')
html = re.sub(r'<script src="(js/[^"]+)"></script>', lambda m: '<script>\n' + rd(m[1]) + '</script>', html)
assert 'src="js/' not in html
out = os.path.join(R, 'ROOM404.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in os.walk(G):
        for f in sorted(fs): p = os.path.join(d, f); z.write(p, os.path.relpath(p, R).replace('room404', 'ROOM404', 1))
    z.writestr('ROOM404/ROOM404-standalone.html', html)
print(round(os.path.getsize(out) / 1e6, 1), 'MB', len(imgs), 'images', round(len(html) / 1e6, 1), 'MB standalone')
