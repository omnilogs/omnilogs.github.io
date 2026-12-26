import base64
import os
import re
import sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'OmniLogs-single.html')
html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()


def read(path):
    with open(os.path.join(root, path), encoding='utf-8') as f:
        return f.read()


html = re.sub(r'<link rel="stylesheet" href="(css/[^"?]+)(?:\?v=[0-9a-f]+)?">', lambda m: '<style>' + read(m.group(1)) + '</style>', html)
html = re.sub(r'<script src="(js/[^"?]+)(?:\?v=[0-9a-f]+)?"></script>', lambda m: '<script>' + read(m.group(1)) + '</script>', html)
with open(os.path.join(root, 'logo.svg'), 'rb') as f:
    logo = 'data:image/svg+xml;base64,' + base64.b64encode(f.read()).decode()
html = html.replace('url(../logo.svg)', 'url(' + logo + ')')
html = html.replace('<link rel="preload" as="image" href="logo.svg" fetchpriority="high">\n', '')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print('built', out)
