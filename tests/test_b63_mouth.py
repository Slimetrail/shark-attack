# b63 look pass: the mouth hit point of EVERY species. A kill happens only at that species' own mouth point (its mouthPt), body contact never kills.
# Run: python3 tests/test_b63_mouth.py  (SA_PORT63MM, default 8964; SA_CHROME=path to a Chrome if Playwright's own is missing)
import subprocess,sys,os,time,json
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('SA_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=int(os.environ.get('SA_PORT63M','8964'));URL=f'http://127.0.0.1:{PORT}/?test=1'
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8)
ok=bad=0
def check(c,m):
  global ok,bad
  print(('PASS ' if c else 'FAIL ')+m);ok+=bool(c);bad+=not c
rd=lambda n:open(os.path.join(ROOT,n)).read()
check(json.loads(rd('version.json'))['build']=='63','[read] build 63 (cache sharkattack-v63)')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('SA_CHROME') or None,args=['--no-sandbox'])
  cx=b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True,bypass_csp=True,service_workers='block');pg=cx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto(URL);pg.wait_for_function('!!window.__sa',timeout=30000);pg.wait_for_timeout(300);pg.touchscreen.tap(457,200);pg.wait_for_function('window.SlimeSplash&&!SlimeSplash.open()',timeout=15000)
  J=lambda s,a=None:pg.evaluate(s,a)
  res=J('''()=>{const A=__sa,out=[];
   const probe=(k,idx,mode,v)=>{/* the hunter of species idx is placed in a chosen way next to you; returns true if you died */
     A.clearFood();A.startAs(k,"endless");A.god=true;A.sim(3.3,null);const s=A.shark,f=A.fish[1];A.setCreature(f,A.bite()*2,"shark");f.spc=f.pal=idx;f.harmless=!!A.TYPES[A.SHK[idx]].filter;f.band=[A.SURF+6,Infinity];f.rest=99;f.vx=1;f.vy=0;f.apex=true;
     s.ang=0;s.vx=s.vy=0;s.spd=0;f.x=0;f.y=0;const m=A.mouthPt(f),len=f.s*2.5,R=m[2]+s.L*.14;
     if(mode==="mouthAt"){f.x=s.x-(m[0]-f.x);f.y=s.y-(m[1]-f.y)+v*R}          /* its mouth point v*R above/below your spine (v=0 right on you) */
     else if(mode==="body"){f.x=s.x-len*v[0];f.y=s.y-len*v[1]}                    /* the point v of its body (fractions of its length from its middle) on you */
     A.god=false;A.sim(1/60,()=>{f.vx=1;f.vy=0;s.ang=0});return A.state!=="play"};
   for(let i=0;i<A.SHK.length;i++){const T=A.TYPES[A.SHK[i]],filt=!!T.filter,m=T.mouth||[.44,.06,.06];
     const atMouth=probe("white",i,"mouthAt",0),justIn=probe("white",i,"mouthAt",.6),justOut=probe("white",i,"mouthAt",1.5);
     const tail=probe("white",i,"body",[-.45,0]),belly=probe("white",i,"body",[-.2,.25]),back=probe("white",i,"body",[0,-.25]),headTop=probe("white",i,"body",[m[0],-.3]),headUnder=probe("white",i,"body",[m[0],.3]);
     out.push({k:A.SHK[i],filt,m,atMouth,justIn,justOut,tail,belly,back,headTop,headUnder})}
   /* and the player in a different species is eaten at the mouth by the same hunter */
   const k2=A.SHK[7],h2=A.SHK.findIndex(q=>!A.TYPES[q].filter);const cross=probe(k2,h2,"mouthAt",0);
   return {out,cross}}''')
  for r in res['out']:
    bodyK=[x for x in ('tail','belly','back','headTop','headUnder','justOut') if r[x]]
    if r['filt']:
      check(not any(r[x] for x in ('atMouth','justIn','justOut','tail','belly','back','headTop','headUnder')),f"{r['k']:9s} filter feeder: harmless, never kills (mouth or body)")
    else:
      check(r['atMouth'] and r['justIn'] and not bodyK,f"{r['k']:9s} mouth {r['m']}: kills with its mouth on you {r['atMouth']}, just inside the mouth radius {r['justIn']}; no kill when only body touches (tail/belly/back/head top/head under/just outside the mouth): {bodyK or 'none'}")
  check(len(res['out'])>=20,f"{len(res['out'])} species covered")
  check(res['cross'],'a different player shark is eaten at the mouth too')
  # the mouth point lies in the head, on the sprite
  mp=J('''()=>{const A=__sa;return A.SHK.map(k=>{const T=A.TYPES[k],m=T.mouth||[.44,.06,.06];return [k,m[0],m[1],m[2]]})}''')
  check(all(0.3<=m[1]<=.5 and abs(m[2])<=.12 and 0<m[3]<=.12 for m in mp),'every species\' mouth point sits in the front part of the body, near the middle line: '+str([(m[0],m[1]) for m in mp if not (0.3<=m[1]<=.5)]))
  check(not errs,'no page errors: '+str(errs[:2]))
  b.close()
finally:
  srv.terminate()
print(f'{ok} passed, {bad} failed');sys.exit(1 if bad else 0)
