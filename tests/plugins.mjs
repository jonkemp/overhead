import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

test('editor plugins can detach, rejoin and restore a saved revision', async () => {
  const { window } = new JSDOM(
    readFileSync('examples/plugins/index.html', 'utf8'),
    { runScripts: 'outside-only' },
  );
  try {
    window.eval(readFileSync('examples/dist/plugins/main.js', 'utf8'));
    const find = (selector) => window.document.querySelector(selector);
    for (let i = 0; i < 100 && !find('textarea'); i++) await delay(10);
    const click = async (selector) => {
      find(selector).click();
      await delay(0);
    };
    const input = find('textarea');
    const edit = (text) => {
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      ).set.call(input, text);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    edit('First draft');
    await click('#save');
    assert.match(find('#stats').textContent, /2 words/);
    await click('#toggle-stats');
    edit('A much longer draft');
    await click('#save');
    assert.equal(find('#stats'), null);
    assert.equal(window.document.querySelectorAll('#history button').length, 2);
    await click('#toggle-stats');
    assert.doesNotMatch(find('#stats').textContent, /4 words/);
    await click('#history button:last-of-type');
    assert.equal(input.value, 'First draft');
    await click('#save');
    assert.match(find('#stats').textContent, /2 words/);
  } finally {
    window.close();
  }
});
