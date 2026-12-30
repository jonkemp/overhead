/* global document */
import { createPubSub } from 'overhead-js';

const bus = createPubSub();
const message = document.querySelector('#message');
const toggle = document.querySelector('#toggle');
const inbox = document.querySelector('#inbox');
const status = document.querySelector('#status');
let sent = 0;

function receive(text) {
  inbox.textContent = text;
}

let unsubscribe = bus.subscribe('message', receive);

toggle.onclick = () => {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  } else {
    unsubscribe = bus.subscribe('message', receive);
  }
  toggle.textContent = unsubscribe ? 'Pause listener' : 'Resume listener';
  status.textContent = unsubscribe ? 'Listening' : 'Paused';
};

document.querySelector('form').onsubmit = (event) => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text) return;
  bus.publish('message', text);
  document.querySelector('#sent').textContent = String(++sent);
  message.value = '';
  message.focus();
};
