import './rain.js?v=7';

const input = document.querySelector('#prompt');
const reply = document.querySelector('#reply');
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

function finish(text) {
  busy = false;
  reply.textContent = text;
  reply.scrollTop = 0;
}
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  try {
    if (!worker) {
      worker = new Worker(new URL('./model.js?v=2', import.meta.url), {type: 'module'});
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
