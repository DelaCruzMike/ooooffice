// Temporary: asks the simulated phone's Chrome what it sees. Removed before release.
import {execSync} from 'node:child_process';import {writeFileSync} from 'node:fs';
const say=(t,x)=>console.log(`::error title=${t}::${String(typeof x==='string'?x:JSON.stringify(x)).replace(/%/g,'%25').replace(/\r?\n/g,' ').slice(0,2500)}`),W=ms=>new Promise(r=>setTimeout(r,ms));
const pages=await(await fetch('http://127.0.0.1:9333/json')).json(),page=pages.find(p=>p.type==='page'&&p.url.includes('ooooffice'))||pages[0];
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=()=>j(new Error('no connection to Chrome'));});
let n=0;const waiting=new Map(),lines=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){waiting.get(m.id)?.(m);waiting.delete(m.id);}else if(m.method==='Runtime.consoleAPICalled')lines.push(m.params.type+': '+m.params.args.map(a=>a.value??a.description??'').join(' ').slice(0,300));else if(m.method==='Runtime.exceptionThrown')lines.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).slice(0,400));else if(m.method==='Log.entryAdded')lines.push('log: '+m.params.entry.text.slice(0,300));};
const send=(method,params={})=>new Promise(r=>{const id=++n;waiting.set(id,r);setTimeout(()=>r({timeout:method}),20000);ws.send(JSON.stringify({id,method,params}));});
const ask=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});return r.result?.result?.value??r;};
const FACTS=`(async()=>{const q=t=>matchMedia(t).matches,c=document.querySelector('canvas'),g=c&&(c.getContext('webgl2')||c.getContext('webgl')),d=g&&g.getExtension('WEBGL_debug_renderer_info');let f=0,on=true;const t0=performance.now();(function k(){f++;on&&requestAnimationFrame(k)})();await new Promise(r=>setTimeout(r,5000));on=false;const css=[];for(const s of document.styleSheets)try{for(const r of s.cssRules)if(r.media)css.push((q(r.media.mediaText)?'YES ':'no ')+r.media.mediaText.slice(0,90)+' ['+r.cssRules.length+']')}catch{css.push('unreadable '+s.href)}return {url:location.href,inner:[innerWidth,innerHeight],screen:[screen.width,screen.height],dpr:devicePixelRatio,coarse:q('(pointer:coarse)'),fine:q('(pointer:fine)'),none:q('(pointer:none)'),anyCoarse:q('(any-pointer:coarse)'),anyFine:q('(any-pointer:fine)'),touches:navigator.maxTouchPoints,display:['fullscreen','standalone','browser'].filter(m=>q('(display-mode:'+m+')')),canvas:c&&[c.width,c.height],gl:g?(d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'webgl'):'NO WEBGL',lost:g&&g.isContextLost(),fps:Math.round(f/(performance.now()-t0)*10000)/10,css:css.join(' | ')}})()`;
await send('Runtime.enable');await send('Log.enable');await send('Page.enable');

// What the office itself draws: draw calls per frame, a colour from the middle, and the picture straight from its canvas.
const DRAW=`(async()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl2');if(!g.__n){g.__n={calls:0};for(const k of ['drawElements','drawArrays','drawElementsInstanced','clear']){const f=g[k].bind(g);g[k]=(...a)=>{g.__n.calls++;return f(...a);};}}g.__n.calls=0;await new Promise(r=>setTimeout(r,3000));const calls=g.__n.calls;return await new Promise(r=>requestAnimationFrame(()=>{const px=new Uint8Array(4);g.readPixels(c.width>>1,c.height>>1,1,1,g.RGBA,g.UNSIGNED_BYTE,px);window.__pic=c.toDataURL('image/jpeg',.55);r({callsIn3s:calls,middle:[...px],error:g.getError(),size:[c.width,c.height],busy:c.getAttribute('aria-busy')});}));})()`;
const shot=name=>writeFileSync(`shots/${name}.png`,execSync('adb exec-out screencap -p',{timeout:30000,maxBuffer:5e7}));
lines.length=0;await send('Emulation.setDeviceMetricsOverride',{width:915,height:412,deviceScaleFactor:0,mobile:true});
await send('Page.navigate',{url:'http://localhost:4173/'});const t0=Date.now(),story=[];
for(const at of [15,35,60,85]){await W(Math.max(0,t0+at*1000-Date.now()));story.push(at+'s '+JSON.stringify(await ask(DRAW)));}
say('drawing',story.join(' | '));
const pic=await ask('window.__pic');if(typeof pic==='string')writeFileSync('shots/4-canvas.jpg',Buffer.from(pic.split(',')[1],'base64'));
say('layout',await ask(`({inner:[innerWidth,innerHeight],fine:matchMedia('(pointer:fine)').matches,phone:getComputedStyle(document.querySelector('.touch-controls')).display,keysOnly:[...document.querySelectorAll('.keys-only')].map(e=>getComputedStyle(e).display).join()})`));
say('messages',lines.join(' || ')||'none');
await ask(`document.querySelector('[aria-label="Dismiss welcome"]')?.click()`);
// Control: can this simulated phone show any 3D canvas at all? A plain red one, in the corner.
await ask(`(()=>{const c=document.createElement('canvas');c.width=c.height=90;c.style.cssText='position:fixed;left:380px;top:180px;z-index:999;width:90px;height:90px;border:3px solid #000';document.body.append(c);const g=c.getContext('webgl2',{preserveDrawingBuffer:true});const k=()=>{g.clearColor(1,0,0,1);g.clear(g.COLOR_BUFFER_BIT);requestAnimationFrame(k)};k();})()`);
await W(5000);shot('3-branch');process.exit(0);
