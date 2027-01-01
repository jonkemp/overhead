import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { marked } from 'marked';
import pkg from '../package.json' with { type: 'json' };

const readme = await readFile('README.md', 'utf8');
const sections = new Map();
let current;
for (const token of marked.lexer(readme)) {
  if (token.type === 'heading' && token.depth === 2) {
    current = [];
    sections.set(token.text, current);
  } else {
    current?.push(token);
  }
}
const pages = [
  'When to use Overhead',
  'Install',
  'Quick start',
  'Cross-component commands',
  'Core API',
  'Delivery and errors',
  'React API',
  'Isolating optional listeners',
  'Browser script',
  'Compatibility',
  'Upgrading from 1.0.x to 1.1.0',
  'Runnable examples',
  'Performance',
];
let links = '';
let docs = '';
for (const title of pages) {
  const markdown = sections.get(title);
  if (!markdown) throw new Error('Missing README section: ' + title);
  const id = title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
  links += `<a href="#${id}">${title}</a>`;
  docs += `<section id="${id}"><h2>${title}</h2>${marked.parser(markdown)}</section>`;
}
const template = await readFile('site/index.html', 'utf8');
await mkdir('site/dist', { recursive: true });
await build({
  entryPoints: ['examples/plugins/main.tsx'],
  bundle: true,
  minify: true,
  jsx: 'automatic',
  outfile: 'site/dist/plugins.js',
});
await copyFile('dist/index.global.js', 'site/dist/overhead.js');
for (const file of ['style.css', 'playground.js']) {
  await copyFile('site/' + file, 'site/dist/' + file);
}
await writeFile(
  'site/dist/index.html',
  template
    .replace('{{version}}', pkg.version)
    .replace('<!-- links -->', links)
    .replace('<!-- docs -->', () => docs),
);
