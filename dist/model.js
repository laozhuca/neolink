const voice = 'You are the voice on a forgotten terminal inside the Matrix. Write one eerie clue in 14 words or fewer. Make something ordinary behave impossibly. Leave the riddle unsolved.';
const motifs = [
  ['mirror', 'Your reflection left the mirror. Why is the glass still warm?'],
  ['payphone', 'The payphone takes coins minted tomorrow. You have exact change.'],
  ['elevator', 'The elevator remembers a floor they deleted.'],
  ['clock', 'You unplugged the clock. Something behind the wall kept ticking.'],
  ['cat', 'The second cat casts the first one’s shadow.'],
  ['key', 'The key fits the sound of the lock turning.'],
  ['screen', 'Who wiped the fingerprints from inside your screen?'],
  ['printer', 'The printer jams on the page where you wake up.']
];

let generator;
let lastMotif = Math.floor(Math.random() * motifs.length);

async function makeReply(signal) {
  // Step to a different image on every turn, even for the same signal.
  lastMotif = (lastMotif + 1 + Math.floor(Math.random() * (motifs.length - 1))) % motifs.length;
  const [image, backup] = motifs[lastMotif];
  const result = await generator([
    {role: 'system', content: voice},
    {role: 'user', content: 'Signal: What time is it?\nImage: watch'},
    {role: 'assistant', content: 'Your watch has two hands. Whose wrist is it holding?'},
    {role: 'user', content: `Signal: ${signal}\nImage: ${image}\nReturn only the clue, using the image.`}
  ], {max_new_tokens: 28, do_sample: true, temperature: 0.8, top_p: 0.9});
  const text = result[0].generated_text.at(-1).content.trim().replace(/^["“]|["”]$/g, '');
  // Keep a complete transmission when the small model rambles or trails off.
  const line = text.match(/^[^\n.!?]+[.!?]+(?:\s+[^\n.!?]+[.!?]+)?/)?.[0].trim() || '';
  return line.toLowerCase().includes(image) && line.split(/\s+/).length <= 14 ? line : backup;
}

self.onmessage = async ({data: messages}) => {
  try {
    if (!generator) {
      self.postMessage({status: 'Downloading model on first use…'});
      const {pipeline, env} = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      generator = await pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        device: 'wasm', dtype: 'q4',
        progress_callback: p => {
          if (p.status === 'progress' && Number.isFinite(p.progress)) {
            self.postMessage({status: 'Loading ' + p.file.split('/').pop() + ' · ' + Math.round(p.progress) + '%'});
          }
        }
      });
    }
    self.postMessage({status: 'Generating locally…'});
    self.postMessage({answer: await makeReply(messages.at(-1).content)});
  } catch (error) {
    self.postMessage({error: error.message || String(error)});
  }
};
