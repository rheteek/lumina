import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Separate vendor chunks load in parallel, cache across deploys and keep the app chunk small
        manualChunks: {
          react: ['react', 'react-dom'],
          firebase: ['firebase/compat/app', 'firebase/compat/auth', 'firebase/compat/database']
        }
      }
    }
  }
});
