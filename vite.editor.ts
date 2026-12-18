import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: process.env.ANDI_BUILD_DIR ?? 'dist',
    emptyOutDir: false,
    rolldownOptions: {
      input: ['editor/index.html', 'editor/node_editor.html'].map(file => resolve(file)),
    },
  },
});
