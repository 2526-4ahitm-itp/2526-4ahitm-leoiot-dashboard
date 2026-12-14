// Bundles the server, the explorer modules it imports and its dependencies into
// one file, dist/server.js, so the image needs nothing but Node.js.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/server.ts'],
  outfile: 'dist/server.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  // Some dependencies still call require(); give the ESM bundle one
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  logLevel: 'info',
});
