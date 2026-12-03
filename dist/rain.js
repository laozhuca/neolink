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
ink.font = 'bold 21px "Noto Sans Mono CJK JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", monospace';
ink.textAlign = 'center';
ink.textBaseline = 'middle';
['#70dc88', '#c5f7d3'].forEach((color, tone) => {
  ink.fillStyle = color;
  ink.shadowColor = '#36da60';
  ink.shadowBlur = 3;
  symbols.forEach((glyph, i) => {
    ink.save();
    ink.translate((i + 0.5) * tileWidth, (tone + 0.5) * tileHeight);
    ink.scale(i % 3 === 0 ? -1 : 1, 1.25);
    ink.fillText(glyph, 0, 0, 15);
    ink.restore();
  });
});

let streams = [];
let width, height, rowHeight;
let lastTime = 0;
let animation;

function makeStream(x, firstRow, length) {
  const light = random(0.48, 0.92);
  const blankChance = random(0.03, 0.25);
  const cells = Array.from({length}, () => {
    if (Math.random() < blankChance) return null;
    return {
      glyph: Math.floor(random(0, symbols.length)),
      light: light * random(0.65, 1),
      bright: Math.random() < 0.035,
      switchIn: Math.random() < 0.22 ? random(0.2, 3) : Infinity
    };
  });
  return {
    x, firstRow, cells,
    speed: random(4, 9),
    fadePhase: random(0, 2 * Math.PI),
    fadeRate: random(0.18, 0.46),
    cycle: length + random(8, 30),
    phase: random(0, length + 8)
  };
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
  rowHeight = Math.max(21, Math.min(34, height / 26));
  const rowCount = Math.ceil(height / rowHeight);
  streams = [];
  for (let x = 0; x < width; x += rowHeight * 0.47) {
    if (Math.random() < 0.24) continue;
    let row = Math.floor(random(-16, 8));
    while (row < rowCount) {
      const length = Math.floor(random(4, 22));
      streams.push(makeStream(x, row, length));
      row += length + Math.floor(random(4, 17));
    }
  }
  draw(0);
}

function draw(delta) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const glyphWidth = rowHeight * tileWidth / tileHeight;
  for (const stream of streams) {
    // Only the light travels. The cells and the gaps keep their positions.
    stream.phase = (stream.phase + delta * stream.speed) % stream.cycle;
    stream.fadePhase = (stream.fadePhase + delta * stream.fadeRate) % (2 * Math.PI);
    const strength = Math.min(1, 0.78 + 0.54 * Math.cos(stream.fadePhase));
    for (let i = 0; i < stream.cells.length; i++) {
      const cell = stream.cells[i];
      if (!cell) continue;
      const y = (stream.firstRow + i) * rowHeight;
      if (y + rowHeight <= 0 || y >= height) continue;
      cell.switchIn -= delta;
      if (cell.switchIn <= 0) {
        cell.glyph = (cell.glyph + Math.floor(random(1, symbols.length))) % symbols.length;
        cell.switchIn = random(0.6, 3);
      }
      const distance = stream.phase - i;
      const glow = Math.max(0, 1 - Math.abs(distance) / (distance < 0 ? 1 : 3));
      const baseLight = cell.bright ? 0.97 : cell.light;
      ctx.globalAlpha = strength * (baseLight + (1 - baseLight) * glow);
      const tone = cell.bright || glow > 0.8 ? tileHeight : 0;
      ctx.drawImage(atlas, cell.glyph * tileWidth, tone, tileWidth, tileHeight,
        stream.x - glyphWidth / 2, y, glyphWidth, rowHeight);
    }
  }
}

function tick(time) {
  if (time - lastTime >= 40) {
    draw(Math.min((time - lastTime) / 1000, 0.12));
    lastTime = time;
  }
  animation = requestAnimationFrame(tick);
}

function schedule() {
  cancelAnimationFrame(animation);
  lastTime = performance.now();
  if (!motion.matches && !document.hidden) animation = requestAnimationFrame(tick);
}

new ResizeObserver(resize).observe(canvas);
motion.addEventListener('change', schedule);
document.addEventListener('visibilitychange', schedule);
resize();
schedule();
