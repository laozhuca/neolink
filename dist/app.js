import {setRainActive, landText, dissolveText, onDrop, idleBreath, symbols} from './rain.js?v=32';
import {startThinkingSound, stopThinkingSound, dropSound, breathSound, unlockSound, muted, setMuted} from './sound.js?v=6';

const input = document.querySelector('#prompt');
const reply = document.querySelector('#reply');
const form = input.form;
const cursor = document.querySelector('#cursor');
const measure = document.querySelector('#measure');
const progress = document.querySelector('#progress');
let worker;
let loading = true;
function setBusy(active) {
  reply.setAttribute('aria-busy', String(active));
  // The prompt cursor disappears while the code rains.
  document.documentElement.classList.toggle('busy', active);
  setRainActive(active);
  if (active) startThinkingSound();
  else stopThinkingSound();
}
onDrop(dropSound);

// During a breath, a few letters of the answer flare like the rain's glyphs.
function glowAnswer(breath) {
  const style = getComputedStyle(document.documentElement);
  const tip = style.getPropertyValue('--rain-tip').trim();
  const glow = style.getPropertyValue('--rain-glow').trim();
  const size = parseFloat(style.getPropertyValue('--rain-font-size')) || 18;
  // The answer is plain text once it has landed: give each letter its own
  // span, which lays out the same, unless some of it is selected.
  if (!reply.firstElementChild && reply.textContent.trim()) {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.containsNode(reply, true)) return;
    const scroll = reply.scrollTop;
    reply.replaceChildren(...splitCharacters(reply.textContent).map(character => {
      const span = document.createElement('span');
      span.textContent = character;
      return span;
    }));
    reply.scrollTop = scroll;
  }
  const box = reply.getBoundingClientRect();
  const lasting = breath.rise + breath.hold + breath.fall / 2;
  for (const span of reply.children) {
    if (!span.textContent.trim() || Math.random() >= 0.12) continue;
    const rect = span.getBoundingClientRect();
    if (rect.bottom <= box.top || rect.top >= box.bottom) continue;
    // Near white with a wide, layered halo, held briefly at its brightest.
    const flare = {color: '#f4fff8', textShadow: `0 0 ${size / 12}px #fff, 0 0 ${size / 5}px ${tip}, 0 0 ${size / 2.5}px ${glow}, 0 0 ${size * 0.8}px ${glow}, 0 0 ${size * 1.5}px ${glow}`};
    span.animate([
      {},
      {...flare, offset: 0.35},
      {...flare, offset: 0.6},
      {}
    ], {duration: 800 + Math.random() * 600, delay: Math.random() * lasting * 1000, easing: 'ease-in-out'});
  }
  switchAnswer(breath, box);
}

// During a breath, a few letters of the answer also turn into rain glyphs that
// flicker in place, then switch back before the breath ends. The glyph is
// drawn over the hidden letter, so the text itself never changes.
function switchAnswer(breath, box) {
  const total = (breath.rise + breath.hold + breath.fall) * 1000;
  for (const span of reply.children) {
    // Letters already set to glow this breath are left as they are.
    if (!span.textContent.trim() || span.getAnimations().length || Math.random() >= 0.1) continue;
    const rect = span.getBoundingClientRect();
    if (rect.bottom <= box.top || rect.top >= box.bottom) continue;
    const length = 600 + Math.random() * 1000;
    const start = Math.random() * (total - length);
    const end = start + length;
    const flicker = 200 + Math.random() * 220;
    const show = () => {
      const glyph = symbols[Math.floor(Math.random() * symbols.length)];
      span.dataset.glyph = glyph;
      // Katakana are wide: squeeze them into the letter's cell, as the rain does.
      span.toggleAttribute('data-wide', glyph.charCodeAt(0) > 0x2fff);
    };
    setTimeout(show, start);
    for (let t = start + flicker; t < end - 60; t += flicker) setTimeout(show, t);
    setTimeout(() => {
      delete span.dataset.glyph;
      delete span.dataset.wide;
    }, end);
  }
}

// While nothing happens, the screen breathes every 10 to 20 s.
let idleTimer;
function idleLater() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!loading && reply.getAttribute('aria-busy') !== 'true') {
      const breath = idleBreath();
      if (breath) {
        breathSound(breath.place, breath.rise, breath.hold, breath.fall);
        glowAnswer(breath);
      }
    }
    idleLater();
  }, 10000 + Math.random() * 10000);
}
for (const event of ['keydown', 'input', 'pointerdown']) document.addEventListener(event, idleLater);
// Browsers allow sound only after a click, tap or key press.
for (const event of ['keydown', 'pointerdown']) document.addEventListener(event, unlockSound);
idleLater();

// The speaker button turns the sound on and off, remembered per browser.
const soundButton = document.querySelector('#sound');
function showSound() {
  soundButton.setAttribute('aria-pressed', String(!muted));
  soundButton.title = muted ? 'Sound off' : 'Sound on';
}
soundButton.addEventListener('click', () => {
  setMuted(!muted);
  showSound();
  // On touch screens, focusing the prompt would bring up the keyboard.
  if (!matchMedia('(pointer: coarse)').matches) focusPrompt();
});
showSound();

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

const graphemes = 'Segmenter' in Intl ? new Intl.Segmenter() : null;

function splitCharacters(text) {
  return graphemes ? Array.from(graphemes.segment(text), part => part.segment) : Array.from(text);
}

// Where each visible character of the prompt sits, so it can turn into rain.
function promptCharacters() {
  const box = input.getBoundingClientRect();
  const spacing = parseFloat(getComputedStyle(input).letterSpacing) || 0;
  const y = (box.top + box.bottom) / 2;
  const characters = [];
  let x = box.left - input.scrollLeft;
  for (const character of splitCharacters(input.value)) {
    measure.textContent = character;
    const width = measure.offsetWidth;
    const centre = x + (width - spacing) / 2;
    if (character.trim() && centre > box.left && centre < box.right) characters.push({x: centre, y, character});
    x += width;
  }
  return characters;
}

// Lay the answer out hidden, then let one rain drop fall onto each character.
async function formFromRain(text) {
  reply.replaceChildren(...splitCharacters(text).map(character => {
    const span = document.createElement('span');
    span.textContent = character;
    return span;
  }));
  reply.scrollTop = 0;
  const box = reply.getBoundingClientRect();
  const spacing = parseFloat(getComputedStyle(reply).letterSpacing) || 0;
  const targets = [];
  for (const span of reply.children) {
    const rect = span.getBoundingClientRect();
    // Spaces, and lines scrolled out of view, need no drop.
    if (!span.textContent.trim() || rect.bottom <= box.top || rect.top >= box.bottom) continue;
    span.className = 'pending';
    targets.push({x: rect.left + (rect.width - spacing) / 2, y: (rect.top + rect.bottom) / 2, span});
  }
  await landText(targets, target => { target.span.className = 'landed'; });
}

let latest = 0;
async function finish(text) {
  const id = ++latest;
  if (reply.getAttribute('aria-busy') === 'true') await formFromRain(text);
  if (id !== latest) return;
  reply.textContent = text;
  setBusy(false);
  reply.scrollTop = 0;
  if (document.hasFocus() && isPageBackground(document.activeElement) && window.getSelection()?.isCollapsed) {
    focusPrompt();
  }
}
// The prompt appears once the model is ready, or with the error if it is not.
// When a browser runs out of memory preparing the model (iPhone Safari does), it
// kills the page. A mark left from the last visit means that happened: from
// then on this browser loads the smaller model.
const crashMark = 'neolink-preparing';
const smallMark = 'neolink-small-model';
function remember(key, value) {
  try {
    if (value) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {}
}
function recall(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
if (recall(crashMark)) {
  remember(smallMark, true);
  remember(crashMark, false);
}

function doneLoading(error) {
  if (!loading) return;
  loading = false;
  remember(crashMark, false);
  document.documentElement.classList.remove('loading');
  if (error) {
    reply.textContent = error;
    reply.scrollTop = 0;
  }
  setRainActive(false);
  positionCursor();
  focusPrompt();
}

function showProgress(share) {
  const percent = Math.round(share * 100);
  progress.style.setProperty('--loaded', share);
  progress.setAttribute('aria-valuenow', percent);
  progress.lastChild.textContent = percent + '%';
  progress.classList.toggle('full', percent >= 100);
  // Downloaded; preparing the model is what can run out of memory.
  if (loading && percent >= 100) remember(crashMark, true);
}

function startWorker() {
  // iPhones and iPads run the smaller model on the CPU: Safari there kills the
  // page while preparing the larger one, which needs about 1.5 GB.
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const options = (apple ? '&cpu' : '') + (apple || recall(smallMark) ? '&small' : '');
  worker = new Worker(new URL('./model.js?v=17' + options, import.meta.url), {type: 'module'});
  worker.onmessage = ({data}) => {
    if (typeof data.progress === 'number') showProgress(data.progress);
    else if (data.ready) doneLoading();
    else if (loading && data.error) doneLoading('Could not load the model. ' + data.error);
    else if (data.error) finish('Could not generate a reply. ' + data.error);
    else if (typeof data.answer === 'string') finish(data.answer);
  };
  worker.onerror = event => {
    worker.terminate();
    worker = undefined;
    const message = event.message || 'The model stopped. Please try again.';
    if (loading) doneLoading(message);
    else finish(message);
  };
}

// Replies come from NeoLink's reply server (server/, DeepSeek V4 Flash), so
// nothing has to be downloaded. When it cannot be reached, as where it is
// blocked, the model is loaded into the browser instead and answers from then on.
const replyServer = 'https://neolink-oracle-14883962202.us-central1.run.app/reply';
let useServer = Boolean(replyServer);

async function askServer(text) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20000);
  try {
    // A plain-text body needs no permission round trip before the request.
    const response = await fetch(replyServer, {method: 'POST', body: text, signal: stop.signal});
    const data = await response.json();
    if (response.ok && data.answer) return data.answer;
    // Too many messages or too long: the server's own words say so.
    if (response.status === 429 || response.status === 413) return data.error;
  } catch {
  } finally {
    clearTimeout(timer);
  }
  return null;
}

// The rain keeps falling while the browser model loads, then it answers.
function askBrowser(text) {
  useServer = false;
  if (!worker) startWorker();
  worker.postMessage([{role: 'user', content: text}]);
}

function loadBrowserModel() {
  useServer = false;
  // Ask the browser to keep the saved model rather than clear it under pressure.
  navigator.storage?.persist?.().catch(() => {});
  // Load the model as soon as the page opens, behind the loading horizon.
  try {
    startWorker();
    worker.postMessage({load: true});
  } catch (error) {
    doneLoading(error.message);
  }
}

// Check that the server can be reached, which also wakes it, as it sleeps
// when idle. Where it is blocked or down, load the browser model at once
// rather than make the first message wait for the server.
async function serverAnswers() {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const response = await fetch(replyServer.replace(/\/reply$/, '/health'), {cache: 'no-store', signal: stop.signal});
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

let serverCheck;
if (useServer) {
  // Show the prompt at once; only where the server cannot be reached does the
  // loading horizon come back.
  serverCheck = serverAnswers();
  doneLoading();
  serverCheck.then(ok => {
    if (ok) return;
    useServer = false;
    // A message already sent loads the model while the rain falls.
    if (reply.getAttribute('aria-busy') === 'true') return;
    loading = true;
    document.documentElement.classList.add('loading');
    input.blur();
    loadBrowserModel();
  });
} else {
  loadBrowserModel();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || loading || reply.getAttribute('aria-busy') === 'true') return;
  try {
    if (!useServer && !worker) startWorker();
    // On touch screens, put the keyboard away while the agent thinks.
    if (matchMedia('(pointer: coarse)').matches) input.blur();
    const leaving = promptCharacters();
    setBusy(true);
    dissolveText(leaving);
    reply.textContent = '';
    if (useServer) {
      serverCheck
        .then(ok => (ok ? askServer(text) : null))
        .then(answer => (answer ? finish(answer) : askBrowser(text)));
    } else {
      worker.postMessage([{role: 'user', content: text}]);
    }
    input.value = '';
    positionCursor();
  } catch (error) {
    finish(error.message);
  }
});
