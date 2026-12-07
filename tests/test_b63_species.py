# b63: 20 real shark species. Every pick: starts in its home zone, always-bigger rule, eat-smaller, mouth-only kills, filter feeders harmless.
# Sea sharks: species follow the depth zone and real size. Pick screen: 20 picks, chips >= 48 px, sideways list fits 915x412.
# Run: python3 tests/test_b63_species.py  (SA_PORT63, default 8963; SA_CHROME=path to a Chrome if Playwright's own is missing)
import subprocess,sys,os,time,json
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('SA_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=int(os.environ.get('SA_PORT63','8963'));URL=f'http://127.0.0.1:{PORT}/?test=1'
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8)
ok=bad=0
def check(c,m):
  global ok,bad
  print(('PASS ' if c else 'FAIL ')+m);ok+=bool(c);bad+=not c
rd=lambda n:open(os.path.join(ROOT,n)).read()
check(json.loads(rd('version.json'))['build']=='63' and 'content="63"' in rd('index.html') and 'game.js?v=63' in rd('index.html') and 'game.js?v=63' in rd('sw.js'),'[read] build 63 everywhere (cache sharkattack-v63)')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('SA_CHROME') or None,args=['--no-sandbox'])
  cx=b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True,bypass_csp=True,service_workers='block');pg=cx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto(URL);pg.wait_for_function('!!window.__sa',timeout=30000);pg.wait_for_timeout(300);pg.touchscreen.tap(457,200);pg.wait_for_function('window.SlimeSplash&&!SlimeSplash.open()',timeout=15000)
  J=lambda s,a=None:pg.evaluate(s,a)
  keys=J('__sa.SHK');check(len(keys)>=20 and keys[:3]==['white','hammer','tiger'],f'{len(keys)} species, the old three first')
  res=J('''()=>{const A=__sa,out=[];for(const k of A.SHK){const T=A.TYPES[k];A.startAs(k,"endless");A.god=true;const s=A.shark,z0=A.zoneOf(s.y);
     A.sim(4,null);let near=0,tot=0;for(let i=0;i<12;i++){A.sim(1,null);tot++;if(A.apexNear()>0)near++}
     // eat-smaller: a small fish at the mouth is eaten
     A.clearFood();const sc=A.score;const fi=A.placeFishAtMouth(0,"fish");A.fish[fi].s=A.bite()*.5;for(let i=0;i<6;i++)A.sim(1/60,null);const ate=A.score>sc;
     // mouth-only: a hunter 2x your bite; body contact = shove, mouth on you = eaten
     const hunter=A.SHK.findIndex(q=>!A.TYPES[q].filter);const place=(mouthOn,idx)=>{A.clearFood();A.startAs(k,"endless");A.god=true;A.sim(3.3,null);const f=A.fish[1];A.setCreature(f,A.bite()*2,"shark");f.spc=f.pal=idx;f.harmless=!!A.TYPES[A.SHK[idx]].filter;f.band=[A.SURF+6,Infinity];f.rest=99;f.vx=1;f.vy=0;f.apex=true;
        const len=f.s*2.5;s.ang=0;s.vx=s.vy=0;s.spd=0;if(mouthOn){f.x=s.x-len*.44;f.y=s.y-len*.06}else{/* body touches you from below, its mouth stays away */const rr=s.L*.32+f.s*.9;f.x=s.x;f.y=s.y+rr*.8}A.god=false;A.sim(1/60,()=>{f.vx=1;f.vy=0;s.ang=0});const dead=A.state!=="play";return dead};
     const byMouth=place(true,hunter),byBody=place(false,hunter),byWhale=place(true,A.SHK.indexOf("whale"));
     out.push({k,zone:T.zone,z0,near,tot,ate,byMouth,byBody,byWhale})}return out}''')
  for r in res:
    check(r['z0']==r['zone'] and r['near']>=r['tot']-2 and r['ate'] and r['byMouth'] and not r['byBody'] and not r['byWhale'],
      f"pick {r['k']:9s}: starts in zone {r['z0']} (home {r['zone']}); bigger hunter near {r['near']}/{r['tot']} s; eats smaller {r['ate']}; mouth kills {r['byMouth']}; body shove only {not r['byBody']}; whale shark harmless {not r['byWhale']}")
  # sea sharks: species by zone and real size
  sea=J('''()=>{const A=__sa;A.startAs("white","endless");A.god=true;const out={wrong:0,n:0,byZone:{},corr:[],pool:[]};for(const z of [0,1,2,3]){const dR=[.9,2.2,3.3,4.3][z];const s=A.shark;s.y=A.SURF+(A.BED-A.SURF)*dR;A.camY=s.y-innerHeight/2;
     const pairs=[];for(let i=0;i<1500;i++){const f=A.fish[i%A.fish.length];A.spawnFish(f,false);if(f.kind!=="shark"||f.off)continue;out.n++;const T=A.TYPES[A.SHK[f.spc]];if(T.zone!==A.zoneOf(f.y))out.wrong++;(out.byZone[A.zoneOf(f.y)]=out.byZone[A.zoneOf(f.y)]||{})[A.SHK[f.spc]]=1;const dg=1+A.CREATURES.DEPTH_K*Math.max(0,A.depthRaw(f.y)-A.LAYERS.MID),zl=A.SHK.filter(q=>A.TYPES[q].zone===T.zone&&!A.TYPES[q].filter).map(q=>A.TYPES[q].len);if(!T.filter){pairs.push([f.s/(A.bite()*dg),T.len/Math.max(...zl)]);out.pool.push(pairs[pairs.length-1])}}
     const rk=a=>{const o=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=[];o.forEach((q,i)=>r[q[1]]=i);return r},a=rk(pairs.map(q=>q[0])),c=rk(pairs.map(q=>q[1])),n=pairs.length,ma=(n-1)/2;let num=0,da=0,dc=0;for(let i=0;i<n;i++){num+=(a[i]-ma)*(c[i]-ma);da+=(a[i]-ma)**2;dc+=(c[i]-ma)**2}out.corr.push(n>5?num/Math.sqrt(da*dc):null)}
     {const pairs=out.pool,rk=a=>{const o=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=[];o.forEach((q,i)=>r[q[1]]=i);return r},a=rk(pairs.map(q=>q[0])),c=rk(pairs.map(q=>q[1])),n=pairs.length,ma=(n-1)/2;let num=0,da=0,dc=0;for(let i=0;i<n;i++){num+=(a[i]-ma)*(c[i]-ma);da+=(a[i]-ma)**2;dc+=(c[i]-ma)**2}out.pooled=num/Math.sqrt(da*dc);delete out.pool}
     out.byZone=Object.fromEntries(Object.entries(out.byZone).map(([z,o])=>[z,Object.keys(o)]));return out}''')
  print(json.dumps(sea))
  check(sea['n']>50 and sea['wrong']==0,f"{sea['n']} sea sharks spawned, {sea['wrong']} outside their species' zone")
  check(sea['pooled']>0.5,f"bigger sharks are the bigger species: rank correlation of size (vs your bite, depth-adjusted) with real length (vs the zone's biggest) = {sea['pooled']:.2f} over all zones (per zone {[round(c,2) if c is not None else None for c in sea['corr']]})")
  check(all(len(v)>=2 for v in sea['byZone'].values()),'several species seen in each zone: '+str(sea['byZone']))
  # filter feeders never count as the always-bigger hunter
  r=J('''()=>{const A=__sa;A.startAs("hammer","endless");A.god=true;A.fish.forEach(f=>{f.off=true;f.x=-1e6});const s=A.shark,f=A.fish[0];A.setCreature(f,A.bite()*2.5,"shark");f.spc=f.pal=A.SHK.indexOf("whale");f.harmless=true;f.x=s.x+200;f.y=s.y;return A.apexNear()}''')
  check(r==0,'a whale shark does not count as the always-bigger hunter')
  # pick screen
  J('__sa.startAs("white","endless")');pg.evaluate('''()=>{document.getElementById("home")&&0}''')
  pk=J('''()=>{const st=document.getElementById("start");/* open the pick screen like a player */state0=0;document.querySelectorAll(".ui").forEach(u=>u.classList.add("hide"));st.onclick();const L=document.getElementById("pickList"),P=[...L.querySelectorAll(".pick")],card=document.querySelector(".pickcard").getBoundingClientRect();
     return {n:P.length,minH:Math.min(...P.map(e=>e.getBoundingClientRect().height)),scroll:L.scrollWidth>L.clientWidth,cardBottom:card.bottom,cardTop:card.top,modes:Math.min(...[...document.querySelectorAll(".mode,#pickBack")].map(e=>e.getBoundingClientRect().height))}}''')
  check(pk['n']>=20 and pk['minH']>=48 and pk['modes']>=48 and pk['scroll'] and pk['cardTop']>=0 and pk['cardBottom']<=412,f'pick screen: {pk}')
  check(not errs,'no page errors: '+str(errs[:2]))
  b.close()
finally:
  srv.terminate()
print(f'{ok} passed, {bad} failed');sys.exit(1 if bad else 0)
