import { defineConfig } from 'vite';
export default defineConfig({
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  root: 'client', base: './',
  build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input: { main: 'client/index.html', admin: 'client/admin.html', tiles: 'client/tiles.html', mobile: 'client/mobile.html' } } },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } },
});
