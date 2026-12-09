// The sound of the code rain, made in the browser: a dark chord that fades in
// while the agent thinks, and an electric whine that swells whenever one of a
// random few drops starts to fall, and with each breath of the screen while idle.

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const pick = list => list[Math.floor(Math.random() * list.length)];
// The electric whine: two high tones that pulse together at a mains-like
// 38.3 times a second, with its double and triple, like current in a wire.
const whinePitches = [10493, 13506];
const hum = 38.3;
// How loud the whine is between swells.
const whineFloor = 0.02;

export function rainVoices(ctx, output) {
  // The electric whine: two high tones whose level pulses at the hum and its
  // double and triple. Returns the node to take it from; its sources go in
  // the given list, to start and stop.
  function whine(sources) {
    const current = ctx.createGain();
    current.gain.value = 0.45;
    for (const [multiple, depth] of [[1, 0.2], [2, 0.3], [3, 0.25]]) {
      const pulse = ctx.createOscillator();
      pulse.frequency.value = hum * multiple;
      const amount = ctx.createGain();
      amount.gain.value = depth;
      pulse.connect(amount).connect(current.gain);
      sources.push(pulse);
    }
    for (const [frequency, level] of [[whinePitches[0], 1], [whinePitches[1], 1.1]]) {
      const tone = ctx.createOscillator();
      tone.frequency.value = frequency;
      const gain = ctx.createGain();
      gain.gain.value = level;
      tone.connect(gain).connect(current);
      sources.push(tone);
    }
    return current;
  }
  const pan = place => Math.max(-1, Math.min(1, place * 1.2 - 0.6));

  const master = ctx.createGain();
  master.gain.value = 1;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  master.connect(limiter).connect(output);

  // A dark echo, so the glints hang in the air.
  const send = ctx.createGain();
  send.gain.value = 0.45;
  for (const [time, pan] of [[0.17, -0.7], [0.29, 0.7], [0.43, 0]]) {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = time;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.45;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 9000;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    send.connect(delay).connect(tone).connect(feedback).connect(delay);
    tone.connect(side).connect(master);
  }

  let bed = null;
  return {
    // The background: a steady, dark G minor chord with a flat sixth, through
    // a low filter, over a quiet low rumble. Its level only fades in and out.
    start(time, fade = 1.5) {
      this.stop(time, 0.05);
      // Fading in and fading out each have their own gain, so neither has to
      // read where the other is.
      const rise = ctx.createGain();
      rise.gain.setValueAtTime(0, time);
      rise.gain.linearRampToValueAtTime(1, time + fade);
      const fall = ctx.createGain();
      rise.connect(fall).connect(master);
      const sources = [];

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.Q.value = 0.7;
      filter.connect(rise);
      // One voice per note: two slightly out of tune would beat against each
      // other and make the level rise and fall.
      for (const [note, level] of [[31, 0.042], [43, 0.085], [46, 0.057], [50, 0.05], [51, 0.02], [55, 0.034], [58, 0.023]]) {
        const voice = ctx.createOscillator();
        voice.type = 'sawtooth';
        voice.frequency.value = hz(note);
        const gain = ctx.createGain();
        gain.gain.value = level;
        voice.connect(gain).connect(filter);
        sources.push(voice);
      }
      const sub = ctx.createOscillator();
      sub.frequency.value = hz(19);
      const subLevel = ctx.createGain();
      subLevel.gain.value = 0.01;
      sub.connect(subLevel).connect(rise);
      sources.push(sub);

      // The electric whine: always faintly there, swelling when a drop
      // sounds.
      const charge = ctx.createGain();
      charge.gain.value = whineFloor;
      const lean = ctx.createStereoPanner();
      const current = whine(sources);
      current.connect(charge).connect(lean).connect(fall);

      for (const node of sources) node.start(time);
      bed = {fall, sources, charge, lean};
    },
    stop(time, fade = 2) {
      if (!bed) return;
      const {fall, sources} = bed;
      bed = null;
      fall.gain.setValueAtTime(1, time);
      fall.gain.linearRampToValueAtTime(0, time + fade);
      for (const node of sources) node.stop(time + fade + 0.05);
    },
    // A drop makes the electric whine swell up and fade away, leaning to
    // where the drop is across the screen (0 left, 1 right).
    glint(time, place, level = 0.05) {
      if (!bed) return;
      const {charge, lean} = bed;
      const rise = 0.15 + Math.random() * 0.2;
      const hold = 0.3 + Math.random() * 0.6;
      charge.gain.setTargetAtTime(level, time, rise);
      charge.gain.setTargetAtTime(whineFloor, time + hold, 0.4 + Math.random() * 0.4);
      lean.pan.setTargetAtTime(pan(place), time, 0.3);
    },
    // The idle breath: the whine alone swells in as the matrix lights up,
    // holds, and fades as it dims, leaning to where the breath starts.
    breath(time, place, rise, hold, fall, level = 0.08) {
      const sources = [];
      const shape = ctx.createGain();
      shape.gain.setValueAtTime(0, time);
      shape.gain.linearRampToValueAtTime(level, time + rise);
      shape.gain.setValueAtTime(level, time + rise + hold);
      shape.gain.linearRampToValueAtTime(0, time + rise + hold + fall);
      const side = ctx.createStereoPanner();
      side.pan.value = pan(place);
      whine(sources).connect(shape).connect(side).connect(master);
      for (const node of sources) {
        node.start(time);
        node.stop(time + rise + hold + fall + 0.05);
      }
    }
  };
}

// Only a few drops sound: about one in twenty, at most one each 0.4 s.
const glintChance = 0.05;
const glintGap = 0.4;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const muteKey = 'neolink-muted';
let ctx, voices, thinking = false, lastGlint = 0;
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

// The first click, tap or key press lets the page make sound from then on,
// so idle streams can be heard before any message is sent.
export function unlockSound() {
  ready();
}

// The screen breathes while idle, starting at place (0 left, 1 right).
export function breathSound(place, rise, hold, fall) {
  if (!ctx || muted || ctx.state !== 'running') return;
  voices.breath(ctx.currentTime, place, rise, hold, fall);
}

// The agent starts thinking: the background fades in.
export function startThinkingSound() {
  thinking = true;
  if (ready()) voices.start(ctx.currentTime);
}

// The answer is there: the background fades out.
export function stopThinkingSound() {
  thinking = false;
  if (ctx) voices.stop(ctx.currentTime);
}

// A drop starts to fall at place (0 left, 1 right); now and then it glints.
export function dropSound(place) {
  if (!ctx || muted || ctx.state !== 'running') return;
  if (Math.random() >= glintChance || ctx.currentTime - lastGlint < glintGap) return;
  lastGlint = ctx.currentTime;
  voices.glint(ctx.currentTime, place, 0.05 + Math.random() * 0.06);
}

export function setMuted(value) {
  muted = value;
  try { localStorage.setItem(muteKey, value ? '1' : '0'); } catch {}
  if (value && ctx) voices.stop(ctx.currentTime, 0.2);
  // Turned on while the agent thinks: it is heard at once.
  if (!value && thinking && ready()) voices.start(ctx.currentTime);
}
