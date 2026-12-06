import { INTRO_TOTAL_MS } from './intro-machine.ts';

// Once-per-session eligibility is decided by this pre-paint bootstrap,
// never on the server: it sets data-tuw-intro on <html> only for eligible
// homepage document visits, and the overlay stays hidden without it — so
// no-JS, blocked-script or storage-unavailable visits keep the storefront.
export const INTRO_SEEN_KEY = 'tuw_intro_seen';

/** Runs while parsing, before first paint/hydration: owns eligibility,
 *  skip/inert/focus handling; the reveal itself stays CSS-driven. */
export function buildIntroBootstrapScript(): string {
  return `(function(){try{
if(window.__tuwIntroBootstrapped){return;}window.__tuwIntroBootstrapped=true;
if(document.readyState!=="loading"){return;}
if(window.location.pathname!=="/"){return;}
var KEY="${INTRO_SEEN_KEY}";var TOTAL=${INTRO_TOTAL_MS};
function isSeen(){
try{if(window.sessionStorage.getItem(KEY)==="1"){return true;}}catch(e){return true;}
try{return (";"+document.cookie).indexOf(";"+KEY+"=1")>=0;}catch(e){return false;}
}
function markSeen(){
try{window.sessionStorage.setItem(KEY,"1");}catch(e){}
try{document.cookie=KEY+"=1; path=/; SameSite=Lax";}catch(e){}
}
if(isSeen()){return;}
var reduced=false;
try{reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){}
if(reduced){markSeen();return;}
var root=document.documentElement;
root.setAttribute("data-tuw-intro","on");
var active=true;var inerted=[];
function cleanup(){
for(var i=0;i<inerted.length;i++){inerted[i].removeAttribute("inert");}
inerted=[];
}
function dismiss(){
if(!active){return;}
active=false;
var wasInOverlay=false;
try{var ov0=document.querySelector(".intro-shutter-wrap");wasInOverlay=!!(ov0&&document.activeElement&&ov0.contains(document.activeElement));}catch(e){}
markSeen();
root.removeAttribute("data-tuw-intro");
cleanup();
if(wasInOverlay){try{var m=document.querySelector("#main-content");if(m){m.focus({preventScroll:true});}}catch(e){}}
}
function arm(){
if(!active){return;}
var ov=document.querySelector(".intro-shutter-wrap");
if(!ov){return;}
var kids=document.body.children;
for(var i=0;i<kids.length;i++){
var el=kids[i];
if(el.tagName==="SCRIPT"){continue;}
if(el===ov||el.contains(ov)){continue;}
el.setAttribute("inert","");inerted.push(el);
}
try{var b=ov.querySelector("button");if(b){b.focus({preventScroll:true});}}catch(e){}
window.setTimeout(dismiss,TOTAL+400);
}
document.addEventListener("keydown",function(e){
if(!active){return;}
if(e.key==="Escape"){dismiss();return;}
if(e.key==="Tab"){
e.preventDefault();
try{var b=document.querySelector(".intro-shutter-wrap button");if(b){b.focus({preventScroll:true});}}catch(err){}
}
},true);
document.addEventListener("click",function(e){
if(!active){return;}
var t=e.target;
if(t&&t.closest&&t.closest(".intro-shutter-wrap")){dismiss();}
},true);
window.addEventListener("pagehide",function(){
if(active){active=false;markSeen();root.removeAttribute("data-tuw-intro");cleanup();}
});
window.addEventListener("pageshow",function(e){
if(e.persisted&&root.hasAttribute("data-tuw-intro")){dismiss();}
});
document.addEventListener("animationend",function(e){
if(active&&(e.animationName||"")==="tuw-intro-overlay-end"){dismiss();}
},true);
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",arm);}else{arm();}
}catch(err){try{document.documentElement.removeAttribute("data-tuw-intro");}catch(e2){}}
})();`;
}
