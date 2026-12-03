import './rain.js?v=7';

const input = document.querySelector('#prompt');
const reply = document.querySelector('#reply');
const form = input.form;
const cursor = document.querySelector('#cursor');
const measure = document.querySelector('#measure');
let worker;
let busy = false;

function positionCursor() {
  measure.textContent = input.value.slice(0, input.selectionEnd);
  const x = measure.offsetWidth - input.scrollLeft;
  cursor.hidden = input.selectionStart !== input.selectionEnd || x < 0;
  cursor.style.left = Math.min(x, input.clientWidth - cursor.offsetWidth) + 'px';
}
for (const event of ['input', 'select', 'selectionchange', 'scroll', 'focus', 'keyup', 'click']) {
  input.addEventListener(event, positionCursor);
}
window.addEventListener('resize', positionCursor);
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
  if (!isPageBackground(event.target) || event.defaultPrevented) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key.length === 1 || event.key === 'Dead' || event.key === 'Process') focusPrompt();
});

function finish(text) {
  busy = false;
  reply.textContent = text;
  reply.scrollTop = 0;
  if (document.hasFocus() && isPageBackground(document.activeElement) && window.getSelection()?.isCollapsed) {
    focusPrompt();
  }
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  try {
    if (!worker) {
      worker = new Worker(new URL('./model.js?v=4', import.meta.url), {type: 'module'});
      worker.onmessage = ({data}) => {
        if (data.status) reply.textContent = data.status;
        else if (data.error) finish('Could not generate a reply. ' + data.error);
        else finish(data.answer);
      };
      worker.onerror = event => {
        worker.terminate();
        worker = undefined;
        finish(event.message || 'The model stopped. Please try again.');
      };
    }
    busy = true;
    reply.textContent = '…';
    worker.postMessage([{role: 'user', content: text}]);
    input.value = '';
    positionCursor();
  } catch (error) {
    finish(error.message);
  }
});
