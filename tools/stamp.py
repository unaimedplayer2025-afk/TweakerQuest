# Stamp a version onto index.html so browsers fetch fresh code after each release.
# Usage: python3 tools/stamp.py VERSION
import re, sys
v = sys.argv[1]
p = 'index.html'; h = open(p).read()
files = ['audio.js', 'scenery.js', 'sprites.js']
imports = '{ "imports": { "three": "./vendor/three/three.module.min.js", ' + ', '.join(f'"./src/{f}": "./src/{f}?v={v}"' for f in files) + ' } }'
h = re.sub(r'<script type="importmap">.*?</script>', '<script type="importmap">' + imports + '</script>', h, flags=re.S)
h = re.sub(r'<script type="module" src="./src/main.js(\?v=[^"]*)?"></script>', f'<script type="module" src="./src/main.js?v={v}"></script>', h)
open(p, 'w').write(h)
print('stamped', v)
