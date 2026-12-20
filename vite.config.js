import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  server: {
    host: '0.0.0.0',
    // Arena proxies the live preview through an e2b.app hostname.
    allowedHosts: ['.e2b.app'],
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        khet: fileURLToPath(new URL('./index.html', import.meta.url)),
        tournament: fileURLToPath(new URL('./tournament.html', import.meta.url)),
        puzzles: fileURLToPath(new URL('./puzzles.html', import.meta.url)),
        ...(process.env.KHET_PACKAGE_BUILD === '1' ? {} : {
          'raisaliky-match3': fileURLToPath(new URL('./archive/raisaliky-match3/index.html', import.meta.url)),
        }),
      },
    },
  },
});
