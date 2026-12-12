import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The API server (npm run server) holds the database and the AI keys.
    // changeOrigin stays false so Host still matches the browser's Origin;
    // the server rejects writes where they differ (see checkOrigin).
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } },
  },
})
