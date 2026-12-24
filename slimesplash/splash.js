/* SlimeTrail shared logo splash v4 for Shark Attack: studio -> Shark title -> empty story-intro slot -> menu
   (WO-INTROS-T3103U-WIRE, t5383u / M-717469 / t3115u; gapless multi-video playlist; playback-start safety timer M-606082).
   ZERO tap gate: no "Tap to start" / "Tap to continue" prompt, and no tap is ever needed to advance.
   Story intro (WO-SHARK-T3115U-STORY-WIRE): slimesplash/shark-attack-story.mp4 plays BY DEFAULT after the title clip
   (studio -> Shark title -> story -> menu) with a visible "Tap to skip \u25B8" button from 0.0 s, code-drawn captions
   synced to the story video's currentTime, and still auto-flows straight into the menu with zero taps.
   SLIME_SPLASH_CONFIG.storyVideo: null / "" / false = no story; a string or { src } = that clip instead of the default.
   A playlist entry { src, story: true } also marks a story clip. A missing/failed story clip is skipped.
   Skip (tap anywhere, the skip button or any key) during the story fades to the menu in 0.3 s.
   Local files only, no network hosts, no ads.

   Media hook (set BEFORE this script loads):
     window.SLIME_SPLASH_CONFIG = {
       videos: ["./slimesplash/slimetrail-intro-landscape.mp4", "./slimesplash/shark-attack-intro-landscape.mp4"],
       storyVideo: null // or "./slimesplash/shark-story-intro.mp4" once approved
     };
     Default (no config): ["./slimesplash/slimetrail-intro-landscape.mp4", "./slimesplash/shark-attack-intro-landscape.mp4"], storyVideo: "./slimesplash/shark-attack-story.mp4".
     Disable video (image logo): { videos: [] } or { videoSrc: null } / { videoSrc: "" } without a videos array.
     Other keys: videoSrc, nextVideoSrc, imageSrc, soundSrc, durationMs, fadeMs, maxVideoMs (15000), safetyMs (1500). */
(function(){"use strict";
if(window.SlimeSplash)return;
var me=document.currentScript||document.querySelector('script[src*="splash.js"]');
var ds=(me&&me.dataset)||{};
var base=ds.base||((me&&me.getAttribute("src")||"slimesplash/splash.js").replace(/splash\.js(\?.*)?$/,""));
if(/^(blob|data):/.test(base))base="slimesplash/";
var cfg=window.SLIME_SPLASH_CONFIG||{};
function num(v,d){v=+v;return isFinite(v)&&v>0?v:d;}
function url(u,dflt){if(u===undefined||u===null||u==="")u=dflt;if(!u||typeof u!=="string")return null;return /^(blob:|data:|https?:|\/|\.\/|slimesplash\/)/.test(u)?u:base+u;}
var DEF_STUDIO="./"+base.replace(/^\.\//,"")+"slimetrail-intro-landscape.mp4";
var DEF_TITLE="./"+base.replace(/^\.\//,"")+"shark-attack-intro-landscape.mp4";
var DEF_STORY="./"+base.replace(/^\.\//,"")+"shark-attack-story.mp4";
// Story captions (beats.md timing table), drawn in code; windows are story-video seconds.
var STORY_CAPS=[{t0:0,t1:2.0,text:"A little shark."},{t0:2.0,t1:4.0,text:"Eat fish. Grow big!"},{t0:4.0,t1:5.8,text:"Now for sailboats!"},
 {t0:5.8,t1:7.4,text:"See the big tanker?"},{t0:7.4,t1:9.5,text:"Jump up and get it!"}];
var STORY_FADE0=8.7,STORY_FADE1=9.5,CAP_FADE_MS=150,STORY_SKIP_MS=300;
var STORY_VW=1920,STORY_VH=1080,STORY_BAR=96; // letterbox bars baked into the 1920x1080 story clip
function normEntry(item,defStory){
 if(!item)return null;
 if(typeof item==="string"){var u=url(item,null);return u?{src:u,story:!!defStory,showSkip:!!defStory}:null;}
 if(typeof item==="object"&&item.src){var u2=url(item.src,null);if(!u2)return null;var st=!!(item.story||defStory);return {src:u2,story:st,showSkip:!!(item.showSkip||st)};}
 return null;
}
var STORY_SLOT=null;
function playlist(){
 var out=[],i,disabled=false;
 if("videos" in cfg){
  if(!Array.isArray(cfg.videos)||cfg.videos.length===0)disabled=true;
  else for(i=0;i<cfg.videos.length;i++){var e=normEntry(cfg.videos[i],false);if(e)out.push(e);}
 }else if("videoSrc" in cfg){
  var first=cfg.videoSrc;
  if(first===false||first===null||first==="")disabled=true;
  else{
   var fe=normEntry(first,false);if(fe)out.push(fe);
   if(out.length&&cfg.nextVideoSrc){var n=cfg.nextVideoSrc;
    if(typeof n==="string"||!Array.isArray(n))n=[n];
    for(i=0;i<n.length;i++){var ne=normEntry(n[i],false);if(ne)out.push(ne);}}
  }
 }else{
  if(ds.video){var de=normEntry(ds.video,false);if(de)out.push(de);}
  else{out.push({src:DEF_STUDIO,story:false,showSkip:false},{src:DEF_TITLE,story:false,showSkip:false});}
 }
 var storyCfg=("storyVideo" in cfg)?cfg.storyVideo:DEF_STORY;
 var hasStory=false;for(i=0;i<out.length;i++){if(out[i].story){hasStory=true;break;}}
 if(!disabled&&storyCfg&&!hasStory){
  var se=normEntry(storyCfg,true);
  if(se){STORY_SLOT=se.src;out.push(se);}
 }else{
  for(i=0;i<out.length;i++){if(out[i].story){STORY_SLOT=out[i].src;break;}}
 }
 return out;
}
var ENTRIES=playlist();
var CLIPS=ENTRIES.map(function(e){return e.src;});
var MEDIA={videos:CLIPS.slice(),videoSrc:CLIPS[0]||null,storyVideo:STORY_SLOT,imageSrc:url(cfg.imageSrc,"logo3-neon-chosen-v1.jpg"),
 soundSrc:url(cfg.soundSrc,"logo-sound-3-neon-glow.mp3")};
var SOUND=ds.sound!=="0"&&ds.sound!=="false";
var HOLD_MS=num(cfg.durationMs,num(ds.hold,2000)),FADE_MS=num(cfg.fadeMs,num(ds.fade,450)),Z=+ds.z||2147483000;
var MAX_VIDEO_MS=num(cfg.maxVideoMs,15000),SAFETY_MS=num(cfg.safetyMs,1500);
var KEEP=["[data-update-banner]",".update-banner","#updateBanner","#update-banner"].concat((ds.keepAbove||"").split(",").map(function(s){return s.trim()}).filter(Boolean)).join(",");
var st="init",startedAt=0,fadeAt=0,waiters=[],lifted=[],sp,img=null,snd=null,skipBtn=null,mo=null,iv=0,holdT=0,safeT=0;
var audioState=SOUND?"pending":"off",mode=CLIPS.length?"video":"image";
var els=[null,null],act=0,ci=0,clipPlayed=false,clipStartAt=0,playedClips=[],fallbackWhy=null,wantMute=false;
var capEl=null,capIdx=-1,capPrev=-1,capSwapAt=0,capRaf=0,capLog=[],fadeMsUsed=FADE_MS,fadeWhy=null;
function mkVideo(){
 var v=document.createElement("video");v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");
 v.preload="auto";v.controls=false;v.disablePictureInPicture=true;v.muted=false;v.className="slsplash-clip";
 try{v.style.cssText="position:absolute;object-fit:contain;object-position:center;display:block;pointer-events:none;margin:0;padding:0;border:0;max-width:none;max-height:none;background:#000;"+
  "left:0;right:0;top:0;bottom:0;width:100%;height:100%;opacity:0;z-index:1;";}catch(e){}
 return v;}
function syncSkipUI(){
 if(!sp)return;
 var ent=ENTRIES[ci];
 var show=!!(mode==="video"&&ent&&ent.showSkip);
 if(show)sp.dataset.skip="1";else delete sp.dataset.skip;
 if(skipBtn)skipBtn.hidden=!show;
}
function build(){
 sp=document.createElement("div");sp.id="slsplash";sp.setAttribute("role","img");
 sp.setAttribute("aria-label","SlimeTrail Productions");sp.style.zIndex=String(Z);sp.dataset.mode=mode;
 img=document.createElement("img");img.src=MEDIA.imageSrc;img.alt="SlimeTrail Productions";img.draggable=false;sp.appendChild(img);
 if(mode==="video"){
  for(var k=0;k<2;k++){els[k]=mkVideo();sp.appendChild(els[k]);}
  els[0].src=CLIPS[0];els[0].autoplay=true;
  if(CLIPS.length>1){els[1].src=CLIPS[1];try{els[1].load();}catch(e){}}
  bindClip(els[0]);
  img.style.visibility="hidden";
 }
 skipBtn=document.createElement("button");skipBtn.type="button";skipBtn.className="slsplash-skip";
 skipBtn.textContent="Tap to skip \u25B8";skipBtn.setAttribute("aria-label","Tap to skip");skipBtn.hidden=true;
 skipBtn.addEventListener("pointerup",function(e){e.preventDefault();e.stopPropagation();fade("skip");});
 skipBtn.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();fade("skip");});
 sp.appendChild(skipBtn);
 capEl=document.createElement("div");capEl.className="slsplash-caption";capEl.setAttribute("aria-live","polite");capEl.hidden=true;
 for(var q=0;q<2;q++){var cs=document.createElement("span");cs.className="slsplash-cap-line";cs.style.opacity="0";capEl.appendChild(cs);}
 sp.appendChild(capEl);
 if(SOUND&&mode==="image"){snd=document.createElement("audio");snd.preload="auto";snd.src=MEDIA.soundSrc;sp.appendChild(snd);}
 (document.body||document.documentElement).appendChild(sp);
 document.documentElement.classList.add("slsplash-open");
 lift();mo=new MutationObserver(lift);mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden","style"]});
 iv=setInterval(lift,250);
 go();
}
function bindClip(v){
 v.onloadedmetadata=function(){if(v===els[act])armSafety();};
 v.onplaying=function(){if(v===els[act])began(v);};
 v.ontimeupdate=function(){if(v!==els[act])return;if(!clipPlayed&&v.currentTime>0)began(v);if(capEl&&!capEl.hidden&&isStory())capTick();};
 v.onended=function(){if(v===els[act])clipDone("ended");};
 v.onerror=function(){if(v===els[act])clipFail("error");};
}
function began(v){if(clipPlayed||st!=="show")return;clipPlayed=true;
 var ent=ENTRIES[ci]||{};
 playedClips.push({index:ci,src:CLIPS[ci],at:performance.now(),endedAt:0,story:!!ent.story});
 v.style.opacity="1";v.style.zIndex="2";
 syncSkipUI();
 if(ent.story)showCaption();else hideCaption();
 var other=els[1-act];
 if(other&&other!==v&&ci>0){
  other.style.opacity="0";other.style.zIndex="1";
  // Preload the next clip only AFTER the new active clip has visibly painted on top (zero flash).
  if(ci+1<CLIPS.length){try{other.autoplay=false;other.pause();other.src=CLIPS[ci+1];other.load();}catch(e){}}
 }
 armSafety();}
function isStory(){var ent=ENTRIES[ci];return !!(mode==="video"&&ent&&ent.story);}
function placeCaption(){if(!capEl||!sp)return;
 var W=sp.clientWidth||innerWidth,H=sp.clientHeight||innerHeight;
 var scale=Math.min(W/STORY_VW,H/STORY_VH),dh=STORY_VH*scale,offY=(H-dh)/2,bar=STORY_BAR*scale;
 var bottomBarTop=offY+dh-bar; // y of the top edge of the baked-in bottom letterbox bar
 var fs=Math.max(18,Math.min(34,H*0.066));
 capEl.style.fontSize=fs.toFixed(1)+"px";
 // Centre the caption on the bottom bar; if taller than the bar it grows upward ("just above" the bar).
 var ch=capEl.offsetHeight||fs*1.25;
 var top=bottomBarTop+(bar-ch)/2;
 if(top+ch>H-2)top=H-2-ch;
 capEl.style.top=Math.max(0,top).toFixed(1)+"px";
 capEl.dataset.barTop=bottomBarTop.toFixed(1);capEl.dataset.barH=bar.toFixed(1);}
function capIndexAt(t){for(var i=STORY_CAPS.length-1;i>=0;i--){if(t>=STORY_CAPS[i].t0)return i;}return 0;}
function capTick(){capRaf=0;
 if(!capEl||st!=="show"||!isStory()){hideCaption();return;}
 var v=els[act],t=v?v.currentTime:0,now=performance.now();
 var idx=capIndexAt(t),lines=capEl.children;
 if(idx!==capIdx){
  var fresh=capIdx<0;
  capPrev=fresh?-1:capIdx;capIdx=idx;capSwapAt=now;
  lines[1-0].style.transition="none";
  // line 0 holds the current caption, line 1 the outgoing one
  if(!fresh){lines[1].textContent=lines[0].textContent;}
  lines[0].textContent=STORY_CAPS[idx].text; // plain text only
  capLog.push({i:idx,text:STORY_CAPS[idx].text,currentTime:+t.toFixed(3),at:now,story:!!playedClips.length});
 }
 var k=Math.min(1,(now-capSwapAt)/CAP_FADE_MS);
 if(capPrev<0)k=1;
 var endFade=t>=STORY_FADE0?Math.max(0,1-(t-STORY_FADE0)/(STORY_FADE1-STORY_FADE0)):1;
 lines[0].style.opacity=String(k*endFade);
 lines[1].style.opacity=String(capPrev>=0?(1-k)*endFade:0);
 capEl.dataset.caption=String(capIdx+1);capEl.dataset.t=t.toFixed(3);capEl.dataset.opacity=(k*endFade).toFixed(3);
 if(!capRaf)capRaf=requestAnimationFrame(capTick);}
function showCaption(){if(!capEl)return;capEl.hidden=false;capIdx=-1;capPrev=-1;placeCaption();
 capTick();}
function hideCaption(){if(!capEl)return;capEl.hidden=true;if(capRaf){cancelAnimationFrame(capRaf);capRaf=0;}}
addEventListener("resize",function(){if(capEl&&!capEl.hidden)placeCaption();});
function lift(){if(st==="done")return;var els2;try{els2=document.querySelectorAll(KEEP);}catch(e){return;}
 for(var i=0;i<els2.length;i++){var el=els2[i];if(el===sp||sp.contains(el))continue;
  if(el.style.getPropertyValue("z-index")!==String(Z+1)||el.style.getPropertyPriority("z-index")!=="important"){
   if(!lifted.some(function(o){return o.el===el;}))lifted.push({el:el,z:el.style.getPropertyValue("z-index"),p:el.style.getPropertyPriority("z-index"),pos:el.style.position});
   if(getComputedStyle(el).position==="static")el.style.position="relative";
   el.style.setProperty("z-index",String(Z+1),"important");}}}
function unlift(){for(var i=0;i<lifted.length;i++){var o=lifted[i];if(!o.el||!o.el.style)continue;
 if(o.z)o.el.style.setProperty("z-index",o.z,o.p);else o.el.style.removeProperty("z-index");o.el.style.position=o.pos||"";}lifted=[];}
function inKeep(t){try{return !!(t&&t.closest&&t.closest(KEEP));}catch(e){return false;}}
function blocked(err){audioState=(err&&err.name==="NotAllowedError")?"blocked":"failed";}
function playSound(){if(!snd)return;try{snd.currentTime=0;var p=snd.play();
  if(p&&p.then)p.then(function(){audioState="playing";},blocked);else audioState="playing";}catch(e){blocked(e);}}
function playVideo(v){if(!v||st!=="show"||v!==els[act]||mode!=="video")return;
 try{v.muted=wantMute;var p=v.play();
  if(p&&p.then)p.then(function(){audioState=v.muted?"muted":"playing";},function(err){
   if(st!=="show"||v!==els[act])return;
   if(err&&err.name==="AbortError"){setTimeout(function(){if(st==="show"&&v===els[act]&&v.paused)mutedRetry(v);},300);return;}
   blocked(err);mutedRetry(v);});
  else audioState="playing";
 }catch(e){blocked(e);mutedRetry(v);}}
function mutedRetry(v){if(!v||st!=="show"||v!==els[act])return;
 wantMute=true;
 try{v.muted=true;var q=v.play();if(q&&q.then)q.then(function(){audioState="muted";},function(){clipFail("muted-play-failed");});}
 catch(e){clipFail("muted-play-threw");}}
// First clip failed: image logo fallback. Later clip failed: skip it and continue the playlist.
function clipFail(why){if(mode!=="video"||st!=="show")return;
 hideCaption();
 if(playedClips.length===0){videoFallback(why);return;}
 var v=els[act];try{v.pause();}catch(e){}
 clipDone("skip:"+why);}
function videoFallback(why){if(mode!=="video")return;
 mode="image";fallbackWhy=why;sp.dataset.mode="image";sp.dataset.fallback=why;syncSkipUI();clearTimeout(safeT);
 for(var k=0;k<2;k++){if(els[k]){try{els[k].pause();}catch(e){}els[k].style.display="none";}}
 if(img)img.style.visibility="";
 if(SOUND&&!snd){snd=document.createElement("audio");snd.preload="auto";snd.src=MEDIA.soundSrc;sp.appendChild(snd);if(st==="show")playSound();}
 if(st==="show"){clearTimeout(holdT);holdT=setTimeout(fade,HOLD_MS);}}
// Move to the next clip, or fade to the menu when the playlist is finished.
function clipDone(why){if(st!=="show"||mode!=="video")return;
 clearTimeout(safeT);
 var now=performance.now();
 if(playedClips.length&&playedClips[playedClips.length-1].index===ci&&!playedClips[playedClips.length-1].endedAt){
  playedClips[playedClips.length-1].endedAt=now;
 }
 var cur=els[act],nxt=ci+1;
 if(nxt>=CLIPS.length){fade();return;}
 ci=nxt;act=1-act;clipPlayed=false;clipStartAt=now;
 var v=els[act];
 cur.onloadedmetadata=null;cur.onplaying=null;cur.ontimeupdate=null;cur.onended=null;cur.onerror=null;
 v.onloadedmetadata=null;v.onplaying=null;v.ontimeupdate=null;v.onended=null;v.onerror=null;
 bindClip(v);
 if(!v.getAttribute("src")||v.src!==new URL(CLIPS[ci],location.href).href){v.src=CLIPS[ci];}
 try{v.currentTime=0;}catch(e){}
 syncSkipUI();
 hideCaption();
 // Keep the finished clip's last frame underneath until the next clip actually paints (no black/white flash).
 playVideo(v);
 armSafety();
}
function armSafety(){clearTimeout(safeT);if(st!=="show")return;
 var ms,v=els[act];
 if(mode==="video"&&v){
  if(clipPlayed){var rem=(isFinite(v.duration)&&v.duration>0)?(v.duration-v.currentTime)*1000:MAX_VIDEO_MS;ms=Math.max(0,Math.min(rem,MAX_VIDEO_MS))+SAFETY_MS;
   safeT=setTimeout(function(){clipDone("safety");},ms);return;}
  ms=Math.max(250,MAX_VIDEO_MS-(performance.now()-clipStartAt));
  safeT=setTimeout(function(){clipFail("preplay-timeout");},ms);return;
 }
 ms=Math.max(0,HOLD_MS-(performance.now()-startedAt))+SAFETY_MS;
 safeT=setTimeout(function(){fade();},ms);}
// Auto-start: runs from build(), no gesture required.
function go(){if(st!=="init")return;st="show";startedAt=clipStartAt=performance.now();sp.classList.add("shown");
 syncSkipUI();
 if(mode==="video")playVideo(els[0]);else{playSound();holdT=setTimeout(fade,HOLD_MS);}
 armSafety();}
function fade(why){if(st!=="show")return;
 var skipStory=(why==="skip"&&isStory());
 fadeMsUsed=skipStory?STORY_SKIP_MS:FADE_MS;fadeWhy=skipStory?"story-skip":(why||null);
 if(skipStory)sp.style.transition="opacity "+(STORY_SKIP_MS/1000)+"s ease";
 st="fade";fadeAt=performance.now();clearTimeout(holdT);clearTimeout(safeT);
 hideCaption();
 if(playedClips.length&&!playedClips[playedClips.length-1].endedAt)playedClips[playedClips.length-1].endedAt=fadeAt;
 sp.classList.add("out");
 var w=waiters;waiters=[];for(var i=0;i<w.length;i++){try{w[i]();}catch(e){setTimeout(function(){throw e;});}}
 try{dispatchEvent(new Event("slimesplash:done"));}catch(e){}
 setTimeout(end,fadeMsUsed);}

function end(){st="done";sp.hidden=true;document.documentElement.classList.remove("slsplash-open");clearInterval(iv);if(mo)mo.disconnect();unlift();
 try{for(var k=0;k<2;k++)if(els[k])els[k].pause();if(snd)snd.pause();}catch(e){}}
// Optional silent skip: a tap/key during the intro may end it early, but is never required.
function guard(e){if(st==="done"||st==="fade")return;if(inKeep(e.target))return;
 e.stopImmediatePropagation();if(e.cancelable&&e.type!=="pointerdown")e.preventDefault();
 if(e.type==="pointerup"||e.type==="click"||e.type==="touchend")fade("skip");}
["pointerdown","pointerup","pointermove","pointercancel","mousedown","mouseup","click","dblclick","touchstart","touchend","touchmove","contextmenu"].forEach(function(n){addEventListener(n,guard,{capture:true,passive:false});});
addEventListener("keydown",function(e){if(st==="done"||st==="fade"||inKeep(e.target))return;e.preventDefault();e.stopImmediatePropagation();if(e.key==="Enter"||e.key===" "||e.key==="Escape"||(isStory()&&!e.repeat&&e.key!=="Shift"&&e.key!=="Control"&&e.key!=="Alt"&&e.key!=="Meta"))fade("skip");},true);
addEventListener("keyup",function(e){if(st==="done"||st==="fade"||inKeep(e.target))return;e.stopImmediatePropagation();},true);
window.SlimeSplash={open:function(){return st!=="done";},state:function(){return st;},startedAt:function(){return startedAt;},tappedAt:function(){return startedAt;},fadedAt:function(){return fadeAt;},
 audio:function(){return snd||els[act];},audioState:function(){return audioState;},mode:function(){return mode;},media:MEDIA,playlist:function(){return CLIPS.slice();},
 storySlot:function(){return STORY_SLOT;},
 clipIndex:function(){return ci;},playedClips:function(){return playedClips.slice();},fallback:function(){return fallbackWhy;},
 sound:SOUND,HOLD_MS:HOLD_MS,FADE_MS:FADE_MS,autoplay:true,
 skip:function(){fade("skip");},fadeMsUsed:function(){return fadeMsUsed;},fadeWhy:function(){return fadeWhy;},
 captionLog:function(){return capLog.slice();},captionEl:function(){return capEl;},storyActive:function(){return isStory();},
 whenDone:function(fn){if(st==="fade"||st==="done")fn();else waiters.push(fn);}};
if(document.body)build();else document.addEventListener("DOMContentLoaded",build);
})();
