import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Multi-page static build: every module page needs its own entry here, or
// `vite build` will silently omit it from dist/. Add one line per new module.
export default defineConfig({
  base: '/matika/',
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        additionSubtraction20: resolve(
          import.meta.dirname,
          'modules/addition-subtraction-20/index.html',
        ),
      },
    },
  },
});
