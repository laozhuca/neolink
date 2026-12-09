const canvas = document.querySelector('#rain');
const ctx = canvas.getContext('2d', {alpha: false});
const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const symbols = Array.from('アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789:.*+-<>="');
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
    ink.fillText(glyph, 0, 0, 12);
    ink.restore();
  });
});

// A few glyphs flare now and then: a pale glyph with a wide glow, drawn
// from tiles twice the size so the glow is not cut off.
const glowAtlas = document.createElement('canvas');
glowAtlas.width = symbols.length * tileWidth * 2;
glowAtlas.height = tileHeight * 2;
const glowInk = glowAtlas.getContext('2d');
glowInk.font = ink.font;
glowInk.textAlign = 'center';
glowInk.textBaseline = 'middle';
glowInk.fillStyle = type.getPropertyValue('--rain-tip').trim();
glowInk.shadowColor = type.getPropertyValue('--rain-glow').trim();
symbols.forEach((glyph, i) => {
  // Stacked passes: a wide halo, then tighter ones, for a bright core.
  for (const blur of [10, 10, 10, 5, 5, 2]) {
    glowInk.save();
    glowInk.shadowBlur = blur;
    glowInk.translate((i + 0.5) * tileWidth * 2, tileHeight);
    glowInk.scale(i % 3 === 0 ? -1 : 1, stretchY);
    glowInk.fillText(glyph, 0, 0, 12);
    glowInk.restore();
  }
});
const flareChance = 0.05;

const fadeInTime = 0.1;
const holdTime = 1.4;
const fadeTime = 1.8;
const edgeTime = 0.18;
let columns = [];
let width, height, rowHeight, pitch, offset = 0;
let elapsed = 0;
let lastTime = 0;
let animation;
// Streams drop in at random moments when the rain starts. Once the answer is
// revealed nothing new lights up, and each stream drops out at its own moment.
let raining = false;
const startSpread = 6;
const dropOut = [0.15, 1.2];
// The rain keeps falling this long after the answer is revealed, then drops out.
const linger = 0.5;
let dropOutAt = Infinity;

// Answer letters arrive as drops: each one is a stream of its column that
// falls exactly like the others and stops on its character's place.
const settleTime = 0.25;
let landers = [];

// The prompt resolves into rain as it is sent: each character turns into the
// head of a stream that falls from its place, the reverse of an answer drop.
const letterFade = 0.3;
// Characters turn to rain one by one over this long, at random moments.
const dissolveSpread = 1.4;
let leavers = [];
let landing = null;
// While idle, now and then the screen breathes: a 3D lattice of the rain's
// glyphs, flickering in place like the rain, lights up and dims away while the
// view turns slowly around it. Its brightness is a 3D Gaussian around a random
// point inside the lattice.
const inhale = 1.2;
const pause = 0.3;
const exhale = 1.6;
let breath = null;
const ease = t => t * t * (3 - 2 * t);

// Returns where the breath is centred (0 left, 1 right) and its timing in
// seconds, or nothing.
export function idleBreath() {
  if (raining || breath || motion.matches || document.hidden || !width) return null;
  // A 3D lattice of glyphs seen in perspective. The camera sits at the origin
  // looking along +z; a glyph at depth f appears at the rain's own size.
  const f = Math.hypot(width, height) * 0.75;
  const k = random(1.3, 2.2);                 // depth of the bright centre, in units of f
  const cz = f * k;
  const cx = (random(0.15, 0.85) * width - width / 2) * k;
  const cy = (random(0.15, 0.85) * height - height / 2) * k;
  const sigma = Math.hypot(width, height) * random(0.1, 0.15) * k;
  // Wider spacing than the rain's grid, so the layers behind show through.
  // The glow reaches further in depth than across, so many layers light.
  const sx = pitch * k * 2.2, sy = rowHeight * k * 1.5, sz = f * 0.42;
  const depthSigma = sigma * 2.4;
  const reach = sigma * 2.6;
  const blankChance = random(0.25, 0.4);
  const cells = [];
  for (let z = f * 0.5; z < cz + depthSigma * 2.4; z += sz) {
    // Each layer is shifted at random, so the layers do not line up.
    const ox = random(0, sx), oy = random(0, sy);
    for (let x = Math.floor((cx - reach) / sx) * sx + ox; x < cx + reach; x += sx) {
      for (let y = Math.floor((cy - reach) / sy) * sy + oy; y < cy + reach; y += sy) {
        if (Math.random() < blankChance) continue;
        const d2 = (x - cx) ** 2 + (y - cy) ** 2 + ((z - cz) * sigma / depthSigma) ** 2;
        const glow = Math.exp(-d2 / (2 * sigma * sigma));
        if (glow < 0.04) continue;
        const switchInterval = Math.random() < 0.5 ? random(0.2, 0.42) : Infinity;
        const flareAt = Math.random() < flareChance ? random(0, inhale + pause + exhale * 0.5) : Infinity;
        cells.push({x, y, z, glyph: Math.floor(random(0, symbols.length)), light: glow * random(0.75, 1), switchInterval, nextSwitch: switchInterval, flareAt, flareLength: random(0.45, 0.95)});
      }
    }
  }
  // Far glyphs first, so near ones are drawn over them.
  cells.sort((a, b) => b.z - a.z);
  // The camera orbits the centre a little and drifts towards it.
  const turn = random(0.12, 0.2) * (Math.random() < 0.5 ? -1 : 1);
  const tilt = random(-0.06, 0.06);
  breath = {start: elapsed, cells, f, cx, cy, cz, turn, tilt, dolly: cz * random(0.18, 0.28)};
  if (!canvas.classList.contains('active')) {
    canvas.classList.add('active');
    schedule();
  }
  return {place: (cx / k + width / 2) / width, rise: inhale, hold: pause, fall: exhale};
}

function drawBreath(glyphWidth) {
  if (!breath) return;
  const t = elapsed - breath.start;
  const total = inhale + pause + exhale;
  let level;
  if (t < inhale) level = ease(t / inhale);
  else if (t < inhale + pause) level = 1;
  else if (t < total) level = 1 - ease((t - inhale - pause) / exhale);
  else {
    breath = null;
    return;
  }
  const {f, cx, cy, cz} = breath;
  // Move steadily through the whole breath, so the depth shows as parallax.
  const u = t / total - 0.5;
  const yaw = breath.turn * u, pitchAngle = breath.tilt * u;
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), cosP = Math.cos(pitchAngle), sinP = Math.sin(pitchAngle);
  const forward = breath.dolly * (u + 0.5);
  for (const cell of breath.cells) {
    if (t >= cell.nextSwitch) {
      cell.glyph = (cell.glyph + Math.floor(random(1, symbols.length))) % symbols.length;
      cell.nextSwitch = t + cell.switchInterval;
    }
    // Turn the lattice about its centre, then look at it from the camera.
    let x = cell.x - cx, y = cell.y - cy, z = cell.z - cz;
    [x, z] = [x * cosY + z * sinY, z * cosY - x * sinY];
    [y, z] = [y * cosP - z * sinP, z * cosP + y * sinP];
    x += cx; y += cy; z += cz - forward;
    if (z < f * 0.35) continue;
    const scale = f / z;
    // Glyphs too far away to read are left out.
    if (scale < 0.32) continue;
    const px = width / 2 + x * scale, py = height / 2 + y * scale;
    const w = glyphWidth * scale, h = rowHeight * scale;
    if (px < -w || px > width + w || py < -h || py > height + h) continue;
    // Far glyphs fade into the dark; glyphs very close to the camera fade too.
    const fog = Math.min(1, Math.exp(-(z - f) / (f * 3))) * Math.min(1, (z - f * 0.35) / (f * 0.35));
    ctx.globalAlpha = Math.min(1, level * cell.light * 0.8 * fog);
    ctx.drawImage(atlas, cell.glyph * tileWidth, 0, tileWidth, tileHeight, px - w / 2, py - h / 2, w, h);
    const flare = (t - cell.flareAt) / cell.flareLength;
    if (flare > 0 && flare < 1) {
      ctx.globalAlpha = level * Math.min(1, cell.light * 1.5) * Math.sin(Math.PI * flare) * fog;
      ctx.drawImage(glowAtlas, cell.glyph * tileWidth * 2, 0, tileWidth * 2, tileHeight * 2, px - w, py - h, w * 2, h * 2);
    }
  }
}

// Told of each drop as it starts to fall, with its place across the screen
// from 0 (left) to 1 (right).
let dropListener = null;
export function onDrop(listener) {
  dropListener = listener;
}
function dropStarts(x) {
  if (dropListener && raining && !motion.matches) dropListener(x / width);
}

function makeColumn(x, rows) {
  const speed = random(7, 15);
  const period = Math.max(rows / speed, random(6, 16));
  return {
    // Each column sends its first stream down at its own moment.
    x, speed, period, delay: random(0, startSpread), out: random(...dropOut),
    blankChance: random(0.12, 0.42),
    cells: Array.from({length: rows}, () => ({pass: null})),
    claims: [],
    // Set when the column drops out to make room for an answer drop.
    quietAt: Infinity
  };
}

function startCell(cell, pass, blankChance) {
  cell.pass = pass;
  cell.blank = Math.random() < blankChance;
  cell.glyph = Math.floor(random(0, symbols.length));
  cell.light = random(0.85, 1);
  cell.switchInterval = Math.random() < 0.5 ? random(0.2, 0.42) : Infinity;
  cell.nextSwitch = cell.switchInterval;
  // Now and then a glyph flares while it is lit.
  cell.flareAt = Math.random() < flareChance ? random(0.05, holdTime) : Infinity;
  cell.flareLength = random(0.45, 0.95);
}

// Draw one lit cell: it appears, holds, fades, and may flicker to a new glyph.
// From stopAt (the reveal, or the moment a column makes way for an answer
// drop), cells that were not lit yet stay dark and lit ones go out within the
// stream's own drop-out time.
function drawCell(cell, age, x, y, glyphWidth, out, stopAt = dropOutAt) {
  let left = 1;
  if (stopAt < Infinity) {
    if (elapsed - age > stopAt) return;
    left = 1 - (elapsed - stopAt) / out;
    if (left <= 0) return;
  }
  if (age >= cell.nextSwitch) {
    cell.glyph = (cell.glyph + Math.floor(random(1, symbols.length))) % symbols.length;
    cell.nextSwitch = age + cell.switchInterval;
  }
  const fade = Math.max(0, (age - holdTime) / fadeTime);
  const appearance = Math.min(1, age / fadeInTime);
  ctx.globalAlpha = left * appearance * cell.light * (1 - fade * fade);
  ctx.drawImage(atlas, cell.glyph * tileWidth, 0, tileWidth, tileHeight, x, y, glyphWidth, rowHeight);

  // A brief pale leading edge settles into the green body of the stream.
  if (age < edgeTime) {
    ctx.globalAlpha = left * appearance * (1 - age / edgeTime);
    ctx.drawImage(atlas, cell.glyph * tileWidth, tileHeight, tileWidth, tileHeight, x, y, glyphWidth, rowHeight);
  }

  // A flaring glyph swells to a bright glow and back.
  const flare = (age - cell.flareAt) / cell.flareLength;
  if (flare > 0 && flare < 1) {
    ctx.globalAlpha = left * Math.sin(Math.PI * flare) * (1 - fade * fade);
    ctx.drawImage(glowAtlas, cell.glyph * tileWidth * 2, 0, tileWidth * 2, tileHeight * 2, x - glyphWidth / 2, y - rowHeight / 2, glyphWidth * 2, rowHeight * 2);
  }
}

// Line the columns up with the characters of the prompt and the answer.
function columnOffset() {
  const main = document.querySelector('main');
  const reply = document.querySelector('#reply');
  if (!main || !reply) return 0;
  const left = parseFloat(getComputedStyle(main).paddingLeft) || 0;
  const spacing = parseFloat(getComputedStyle(reply).letterSpacing) || 0;
  const first = left + (pitch - spacing) / 2;
  return first - Math.floor(first / pitch) * pitch;
}

function resize() {
  const ratio = Math.min(devicePixelRatio, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (width === w && height === h && canvas.width === Math.round(w * ratio)) return;
  // Letter positions no longer hold once the layout changes. A prompt's
  // streams keep falling when only the height changes, as when a phone's
  // keyboard closes on sending.
  finishLanding(true);
  if (w !== width) leavers = [];
  width = w;
  height = h;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  // A drain in progress simply ends; there is no layout to finish it in.
  if (!raining) {
    breath = null;
    canvas.classList.remove('active');
  }
  // Text at or above 16px keeps iOS Safari from zooming when the prompt gets focus.
  rowHeight = Math.max(16 * tileHeight / atlasFontSize, Math.min(40, height / 25.5));
  root.style.setProperty('--rain-font-size', `${rowHeight * atlasFontSize / tileHeight}px`);
  pitch = rowHeight * 0.47;
  root.style.setProperty('--rain-pitch', `${pitch}px`);
  if (canvas.classList.contains('active')) {
    resetColumns();
    for (const drop of leavers) drop.column = nearestColumn(drop.x);
  }
}

function resetColumns() {
  const rows = Math.ceil(height / rowHeight);
  offset = columnOffset();
  columns = [];
  for (let x = offset; x < width; x += pitch) {
    columns.push(makeColumn(x, rows));
  }
  draw(0);
}

function nearestColumn(x) {
  if (!columns.length) return null;
  const index = Math.round((x - offset) / pitch);
  return columns[Math.max(0, Math.min(columns.length - 1, index))];
}

// Mark where each answer drop is lit, so its column's own rain gives way to it.
function claimColumns() {
  for (const column of columns) column.claims.length = 0;
  for (const drop of [...landers, ...leavers]) {
    const time = elapsed - drop.start;
    if (time < 0 || !drop.column) continue;
    const last = drop.cells.length - 1;
    const lowest = Math.min(last, Math.floor(time * drop.speed));
    const highest = Math.max(0, Math.ceil((time - holdTime - fadeTime) * drop.speed));
    if (highest > lowest) continue;
    drop.column.claims.push([
      drop.top + highest * rowHeight - rowHeight / 2,
      drop.top + lowest * rowHeight + rowHeight / 2
    ]);
  }
}

function draw(delta) {
  elapsed += delta;
  // Show a still frame when the user prefers reduced motion.
  const frameTime = motion.matches ? Math.max(elapsed, startSpread + 1) : elapsed;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const glyphWidth = rowHeight * tileWidth / tileHeight;
  claimColumns();
  for (const column of columns) {
    const columnTime = frameTime - column.delay;
    for (let row = 0; row < column.cells.length; row++) {
      // Each row lights up a little later than its neighbor above it.
      const time = columnTime - row / column.speed;
      if (time < 0) break;
      const pass = Math.floor(time / column.period);
      const age = time - pass * column.period;
      if (age >= holdTime + fadeTime) continue;
      const centre = (row + 0.5) * rowHeight;
      if (column.claims.some(([top, bottom]) => centre > top && centre < bottom)) continue;

      const cell = column.cells[row];
      if (cell.pass !== pass) {
        startCell(cell, pass, column.blankChance);
        // A new stream starts at the top of the column.
        if (row === 0 && elapsed < Math.min(column.quietAt, dropOutAt)) dropStarts(column.x);
      }
      if (cell.blank) continue;
      drawCell(cell, age, column.x - glyphWidth / 2, row * rowHeight, glyphWidth, column.out, Math.min(column.quietAt, dropOutAt));
    }
  }
  drawLeavers(glyphWidth);
  drawLanders(glyphWidth);
  drawBreath(glyphWidth);
  // Rest once the rain has drained (or never fell) and no breath is under way.
  const drained = !raining && (dropOutAt === Infinity || elapsed >= dropOutAt + dropOut[1]);
  if (drained && !breath) canvas.classList.remove('active');
}

function drawLeavers(glyphWidth) {
  for (const drop of leavers) {
    const time = elapsed - drop.start;
    // The character stays until its stream starts, then fades as the stream's
    // pale head takes its place.
    if (time < letterFade) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, 1 - time / letterFade);
      ctx.font = `${type.fontWeight} ${rowHeight * atlasFontSize / tileHeight}px ${type.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = type.getPropertyValue('--rain-ink').trim();
      ctx.shadowColor = type.getPropertyValue('--rain-glow').trim();
      ctx.shadowBlur = Number(type.getPropertyValue('--rain-blur')) * rowHeight / tileHeight;
      ctx.translate(drop.x, drop.top);
      ctx.scale(1, stretchY);
      ctx.fillText(drop.character, 0, 0);
      ctx.restore();
    }
    if (time < 0) continue;
    for (let j = 0; j < drop.cells.length; j++) {
      const age = time - j / drop.speed;
      if (age < 0) break;
      if (age >= holdTime + fadeTime) continue;
      const cell = drop.cells[j];
      if (cell.pass === null) {
        startCell(cell, 0, drop.blankChance);
        // The first cell always shows, so each character visibly turns to code.
        if (j === 0) {
          cell.blank = false;
          dropStarts(drop.x);
        }
      }
      if (cell.blank) continue;
      drawCell(cell, age, drop.x - glyphWidth / 2, drop.top + j * rowHeight - rowHeight / 2, glyphWidth, drop.out);
    }
  }
}

function drawLanders(glyphWidth) {
  for (const drop of landers) {
    const time = elapsed - drop.start;
    if (time < 0) continue;
    const last = drop.cells.length - 1;
    for (let j = 0; j <= last; j++) {
      const age = time - j / drop.speed;
      if (age < 0) break;
      // A character's own cell is shown by the page: the stream drops it there
      // as it passes and goes on to the next one below. The last is the lowest.
      const target = drop.stops.get(j);
      if (target) {
        if (!target.landed) {
          target.landed = true;
          landing?.onLand(target);
          if (j === last) drop.landedAt = elapsed;
        }
        continue;
      }
      if (age >= holdTime + fadeTime) continue;
      const cell = drop.cells[j];
      if (cell.pass === null) {
        startCell(cell, 0, drop.blankChance);
        if (j === 0) dropStarts(drop.x);
      }
      if (cell.blank) continue;
      drawCell(cell, age, drop.x - glyphWidth / 2, drop.top + j * rowHeight - rowHeight / 2, glyphWidth, drop.out);
    }
  }
  if (landing && landers.every(drop => drop.landedAt !== null && elapsed - drop.landedAt >= settleTime)) {
    finishLanding();
  }
}

// Show every character that has not landed yet; with clear, drop the streams too.
function finishLanding(clear) {
  if (landing) {
    const {onLand, resolve} = landing;
    landing = null;
    for (const drop of landers) {
      for (const target of drop.stops.values()) {
        if (!target.landed) {
          target.landed = true;
          onLand(target);
        }
      }
      drop.landedAt ??= elapsed;
    }
    resolve();
  }
  if (clear) landers = [];
}

// Turn each character of the sent prompt ({x, y} centre in viewport pixels,
// character) into a stream falling from its place.
export function dissolveText(targets) {
  leavers = [];
  if (motion.matches || document.hidden || !raining || !columns.length) return;
  leavers = targets.map(target => {
    const column = nearestColumn(target.x);
    const count = Math.max(1, Math.ceil((height - target.y) / rowHeight) + 1);
    return {
      column,
      character: target.character,
      x: target.x,
      top: target.y,
      speed: column ? column.speed : random(7, 15),
      blankChance: column ? column.blankChance : 0.25,
      start: elapsed + random(0, dissolveSpread),
      out: random(...dropOut),
      cells: Array.from({length: count}, () => ({pass: null}))
    };
  });
}

// Send one stream onto each target ({x, y} centre in viewport pixels).
// onLand(target) runs as each one arrives; the promise settles when all have.
export function landText(targets, onLand) {
  finishLanding(true);
  return new Promise(resolve => {
    // A short spread, so the last letter is not kept waiting.
    const spread = Math.min(1.2, 0.4 + targets.length * 0.02);
    // One stream per column: on a narrow screen the answer wraps, and a
    // column holding letters on several lines drops them all, top line first.
    const streams = new Map();
    for (const target of targets) {
      const column = nearestColumn(target.x);
      const key = column || target;
      if (!streams.has(key)) streams.set(key, {column, targets: []});
      streams.get(key).targets.push(target);
    }
    landers = [...streams.values()].map(({column, targets: group}) => {
      const lowest = group.reduce((a, b) => (b.y > a.y ? b : a));
      const count = Math.floor((lowest.y + rowHeight / 2) / rowHeight) + 1;
      const top = lowest.y - (count - 1) * rowHeight;
      const stops = new Map();
      for (const target of group) {
        target.landed = false;
        stops.set(Math.max(0, Math.min(count - 1, Math.round((target.y - top) / rowHeight))), target);
      }
      return {
        column, stops, top,
        x: lowest.x,
        speed: column ? column.speed : random(7, 15),
        blankChance: column ? column.blankChance : 0.25,
        start: elapsed + random(0, spread),
        out: random(...dropOut),
        cells: Array.from({length: count}, () => ({pass: null})),
        landedAt: null
      };
    });
    // Each answer drop takes the place of a background stream, which drops out
    // as the answer drop starts, so the rain stays about as dense as before.
    const quiet = columns.filter(column => column.quietAt === Infinity);
    for (const drop of landers) {
      if (!quiet.length) break;
      const column = quiet.splice(Math.floor(Math.random() * quiet.length), 1)[0];
      column.quietAt = drop.start;
    }
    landing = {onLand, resolve};
    if (!landers.length || motion.matches || document.hidden || !raining) {
      finishLanding(true);
    }
  });
}

function tick(time) {
  if (time - lastTime >= 1000 / 60 - 1) {
    draw(Math.min((time - lastTime) / 1000, 0.12));
    lastTime = time;
  }
  if (canvas.classList.contains('active')) animation = requestAnimationFrame(tick);
}

function schedule() {
  cancelAnimationFrame(animation);
  lastTime = performance.now();
  if (canvas.classList.contains('active') && !motion.matches && !document.hidden) animation = requestAnimationFrame(tick);
}

export function setRainActive(active) {
  if (active === raining) return;
  raining = active;
  if (active) {
    elapsed = 0;
    dropOutAt = Infinity;
    finishLanding(true);
    leavers = [];
    breath = null;
    canvas.classList.add('active');
    resetColumns();
  } else {
    finishLanding();
    dropOutAt = elapsed + linger;
    if (motion.matches) canvas.classList.remove('active');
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
