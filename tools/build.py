"""Build the public app: readable page + codes list in, encrypted app out.
usage: build.py astronomy-vocab.html codes.xlsx lock-folder   (all stay private)
lock-folder holds url.txt (address of the seller's sheet script) and secret.txt (the same secret as in that script).
Codes marked محبوس are left out, and every build uses a new content key."""
import base64, glob, hashlib, hmac, json, os, re, subprocess, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from openpyxl import load_workbook
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
ROUNDS = 100_000
LOCK, SECRET = (open(os.path.join(sys.argv[3], f)).read().strip() for f in ('url.txt', 'secret.txt'))
assert re.fullmatch(r'https?://\S+', LOCK) and len(SECRET) > 30
s = open(sys.argv[1], encoding='utf-8', newline='').read()
def cut(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, b)
b64 = lambda x: base64.b64encode(x).decode()

# 1. split: the last <script> is the lesson app, everything before is the shell
i = s.rindex('<script>const LOGO') if '<script>const LOGO' in s else s.rindex('<script>', 0, s.index('const LOGO='))
j = s.rindex('</script>'); app = s[i + 8:j]; s = s[:i] + '@@BOOT@@' + s[j + 9:]
logo = re.search(r'const LOGO="data:image/png;base64,([^"]+)"', app).group(1)
os.makedirs(R + 'icons', exist_ok=True); open(R + 'icons/logo.png', 'wb').write(base64.b64decode(logo))

# recordings: one encrypted file per pack. Key and name come from the sound itself, so an unchanged
# pack keeps its file and customers do not download it again. Only the app knows the keys.
live = {}
for f in ('keys2.json', 'keys.json'):
    try: live = json.loads(subprocess.check_output(['git', '-C', R, 'show', 'HEAD:' + f], stderr=subprocess.DEVNULL)); break
    except Exception: pass
m = re.search(r'^const PK=(.*);$', app, re.M); packs = json.loads(m.group(1)); audio = []
for p in packs.values():
    raw = base64.b64decode(p.pop('b')); k = hashlib.sha256(raw).digest(); enc = AESGCM(k).encrypt(bytes(12), raw, None)
    p['u'] = 'audio-' + hashlib.sha256(enc).hexdigest()[:12] + '.bin'; p['k'] = b64(k); audio.append(p['u'])
    open(R + p['u'], 'wb').write(enc)
app = app[:m.start(1)] + json.dumps(packs, ensure_ascii=False, separators=(',', ':')) + app[m.end(1):]
for f in glob.glob(R + 'audio-*.bin'):
    if os.path.basename(f) not in audio + live.get('audio', []): os.remove(f)

# 2. shell: ask the lock, not a written code
a = s.index("if(v===atob("); b = s.index("clear();void f.offsetWidth", a)
s = s[:a] + '''if(v){busy=1;clear();const g=f.querySelector('.go'),t=g.textContent;g.disabled=true;let r;try{r=await BEE.open(v,p=>g.textContent=p<0?'نتحققو من الكود…':p<100?'جاري التحضير '+p+'%':'لحظة…')}catch(x){r='net'}g.disabled=false;g.textContent=t;busy=0;
   if(r==='ok'){busy=1;i.blur();f.classList.add('open');let done=0;const enter=()=>{if(!done++)good()};try{hive(enter)}catch(x){const h=document.getElementById('hive');h&&h.remove();enter()}return}
   if(r==='net'||BEE.why(r)){e.textContent=BEE.why(r)||'ما قدرناش نكمّلو، تأكد من الإنترنت وعاود';e.classList.add('show');return}}
  ''' + s[b:]
cut('const go=()=>{if(busy)', 'const go=async()=>{if(busy)')
cut("active(){try{return localStorage.getItem(OK)==='1'}catch(e){return false}}", 'active(){return BEE.on}')
cut("keep(v){try{v?localStorage.setItem(OK,'1'):localStorage.removeItem(OK)}catch(e){}}", 'keep(v){if(!v)BEE.lock()}')
cut("const OK='bee-activated';\n", '')
cut('font-size:1.3rem;font-weight:600;letter-spacing:.2em', 'font-size:clamp(.95rem,4.4vw,1.2rem);font-weight:600;letter-spacing:.06em')
cut('<title>Bee Planner – BAC</title>', '<title>Bee Planner – BAC</title><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#070a1c"><link rel="icon" type="image/png" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Bee Planner"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
cut('@@BOOT@@', '<script>\n' + open(R + 'tools/boot.js', encoding='utf-8').read().replace('@@LOCK@@', LOCK) + '</script>')
k = s.rindex('</body>')
s = s[:k] + open(R + 'tools/install.html', encoding='utf-8').read() + s[k:]

# 3. encrypt the app once, then lock its key separately with each customer's code
key, iv, salt = AESGCM.generate_key(256), os.urandom(12), os.urandom(16)
data = iv + AESGCM(key).encrypt(iv, app.encode(), None)
name = 'content-' + hashlib.sha256(data).hexdigest()[:12] + '.bin'
# the published content stays one more release, for apps that are open during an update
for f in glob.glob(R + 'content-*.bin'):
    if os.path.basename(f) != live.get('content'): os.remove(f)
open(R + name, 'wb').write(data)
keys, off = {}, 0
for row in load_workbook(sys.argv[2]).active.iter_rows(min_row=4, max_col=6, values_only=True):
    if not row[1]: continue
    if row[5] == 'محبوس': off += 1; continue
    code = re.sub('[^A-Z0-9]', '', row[1].upper()); assert len(code) == 16, row[1]
    d = hashlib.pbkdf2_hmac('sha256', (code + ':' + b64(hmac.new(SECRET.encode(), code.encode(), 'sha256').digest())).encode(), salt, ROUNDS, 48); n = os.urandom(12)
    keys[b64(d[:16])] = b64(n + AESGCM(d[16:]).encrypt(n, key, None))
json.dump({'content': name, 'audio': audio, 'size': len(data), 'salt': b64(salt), 'rounds': ROUNDS, 'keys': dict(sorted(keys.items()))}, open(R + 'keys2.json', 'w'), indent=0)
assert s.count('__VERSION__') == 1
s = s.replace('__VERSION__', name); assert SECRET not in s
open(R + 'index.html', 'w', encoding='utf-8', newline='').write(s)
print(len(keys), 'active codes,', off, 'stopped,', name)
