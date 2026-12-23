import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// Strict Content-Security-Policy for production builds only: the dev server needs inline scripts for hot reload.
function contentSecurityPolicy(env: Record<string, string>): Plugin {
  const auth0 = env.VITE_AUTH0_DOMAIN ? `https://${env.VITE_AUTH0_DOMAIN}` : '';
  const api = env.VITE_API_BASE_URL ?? '';
  const tiles = 'https://tiles.openfreemap.org';
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    // MapLibre and React set inline style attributes.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${tiles}`,
    // Vite inlines very small font subsets as data: URLs.
    "font-src 'self' data:",
    `connect-src 'self' ${api} ${auth0} ${tiles}`,
    // MapLibre runs its workers from blob URLs.
    "worker-src 'self' blob:",
    // Auth0's silent login frame; nothing may be framed without it.
    auth0 ? `frame-src ${auth0}` : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]
    .map((directive) => directive.replace(/\s+/g, ' ').trim())
    .join('; ');
  return {
    name: 'oryo-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), contentSecurityPolicy(env)],
    // MapLibre and the offline country borders are large but load only with the map screens.
    build: { chunkSizeWarningLimit: 1100 },
    server: {
      port: 5173,
      strictPort: true,
      // The backend runs on :3000; same origin in development, so no CORS.
      proxy: { '/web': 'http://localhost:3000' },
    },
  };
});
