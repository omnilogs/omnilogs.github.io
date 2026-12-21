import hashlib
import os
import re

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
page = os.path.join(root, 'index.html')
html = open(page, encoding='utf-8').read()


def digest(path):
    with open(os.path.join(root, path), 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()[:8]


def css(m):
    return m.group(1) + m.group(2) + '?v=' + digest(m.group(2)) + m.group(3)


def js(m):
    return m.group(1) + m.group(2) + '?v=' + digest(m.group(2)) + m.group(3)


new = re.sub(r'(<link rel="stylesheet" href=")(css/[^"?]+)(?:\?v=[0-9a-f]+)?(">)', css, html)
new = re.sub(r'(<script src=")(js/[^"?]+)(?:\?v=[0-9a-f]+)?("></script>)', js, new)
if new != html:
    with open(page, 'w', encoding='utf-8') as f:
        f.write(new)
print('stamped' if new != html else 'unchanged')
