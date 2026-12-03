const canvas = document.querySelector('#rain');
const ctx = canvas.getContext('2d', {alpha: false});
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const symbols = Array.from('0123456789:<>ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜ');
const glyphSize = 20;
const atlas = document.createElement('canvas');
atlas.width = symbols.length * glyphSize;
atlas.height = glyphSize * 3;
const ink = atlas.getContext('2d');
ink.font = 'bold 15px monospace';
ink.textAlign = 'center';
ink.textBaseline = 'middle';
['#10713c', '#2bff73', '#c4ffd5'].forEach((color, row) => {
  ink.fillStyle = color;
  ink.shadowColor = color;
  ink.shadowBlur = row === 0 ? 0 : 2;
  symbols.forEach((glyph, i) => ink.fillText(glyph, (i + .5) * glyphSize, (row + .5) * glyphSize));
});

let streams = [];
let lastTime = 0;
let animation;
let width, height;
function stream(x, cell, far) {
  return {x, cell, far, head: Math.random() * (height / cell + 14),
    length: Math.round(8 + Math.random() * 28), speed: 4 + Math.random() * (far ? 6 : 13),
    seed: Math.floor(Math.random() * 5000), gap: 3 + Math.random() * 18};
}
function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  streams = [];
  for (const far of [true, false]) {
    const cell = far ? 11 : 16;
    for (let x = far ? 5 : 0; x < width; x += cell) {
      if (Math.random() < (far ? .62 : .72)) streams.push(stream(x, cell, far));
    }
  }
  draw(0);
}
function draw(delta) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  for (const s of streams) {
    s.head += delta * s.speed;
    if ((s.head - s.length) * s.cell > height) s.head = -s.gap;
    const head = Math.floor(s.head);
    for (let i = 0; i < s.length; i++) {
      const row = head - i;
      if (row < 0 || row * s.cell > height) continue;
      const hash = s.seed + row * 37;
      const glyph = (hash + (hash % 7 === 0 ? Math.floor(s.head / 3) : 0)) % symbols.length;
      const tone = s.far ? 0 : i === 0 ? 2 : 1;
      ctx.globalAlpha = (s.far ? .55 : .97) * Math.pow(1 - i / s.length, 1.2);
      ctx.drawImage(atlas, glyph * glyphSize, tone * glyphSize, glyphSize, glyphSize,
        s.x, row * s.cell, s.cell, s.cell);
    }
  }
}
function tick(time) {
  if (time - lastTime >= 40) {
    draw(Math.min((time - lastTime) / 1000, .12));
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
