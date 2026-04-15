import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: { port: 3001, proxy: { '/service': { target: 'http://47.83.141.235:8901', changeOrigin: true, rewrite: (p) => p.replace(/^\/service/, '') } } },
  build: { outDir: 'dist', assetsDir: 'assets' },
});
