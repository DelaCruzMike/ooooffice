// The website's Content-Security-Policy. GitHub Pages cannot send response headers, so the production build puts it
// in a <meta> tag (vite.config.ts); the dev server goes without, because Vite's hot reload needs inline scripts.
//
// It lets the page run only its own scripts (no inline or third-party script can run, even if text were ever
// injected), and talk only to the services it uses: Supabase (accounts), the office server on Render, LiveKit Cloud
// (voice) and Google Fonts. Anything new the site needs to reach must be added here, or the browser will block it.
export function securityPolicy(services:{supabaseUrl:string;serverUrl:string}){
 const origin=(url:string)=>{try{return new URL(url).origin;}catch{return '';}};
 const socket=(o:string)=>o.replace(/^http/,'ws');
 const supabase=origin(services.supabaseUrl),server=origin(services.serverUrl);
 const connect=["'self'",supabase,socket(supabase),server,socket(server),'https://*.livekit.cloud','wss://*.livekit.cloud','data:','blob:'].filter(Boolean);
 return [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob: mediastream:",
  `connect-src ${connect.join(' ')}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
 ].join('; ');
}
