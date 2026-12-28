import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Один самодостатній dist/index.html: відкривається подвійним кліком, без сервера й інтернету.
// cacheDir за портом: кілька сесій запускають dev-сервер одночасно й не псують одна одній кеш.
const port = process.argv[process.argv.indexOf('--port') + 1] || 'main';
export default defineConfig({
  base: './',
  cacheDir: `node_modules/.vite-${port}`,
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 }
});
