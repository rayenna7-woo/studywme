import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Link previews need the site's full address. On Vercel it comes from the
 * production domain; elsewhere set SITE_URL, or the tags fall back to relative paths.
 */
function siteUrl(): Plugin {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const url = (process.env.SITE_URL ?? (vercelDomain ? `https://${vercelDomain}` : '')).replace(/\/+$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), siteUrl()],
  server: {
    // The API server (npm run server) holds the database and the AI keys.
    // changeOrigin stays false so Host still matches the browser's Origin;
    // the server rejects writes where they differ (see checkOrigin).
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } },
  },
})
