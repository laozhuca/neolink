import {setRainActive} from './rain.js?v=12';

const input = document.querySelector('#prompt');
const reply = document.querySelector('#reply');
const form = input.form;
const cursor = document.querySelector('#cursor');
const measure = document.querySelector('#measure');
let worker;
function setBusy(active) {
  reply.setAttribute('aria-busy', String(active));
  setRainActive(active);
}

function positionCursor() {
  measure.textContent = input.value.slice(0, input.selectionEnd);
  const x = measure.offsetWidth - input.scrollLeft;
  cursor.hidden = input.selectionStart !== input.selectionEnd || x < 0;
  cursor.style.left = Math.min(x, input.clientWidth - cursor.offsetWidth) + 'px';
}
for (const event of ['input', 'select', 'selectionchange', 'scroll', 'focus', 'keyup', 'click']) {
  input.addEventListener(event, positionCursor);
}
new ResizeObserver(positionCursor).observe(form);
positionCursor();

function isPageBackground(target) {
  return target === document.body || target === document.documentElement;
}

function focusPrompt() {
  input.focus({preventScroll: true});
}

document.addEventListener('click', event => {
  if (isPageBackground(event.target) || event.target === form) focusPrompt();
});

document.addEventListener('keydown', event => {
  // Typing from the page or the reply goes to the prompt.
  if (!(isPageBackground(event.target) || event.target === reply) || event.defaultPrevented) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key.length === 1 || event.key === 'Dead' || event.key === 'Process') focusPrompt();
});

function finish(text) {
  reply.textContent = text;
  setBusy(false);
  reply.scrollTop = 0;
  if (document.hasFocus() && isPageBackground(document.activeElement) && window.getSelection()?.isCollapsed) {
    focusPrompt();
  }
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || reply.getAttribute('aria-busy') === 'true') return;
  try {
    if (!worker) {
      worker = new Worker(new URL('./model.js?v=6', import.meta.url), {type: 'module'});
      worker.onmessage = ({data}) => {
        if (typeof data.progress === 'number') {
          if (reply.getAttribute('aria-busy') === 'true') reply.textContent = `Loading the model… ${data.progress}%`;
        } else if (data.ready) {
          if (reply.getAttribute('aria-busy') === 'true') reply.textContent = '';
        } else if (data.error) finish('Could not generate a reply. ' + data.error);
        else if (typeof data.answer === 'string') finish(data.answer);
      };
      worker.onerror = event => {
        worker.terminate();
        worker = undefined;
        finish(event.message || 'The model stopped. Please try again.');
      };
    }
    setBusy(true);
    reply.textContent = '';
    worker.postMessage([{role: 'user', content: text}]);
    input.value = '';
    positionCursor();
  } catch (error) {
    finish(error.message);
  }
});
