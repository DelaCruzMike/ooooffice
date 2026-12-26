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
let f=await ask(FACTS);say('live-facts',f);say('live-messages',lines.join(' || ')||'none');
lines.length=0;await send('Page.navigate',{url:'http://localhost:4173/'});await W(60000);
f=await ask(FACTS);say('branch-facts',f);say('branch-messages',lines.join(' || ')||'none');
const shot=name=>writeFileSync(`shots/${name}.png`,execSync('adb exec-out screencap -p',{timeout:30000,maxBuffer:5e7}));
await ask(`document.querySelector('[aria-label="Dismiss welcome"]')?.click()`);await W(6000);shot('3-branch');
say('branch-buttons',await ask(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>(b.getAttribute('aria-label')||b.textContent).trim()).join(', ')`));
process.exit(0);
