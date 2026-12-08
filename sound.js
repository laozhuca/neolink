// The sound of the code rain, made in the browser: an airy hiss with faint
// glassy ticks while it falls, and a soft chime as each answer letter lands.

// Pentatonic notes, so random ticks never clash.
const scale = [0, 2, 4, 7, 9];
const note = (octave, step) => 440 * 2 ** (octave - 4 + (scale[step] - 9) / 12);
const pick = list => list[Math.floor(Math.random() * list.length)];

// Builds the voices on an audio context. Times are in the context's seconds,
// so the same code plays live or renders ahead.
export function rainVoices(ctx, output) {
  const master = ctx.createGain();
  master.gain.value = 1.5;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -18;
  limiter.ratio.value = 6;
  master.connect(limiter).connect(output);

  // A short stereo echo gives the ticks a sense of space.
  const send = ctx.createGain();
  send.gain.value = 0.35;
  for (const [time, pan] of [[0.13, -0.6], [0.21, 0.6]]) {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = time;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 3200;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    send.connect(delay).connect(dull).connect(feedback).connect(delay);
    dull.connect(side).connect(master);
  }

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function blip(time, frequency, level, decay, wave = 'sine') {
    const tone = ctx.createOscillator();
    tone.type = wave;
    tone.frequency.value = frequency * (1 + (Math.random() - 0.5) * 0.004);
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(0, time);
    shape.gain.linearRampToValueAtTime(level, time + 0.003);
    shape.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    const place = ctx.createStereoPanner();
    place.pan.value = Math.random() * 1.6 - 0.8;
    tone.connect(shape).connect(place);
    place.connect(master);
    place.connect(send);
    tone.start(time);
    tone.stop(time + decay + 0.02);
  }

  let hiss = null;
  let until = 0;
  return {
    start(time) {
      this.stop(time, 0.05);
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 5200;
      band.Q.value = 0.7;
      const level = ctx.createGain();
      level.gain.setValueAtTime(0, time);
      level.gain.linearRampToValueAtTime(0.05, time + 0.5);
      // A slow swell, so the hiss breathes like falling water.
      const swell = ctx.createOscillator();
      swell.frequency.value = 0.23;
      const depth = ctx.createGain();
      depth.gain.value = 0.015;
      swell.connect(depth).connect(level.gain);
      // The fade at the end has its own gain, apart from the swell's.
      const fader = ctx.createGain();
      source.connect(band).connect(level).connect(fader).connect(master);
      source.start(time);
      swell.start(time);
      hiss = {source, swell, fader};
      until = Infinity;
    },
    stop(time, fade = 1.2) {
      until = Math.min(until, time + fade * 0.6);
      if (!hiss) return;
      const {source, swell, fader} = hiss;
      hiss = null;
      fader.gain.setValueAtTime(1, time);
      fader.gain.linearRampToValueAtTime(0, time + fade);
      source.stop(time + fade + 0.05);
      swell.stop(time + fade + 0.05);
    },
    // The faint ticks of glyphs changing, scattered at random between from and to.
    ticks(from, to) {
      for (let time = from; time < Math.min(to, until); time += -Math.log(1 - Math.random()) / 16) {
        blip(time, note(pick([6, 6, 7]), pick([0, 1, 2, 3, 4])), 0.012 + Math.random() * 0.02, 0.03 + Math.random() * 0.06);
      }
    },
    // A letter of the answer lands.
    land(time) {
      blip(time, note(pick([5, 5, 6]), pick([0, 1, 2, 3, 4])), 0.08, 0.35, 'triangle');
    }
  };
}

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const muteKey = 'neolink-muted';
let ctx, voices, timer, ending, scheduled = 0, lastLand = 0;
export let muted = (() => {
  try { return localStorage.getItem(muteKey) === '1'; } catch { return false; }
})();

// Only call from a click or key press: browsers start sound only then.
function ready() {
  if (!AudioContextClass || muted) return false;
  if (!ctx) {
    ctx = new AudioContextClass();
    voices = rainVoices(ctx, ctx.destination);
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}));
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return true;
}

export function startRainSound() {
  if (!ready()) return;
  voices.start(ctx.currentTime);
  scheduled = ctx.currentTime;
  clearTimeout(ending);
  clearInterval(timer);
  // Schedule the ticks a little ahead, so a busy page cannot make them stutter.
  timer = setInterval(() => {
    const ahead = ctx.currentTime + 0.25;
    voices.ticks(Math.max(scheduled, ctx.currentTime), ahead);
    scheduled = ahead;
  }, 100);
}

export function stopRainSound() {
  if (!ctx) return;
  voices.stop(ctx.currentTime);
  clearTimeout(ending);
  ending = setTimeout(() => clearInterval(timer), 1500);
}

export function landSound() {
  if (!ctx || muted) return;
  // Letters landing in the same moment share one chime.
  if (ctx.currentTime - lastLand < 0.045) return;
  lastLand = ctx.currentTime;
  voices.land(ctx.currentTime);
}

export function setMuted(value) {
  muted = value;
  try { localStorage.setItem(muteKey, value ? '1' : '0'); } catch {}
  if (value && ctx) {
    voices.stop(ctx.currentTime, 0.15);
    clearInterval(timer);
  }
}
