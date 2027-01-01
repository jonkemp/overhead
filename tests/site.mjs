import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

test('the docs load the plugin editor once and retain drafts across toggles', async (t) => {
  const { window } = await JSDOM.fromFile('site/dist/index.html', {
    resources: 'usable',
    runScripts: 'dangerously',
  });
  t.after(() => window.close());
  await new Promise((resolve) =>
    window.addEventListener('load', resolve, { once: true }),
  );
  const find = (selector) => window.document.querySelector(selector);
  const bundle = 'script[src="plugins.js"]';
  assert.equal(find(bundle), null);
  const toggle = find('#plugins summary');
  assert.ok(toggle);
  toggle.click();
  await t.waitFor(() => assert.ok(find('#draft')));
  find('#save').click();
  await t.waitFor(() => assert.ok(find('#history button')));
  toggle.click();
  await t.waitFor(() => assert.equal(find('#plugins').open, false));
  toggle.click();
  await t.waitFor(() => assert.equal(find('#plugins').open, true));
  assert.equal(window.document.querySelectorAll(bundle).length, 1);
  assert.ok(find('#history button'));
});

test('React readers can find the typed command example and delivery rules', async (t) => {
  const { window } = await JSDOM.fromFile('site/dist/index.html');
  t.after(() => window.close());
  const doc = window.document;
  for (const id of [
    'when-to-use-overhead',
    'cross-component-commands',
    'delivery-and-errors',
  ]) {
    assert.ok(doc.querySelector('nav a[href="#' + id + '"]'), id);
    assert.ok(doc.getElementById(id), id);
  }
  assert.match(
    doc.querySelector('.editor pre:last-child').textContent,
    /createOverhead/,
  );
  assert.ok(
    doc.querySelector(
      '#cross-component-commands a[href*="jonkemp/recalculator"]',
    ),
  );
});

test('delivery guidance links to the Recalculator isolation example', async (t) => {
  const { window } = await JSDOM.fromFile('site/dist/index.html');
  t.after(() => window.close());
  const doc = window.document;
  const section = doc.querySelector('#isolating-optional-listeners');
  assert.ok(
    doc.querySelector(
      '#delivery-and-errors a[href="#isolating-optional-listeners"]',
    ),
  );
  assert.match(section.querySelector('pre').textContent, /isolate\(listener,/);
  assert.ok(section.querySelector('a[href$="/src/calculator/events.ts"]'));
  assert.ok(section.querySelector('a[href$="/tests/events.test.ts"]'));
});
