#!/usr/bin/env node
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(here, 'dist');
mkdirSync(distDir, { recursive: true });

await esbuild.build({
  entryPoints: [resolve(here, 'src/extension.mjs')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  external: ['vscode'],
  outfile: resolve(distDir, 'extension.js'),
  sourcemap: false,
  minify: true,
});

// Copy sql.js WASM binary beside dist/extension.js so the VSIX is 100% self-contained.
copyFileSync(
  resolve(here, 'node_modules/sql.js/dist/sql-wasm.wasm'),
  resolve(distDir, 'sql-wasm.wasm'),
);

console.log('Built packages/extension/dist/extension.js + sql-wasm.wasm');
