import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { publicServices } from './src/service-config';
import { securityPolicy } from './src/security-policy';
// Production builds only: the browser security policy as a <meta> tag (see src/security-policy.ts).
const securityHeader = (): Plugin => ({ name: 'ooooffice-security-policy', apply: 'build', transformIndexHtml: html => html.replace('<meta charset="UTF-8"/>', `<meta charset="UTF-8"/><meta http-equiv="Content-Security-Policy" content="${securityPolicy({ supabaseUrl: process.env.VITE_SUPABASE_URL || publicServices.supabaseUrl, serverUrl: process.env.VITE_SERVER_URL || publicServices.serverUrl })}"/><meta name="referrer" content="strict-origin-when-cross-origin"/>`) });
export default defineConfig({ plugins: [react(), securityHeader()], base: process.env.BASE_PATH || '/', build: { target: 'es2022', chunkSizeWarningLimit: 1800, rollupOptions: { output: { manualChunks(id) { if(id.includes('/@babylonjs/core/')) return 'office-3d'; if(id.includes('/livekit-client/')) return 'office-audio'; if(id.includes('/@supabase/')) return 'office-accounts'; } } } } });
