# t1855u (b63: no longer requires a forced apex spawn: natural big creatures may already cover it, e.g. picks that start in deep water): there is always a shark / sea monster bigger than you, at every size. Pretend phone 915x412 (Chromium).
# Run: python3 tests/test_t1855u_apex.py   (port SA_PORT1855, default 8971; SA_SHOTS=dir to save screenshots)
import subprocess,sys,os,time,json
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('SA_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=int(os.environ.get('SA_PORT1855','8971'));URL=f'http://127.0.0.1:{PORT}/?test=1';SH=os.environ.get('SA_SHOTS')
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8)
ok=bad=0
def check(c,m):
  global ok,bad
  print(('PASS ' if c else 'FAIL ')+m);ok+=bool(c);bad+=not c
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('SA_CHROME') or None,args=['--no-sandbox'])
  cx=b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True,bypass_csp=True,service_workers='block');pg=cx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto(URL);pg.wait_for_function('!!window.__sa',timeout=30000);pg.wait_for_timeout(300);pg.touchscreen.tap(457,200);pg.wait_for_timeout(250)
  J=lambda s,a=None:pg.evaluate(s,a)
  for hud in (1,3,6,10,14,40):
    r=J('''(hud)=>{const A=__sa;A.startAs("white","endless");A.god=true;A.setLevel(hud-1);A.respawnAll();const s=A.shark;s.x=A.camX+innerWidth/2;A.sim(4,null);
      let miss=0,tot=0,minD=1e9,seen=0,eaten=false;
      for(let i=0;i<60;i++){A.sim(1,null);if(A.state!=="play"){eaten=true;break}tot++;const n=A.apexNear();if(!n)miss++;
        for(const f of A.fish)if(!f.off&&f.apex){seen++;minD=Math.min(minD,Math.hypot(f.x-s.x,f.y-s.y)/ innerWidth)}}
      return {hud,tot,miss,eaten,apexSpawns:A.spawnStats.apex||0,maxRatio:Math.max(...A.fish.filter(f=>!f.off&&!f.tiny).map(f=>f.s/A.bite())),state:A.state}}''',hud)
    print(r)
    check(r['miss']<=r['tot']*.1,f'HUD {hud}: a bigger shark/monster near you in {r["tot"]-r["miss"]}/{r["tot"]} seconds, maxRatio {r["maxRatio"]:.2f}')
  # fairness: a fresh apex spawns far off screen and is not instantly deadly
  r=J('''()=>{const A=__sa;A.startAs("white","endless");A.setLevel(7);A.respawnAll();A.fish.forEach(f=>{f.off=true;f.x=-1e6});const s=A.shark;let d=[];for(let i=0;i<30;i++){const f=A.fish.find(q=>!q.apex);A.makeApex(f);d.push(Math.abs(f.x-s.x)/innerWidth);f.off=true;f.x=-1e6;f.apex=false}return {minDistW:Math.min(...d)}}''')
  check(r['minDistW']>=.6,f'fresh apex spawns >= .6 screen widths away (min {r["minDistW"]:.2f})')
  # rate: no more than a few apex alive at once
  r=J('''()=>{const A=__sa;A.startAs("white","endless");A.setLevel(9);A.respawnAll();let mx=0;for(let i=0;i<120;i++){A.sim(1,null);if(A.state!=="play")break;mx=Math.max(mx,A.fish.filter(f=>!f.off&&f.apex).length)}return mx}''')
  check(r<=2,f'at most {r} apex alive at once')
  # screenshots: small player and big player, with the bigger enemy in view
  for name,hud in (('small',1),('big',12)):
    J('''(hud)=>{const A=__sa;A.startAs("white","endless");A.god=true;A.setLevel(hud-1);A.respawnAll();A.fish.forEach(f=>{if(!f.apex){f.off=true;f.x=-1e6}});const s=A.shark;s.x=A.camX+innerWidth/2;s.y=Math.max(s.y,A.SURF+innerHeight*.9);A.sim(.3,null);
      const f=A.fish[0];A.makeApex(f);f.x=s.x+innerWidth*.28;f.y=s.y-20;f.vx=-5;f.vy=0}''',hud)
    pg.wait_for_timeout(250)
    if SH:pg.screenshot(path=os.path.join(SH,f'apex-{name}-hud{hud}.png'))
  check(not errs,'no page errors: '+str(errs[:2]))
  b.close()
finally:
  srv.terminate()
print(f'{ok} passed, {bad} failed');sys.exit(1 if bad else 0)
