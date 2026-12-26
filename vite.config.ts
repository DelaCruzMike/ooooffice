import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { publicServices } from './src/service-config';
import { securityPolicy } from './src/security-policy';
// Production builds only: the browser security policy as a <meta> tag (see src/security-policy.ts).
const securityHeader = (): Plugin => ({ name: 'ooooffice-security-policy', apply: 'build', transformIndexHtml: html => html.replace('<meta charset="UTF-8"/>', `<meta charset="UTF-8"/><meta http-equiv="Content-Security-Policy" content="${securityPolicy({ supabaseUrl: process.env.VITE_SUPABASE_URL || publicServices.supabaseUrl, serverUrl: process.env.VITE_SERVER_URL || publicServices.serverUrl })}"/><meta name="referrer" content="strict-origin-when-cross-origin"/>`) });
// Every build has its own name, and says so in version.json: an office that is still open sees that a newer one is live
// (src/app-update.ts). `apk` is the number of the Android installation file; android/add-to-website.sh fills it in.
const build = process.env.GITHUB_SHA?.slice(0, 12) || Date.now().toString(36);
const versionFile = (): Plugin => ({ name: 'ooooffice-version', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build, apk: 0 }) }); } });
export default defineConfig({ define: { __BUILD__: JSON.stringify(build) }, plugins: [react(), securityHeader(), versionFile()], base: process.env.BASE_PATH || '/', build: { target: 'es2022', chunkSizeWarningLimit: 1800, rollupOptions: { output: { manualChunks(id) { if(id.includes('/@babylonjs/core/')) return 'office-3d'; if(id.includes('/livekit-client/')) return 'office-audio'; if(id.includes('/@supabase/')) return 'office-accounts'; } } } } });
