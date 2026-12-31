import console from 'node:console';
import process from 'node:process';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

// Bundle baseline in bytes: [minified, gzipped].
const baseline = {
  'isolate.js': [285, 213],
  'isolate.cjs': [928, 476],
  'index.js': [835, 451],
  'react.js': [1611, 788],
  'index.cjs': [1503, 731],
  'react.cjs': [2542, 1080],
  'index.global.js': [1294, 684],
};

for (const [file, limits] of Object.entries(baseline)) {
  // ESM entries import shared chunks. The other builds are standalone.
  const esm = file === 'index.js' || file === 'react.js';
  const { outputFiles } = await build({
    entryPoints: ['dist/' + file],
    ...(esm && { bundle: true, format: 'esm', external: ['react'] }),
    target: 'es2019',
    minify: true,
    write: false,
  });
  const bytes = outputFiles[0].contents;
  const sizes = [bytes.length, gzipSync(bytes, { level: 9 }).length];
  for (const [i, label] of ['minified', 'gzip'].entries()) {
    const limit = Math.floor(limits[i] * 1.05);
    const message = `${file} ${label}: ${sizes[i]} bytes (limit ${limit})`;
    if (sizes[i] > limit) {
      console.error('Size regression:', message);
      process.exitCode = 1;
    } else {
      console.log(message);
    }
  }
}
