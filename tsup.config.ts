import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: {
      index: 'src/index.ts',
      isolate: 'src/isolate.ts',
      react: 'src/react.tsx',
    },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2019',
    outDir: 'dist',
    external: ['react', 'react/jsx-runtime'],
  },
  {
    entry: ['src/index.ts'],
    format: ['iife'],
    globalName: 'Overhead',
    sourcemap: true,
    minify: false,
    target: 'es2019',
    outDir: 'dist',
    outExtension() {
      return {
        js: '.global.js',
      };
    },
  },
]);
