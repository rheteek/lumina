import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), {
    name: 'android-insets',
    apply: (_, env) => env.mode === 'android',
    // Capacitor applies native system bar and keyboard padding in this mode.
    transformIndexHtml: html => html.replace(', viewport-fit=cover', '')
  }],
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
