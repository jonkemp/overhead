/* global document, window, navigator */
const bus = window.Overhead.createPubSub();
const find = (selector) => document.querySelector(selector);
const tabs = document.querySelectorAll('.tabs button');
tabs.forEach((button, index) => {
  button.onclick = () => {
    tabs.forEach((tab) =>
      tab.setAttribute('aria-pressed', String(tab === button)),
    );
    document.querySelectorAll('.typed').forEach((part) => {
      part.hidden = index !== 0;
    });
    find('.editor pre').hidden = index === 2;
    find('.editor pre:last-child').hidden = index !== 2;
  };
});
find('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(find('#copy code').textContent);
    find('#copy-status').textContent = 'Copied install command';
  } catch {
    find('#copy-status').textContent =
      'Select the command to copy it manually.';
  }
};

const log = find('#events');
const message = find('#message');
const listeners = document.querySelectorAll('#listeners input');
const paths = document.querySelectorAll('.wires path');
let recipients = [];

function updateCount() {
  const n = bus.size('message');
  find('#count').textContent =
    n + (n === 1 ? ' active listener' : ' active listeners');
}

listeners.forEach((toggle, index) => {
  const name = toggle.parentElement.querySelector('span').textContent;
  const once = Boolean(toggle.parentElement.querySelector('code'));
  let off;
  function receive() {
    recipients.push(name);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      toggle.parentElement.animate(
        [{ background: '#d3f7e9' }, { background: 'white' }],
        650,
      );
    }
    if (once) {
      toggle.checked = false;
      paths[index].classList.add('off');
    }
  }
  toggle.onchange = () => {
    off?.();
    if (toggle.checked) {
      off = once
        ? bus.once('message', receive)
        : bus.subscribe('message', receive);
    }
    paths[index].classList.toggle('off', !toggle.checked);
    updateCount();
  };
});

function reset() {
  message.value = message.defaultValue;
  listeners.forEach((toggle) => {
    toggle.checked = true;
    toggle.onchange();
  });
  log.replaceChildren();
}

find('form').onsubmit = (event) => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text) return;
  recipients = [];
  bus.publish('message', text);
  const row = document.createElement('li');
  row.textContent =
    '“' + text + '” → ' + (recipients.join(', ') || 'No listeners');
  log.prepend(row);
  if (log.children.length > 5) log.lastElementChild.remove();
  updateCount();
};
find('#reset').onclick = reset;
reset();

const plugins = find('#plugins');
const root = find('#root');
function loadPlugins() {
  if (!plugins.open || find('script[src="plugins.js"]')) return;
  root.textContent = 'Loading editor…';
  const script = document.createElement('script');
  script.src = 'plugins.js';
  script.onerror = () => {
    script.remove();
    root.textContent = 'Could not load the editor. Close and reopen to retry.';
  };
  document.head.append(script);
}
plugins.addEventListener('toggle', loadPlugins);
function openPlugins() {
  if (window.location.hash === '#plugins') plugins.open = true;
}
window.addEventListener('hashchange', openPlugins);
openPlugins();
