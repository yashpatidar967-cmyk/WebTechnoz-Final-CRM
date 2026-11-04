import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_APP_URL': JSON.stringify(
        process.env.APP_URL || 'https://ais-pre-elehi2hw4otxqqcatyhxqm-879353314200.asia-southeast1.run.app'
      ),
    },
    resolve: {
      alias: {
        '@': typeof import.meta.dirname !== 'undefined' ? import.meta.dirname : path.resolve(),
      },
    },
    server: {
      // HMR is disabled in AI Studio preview environment
      hmr: false,
      watch: null,
    },
  };
});
