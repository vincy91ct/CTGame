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
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('/node_modules/')) return;
          if (norm.includes('/node_modules/three/examples/')) return 'three-addons';
          if (norm.includes('/node_modules/three/')) return 'three-core';
          if (
            norm.includes('/node_modules/react/') ||
            norm.includes('/node_modules/react-dom/') ||
            norm.includes('/node_modules/scheduler/') ||
            norm.includes('/node_modules/@react-three/')
          ) {
            return 'react-vendor';
          }
          if (
            norm.includes('/node_modules/procedural-animals/') &&
            !norm.includes('/species/')
          ) {
            return 'animals-core';
          }
          return 'vendor';
        },
      },
    },
  },
}));
