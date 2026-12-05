import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: { port: 4173, host: true },
  assetsInclude: ['**/*.glb'],
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['procedural-animals'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.replace(/\\/g, '/').includes('/node_modules/')) {
            return 'vendor';
          }
        },
      },
    },
  },
}));
