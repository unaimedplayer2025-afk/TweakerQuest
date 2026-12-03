import base64, re, subprocess, sys, os, shutil
src = sys.argv[1]; out = sys.argv[2]
work = '/tmp/offline-work'
shutil.rmtree(work, ignore_errors=True); shutil.copytree(src, work, ignore=shutil.ignore_patterns('*.zip','preview*'))
def datauri(rel):
    b = open(os.path.join(work, rel.lstrip('./')), 'rb').read()
    return 'data:image/jpeg;base64,' + base64.b64encode(b).decode()
# inline scene images into scenery.js
p = os.path.join(work, 'src/scenery.js'); s = open(p).read()
s = re.sub(r"'(\./assets/bg/scenes/[a-z]+\.jpg)'", lambda m: "'" + datauri(m.group(1)) + "'", s)
open(p, 'w').write(s)
# inline the gameplay track (MP3 plays in every browser) into audio.js
p = os.path.join(work, 'src/audio.js'); s = open(p).read()
mp3 = 'data:audio/mpeg;base64,' + base64.b64encode(open(os.path.join(work, 'audio/gameplay.mp3'), 'rb').read()).decode()
s = s.replace("game: 'audio/gameplay'", "game: '" + mp3 + "'")
boss = 'data:audio/mpeg;base64,' + base64.b64encode(open(os.path.join(work, 'audio/boss2.mp3'), 'rb').read()).decode()
s = s.replace("boss: 'audio/boss2'", "boss: '" + boss + "'")
open(p, 'w').write(s)
# inline the boss cutscene video into main.js
p = os.path.join(work, 'src/main.js'); s = open(p).read()
vid = 'data:video/mp4;base64,' + base64.b64encode(open(os.path.join(work, 'video/boss-cutscene.mp4'), 'rb').read()).decode()
s = s.replace("const CUTSCENE_SRC = 'video/boss-cutscene.mp4';", "const CUTSCENE_SRC = '" + vid + "';")
open(p, 'w').write(s)
subprocess.run(['/tmp/pw/node_modules/.bin/esbuild', os.path.join(work, 'src/main.js'), '--bundle', '--format=iife', '--minify',
  '--alias:three=' + os.path.join(work, 'vendor/three/three.module.min.js'), '--outfile=' + os.path.join(work, 'bundle.js'), '--log-level=warning'], check=True)
js = open(os.path.join(work, 'bundle.js')).read().replace('</script', '<\\/script')
h = open(os.path.join(work, 'index.html')).read()
h = h.replace("url('./assets/bg/scenes/title.jpg')", "url('" + datauri('./assets/bg/scenes/title.jpg') + "')")
h = re.sub(r'<script type="importmap">.*?</script>\n?', '', h, flags=re.S)
h = re.sub(r'<script type="module" src="./src/main.js(\?v=[^"]*)?"></script>', lambda m: '<script>\n' + js + '\n</script>', h)
open(out, 'w').write(h)
print(out, round(len(h)/1e6, 2), 'MB')
