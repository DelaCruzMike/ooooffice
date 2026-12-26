// The page people get as a link, ooooffice.org/app: puts their own kind of device first and offers the quickest way in.
const agent=navigator.userAgent,$=id=>document.getElementById(id);
const android=/Android/.test(agent),iphone=!android&&(/iPhone|iPad|iPod/.test(agent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),device=iphone?'iphone':android?'android':'computer';
const cards=[...document.querySelectorAll('[data-for]')],mine=cards.find(c=>c.dataset.for===device);
mine.classList.add('mine');cards[0].before(mine);

// Messenger, Viber, Instagram and the like open links in a small browser of their own, which cannot install apps.
if((iphone||android)&&/FBAN|FBAV|FB_IAB|Messenger|Instagram|Viber|Line\/|TikTok|musical_ly|; wv\)/.test(agent)){
  $('chat-app').hidden=false;
  if(android){const go=$('open-chrome');go.href=`intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;go.hidden=false;$('chat-app-how').textContent='';}
  else $('chat-app-how').textContent='Tap the menu in the corner and choose “Open in Safari” or “Open in browser”.';
}

// Chrome and Edge say when they can install it themselves; until then the written steps are there.
let offer=null;const button=$(android?'install-android':'install-computer');
addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;if(iphone)return;button.hidden=false;if(android)$('steps-android').hidden=true;});
button.addEventListener('click',async()=>{if(!offer)return;const asked=offer;offer=null;await asked.prompt();const {outcome}=await asked.userChoice;if(outcome!=='accepted'){button.hidden=true;if(android)$('steps-android').hidden=false;}});
addEventListener('appinstalled',()=>{button.hidden=true;$('done').hidden=false;$('done').scrollIntoView({block:'center'});});

// The installation file is only offered when this release has one.
fetch('version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(v&&v.apk>0){$('file').hidden=false;$('file').open=android;}}).catch(()=>{});
