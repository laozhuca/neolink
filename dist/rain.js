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

let columns = [];
let width, height, rowHeight, rowCount;
let lastTime = 0;
let animation;

function newStreak(head) {
  return {
    head,
    length: Math.round(random(5, 24)),
    gap: Math.round(random(4, 28)),
    light: random(0.63, 1),
    paleTip: Math.random() < 0.2
  };
}

function makeColumn(x) {
  // Seed earlier passes as well, so even the still frame shows a full field.
  const streaks = [];
  let head = rowCount + random(0, 24);
  do {
    const streak = newStreak(head);
    streaks.push(streak);
    head -= streak.length + streak.gap;
  } while (streaks[streaks.length - 1].head > 0);
  streaks.reverse();
  return {
    x, streaks, speed: random(5, 14),
    cells: Array.from({length: rowCount}, () => ({
      glyph: Math.floor(Math.random() * symbols.length), light: random(0.79, 1)
    }))
  };
}

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  rowHeight = Math.max(21, Math.min(34, height / 26));
  rowCount = Math.ceil(height / rowHeight);
  columns = [];
  for (let x = 0; x < width; x += rowHeight * 0.47) {
    if (Math.random() < 0.83) columns.push(makeColumn(x));
  }
  draw(0);
}

function draw(delta) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const glyphWidth = rowHeight * tileWidth / tileHeight;
  for (const column of columns) {
    const {streaks, cells} = column;
    for (const streak of streaks) {
      const previousHead = Math.floor(streak.head);
      streak.head += delta * column.speed;
      const head = Math.floor(streak.head);
      for (let row = Math.max(0, head - streak.length + 1); row <= Math.min(rowCount - 1, head); row++) {
        const cell = cells[row];
        if (row > previousHead || Math.random() < delta * 0.6) {
          cell.glyph = Math.floor(Math.random() * symbols.length);
        }
        const distance = streak.head - row;
        const fade = Math.min(1, (streak.length - distance) / (streak.length * 0.42));
        const tip = streak.paleTip && head === row;
        ctx.globalAlpha = fade * (tip ? 1 : streak.light * cell.light);
        ctx.drawImage(atlas, cell.glyph * tileWidth, tip ? tileHeight : 0, tileWidth, tileHeight,
          column.x - glyphWidth / 2, row * rowHeight, glyphWidth, rowHeight);
      }
    }
    const newest = streaks[0];
    if (newest.head >= newest.length + newest.gap) {
      streaks.unshift(newStreak(newest.head - newest.length - newest.gap));
    }
    const oldest = streaks[streaks.length - 1];
    if (streaks.length > 1 && oldest.head - oldest.length >= rowCount) streaks.pop();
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
