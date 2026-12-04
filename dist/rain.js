const canvas = document.querySelector('#rain');
const ctx = canvas.getContext('2d', {alpha: false});
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const symbols = Array.from('アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789:.*+-<>="');
const random = (min, max) => min + Math.random() * (max - min);

// Keep a little black space around the ink so the glow fits between rows.
const tileWidth = 24;
const tileHeight = 32;
const atlas = document.createElement('canvas');
atlas.width = symbols.length * tileWidth;
atlas.height = tileHeight * 2;
const ink = atlas.getContext('2d');
const root = document.documentElement;
const type = getComputedStyle(root);
const atlasFontSize = 21;
const stretchY = Number(type.getPropertyValue('--rain-stretch-y'));
ink.font = `${type.fontWeight} ${atlasFontSize}px ${type.fontFamily}`;
ink.textAlign = 'center';
ink.textBaseline = 'middle';
['--rain-ink', '--rain-tip'].map(name => type.getPropertyValue(name).trim()).forEach((color, tone) => {
  ink.fillStyle = color;
  ink.shadowColor = type.getPropertyValue('--rain-glow').trim();
  ink.shadowBlur = Number(type.getPropertyValue('--rain-blur'));
  symbols.forEach((glyph, i) => {
    ink.save();
    ink.translate((i + 0.5) * tileWidth, (tone + 0.5) * tileHeight);
    ink.scale(i % 3 === 0 ? -1 : 1, stretchY);
    ink.fillText(glyph, 0, 0, 15);
    ink.restore();
  });
});

const fadeInTime = 0.1;
const holdTime = 1.4;
const fadeTime = 1.8;
let columns = [];
let width, height, rowHeight, pitch;
let elapsed = 0;
let lastTime = 0;
let animation;

function makeColumn(x, rows) {
  const speed = random(7, 15);
  const period = Math.max(rows / speed, random(6, 16));
  return {
    x, speed, period, delay: random(0, 0.9),
    blankChance: random(0.12, 0.42),
    cells: Array.from({length: rows}, () => ({pass: null}))
  };
}

function startCell(cell, pass, blankChance) {
  cell.pass = pass;
  cell.blank = Math.random() < blankChance;
  cell.glyph = Math.floor(random(0, symbols.length));
  cell.light = random(0.85, 1);
  cell.switchInterval = Math.random() < 0.5 ? random(0.2, 0.42) : Infinity;
  cell.nextSwitch = cell.switchInterval;
}

function resize() {
  const ratio = Math.min(devicePixelRatio, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (width === w && height === h && canvas.width === Math.round(w * ratio)) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  // Text at or above 16px keeps iOS Safari from zooming when the prompt gets focus.
  rowHeight = Math.max(16 * tileHeight / atlasFontSize, Math.min(40, height / 25.5));
  root.style.setProperty('--rain-font-size', `${rowHeight * atlasFontSize / tileHeight}px`);
  pitch = rowHeight * 0.47;
  root.style.setProperty('--rain-pitch', `${pitch}px`);
  if (canvas.classList.contains('active')) resetColumns();
}

function resetColumns() {
  const rows = Math.ceil(height / rowHeight);
  columns = [];
  for (let x = 0; x < width; x += pitch) {
    columns.push(makeColumn(x, rows));
  }
  draw(0);
}

function draw(delta) {
  elapsed += delta;
  // Show a still frame near the top when the user prefers reduced motion.
  const frameTime = motion.matches ? Math.max(elapsed, 0.75) : elapsed;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const glyphWidth = rowHeight * tileWidth / tileHeight;
  for (const column of columns) {
    const columnTime = frameTime - column.delay;
    if (columnTime < 0) continue;
    for (let row = 0; row < column.cells.length; row++) {
      // Each row lights up a little later than its neighbor above it.
      const time = columnTime - row / column.speed;
      if (time < 0) break;
      const pass = Math.floor(time / column.period);
      const age = time - pass * column.period;
      if (age >= holdTime + fadeTime) continue;

      const cell = column.cells[row];
      if (cell.pass !== pass) startCell(cell, pass, column.blankChance);
      if (cell.blank) continue;
      if (age >= cell.nextSwitch) {
        cell.glyph = (cell.glyph + Math.floor(random(1, symbols.length))) % symbols.length;
        cell.nextSwitch = age + cell.switchInterval;
      }
      const fade = Math.max(0, (age - holdTime) / fadeTime);
      const appearance = Math.min(1, age / fadeInTime);
      ctx.globalAlpha = appearance * cell.light * (1 - fade * fade);
      const x = column.x - glyphWidth / 2;
      const y = row * rowHeight;
      ctx.drawImage(atlas, cell.glyph * tileWidth, 0, tileWidth, tileHeight,
        x, y, glyphWidth, rowHeight);

      // A brief pale leading edge settles into the green body of the stream.
      if (age < 0.18) {
        ctx.globalAlpha = appearance * (1 - age / 0.18);
        ctx.drawImage(atlas, cell.glyph * tileWidth, tileHeight, tileWidth, tileHeight,
          x, y, glyphWidth, rowHeight);
      }
    }
  }
}

function tick(time) {
  if (time - lastTime >= 1000 / 60 - 1) {
    draw(Math.min((time - lastTime) / 1000, 0.12));
    lastTime = time;
  }
  animation = requestAnimationFrame(tick);
}

function schedule() {
  cancelAnimationFrame(animation);
  lastTime = performance.now();
  if (canvas.classList.contains('active') && !motion.matches && !document.hidden) animation = requestAnimationFrame(tick);
}

export function setRainActive(active) {
  canvas.classList.toggle('active', active);
  if (active) {
    elapsed = 0;
    resetColumns();
  }
  schedule();
}

new ResizeObserver(resize).observe(canvas);
// Moving to a screen with another pixel density changes the ratio but not the size.
function watchDensity() {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
    resize();
    watchDensity();
  }, {once: true});
}
watchDensity();
motion.addEventListener('change', () => {
  if (canvas.classList.contains('active')) draw(0);
  schedule();
});
document.addEventListener('visibilitychange', schedule);
resize();
schedule();
