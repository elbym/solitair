import { defineConfig } from 'vite';

// base './' erzeugt relative Pfade. So läuft der Build unter
// https://<user>.github.io/<repo>/ ohne den Repo-Namen fest einzutragen.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', sourcemap: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
