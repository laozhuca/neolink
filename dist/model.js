const voice = 'You write the last line of riddles from inside the Matrix. End each fragment with one eerie question, eight words or fewer. Leave the mystery open.';
const fragments = [
  ['Your reflection left the mirror.', 'Why is the glass still warm?'],
  ['The payphone takes coins minted tomorrow.', 'Who gave you exact change?'],
  ['The elevator remembers a deleted floor.', 'Who pressed the button from inside?'],
  ['You unplugged the clock.', 'What keeps ticking behind the wall?'],
  ['Two cats passed. One shadow stayed.', 'Which one did you see yesterday?'],
  ['The key turns before your hand does.', 'Who heard the lock tomorrow?'],
  ['A handprint clouds the dark screen.', 'Who touched it from inside?'],
  ['The printer jams on your name.', 'Who sent the next page?']
];

let generator;
let lastFragment = Math.floor(Math.random() * fragments.length);

async function makeReply(signal) {
  // Step to a different image on every turn, even for the same signal.
  lastFragment = (lastFragment + 1 + Math.floor(Math.random() * (fragments.length - 1))) % fragments.length;
  const [opening, ending] = fragments[lastFragment];
  const result = await generator([
    {role: 'system', content: voice},
    {role: 'user', content: 'Signal: Hello?\nFragment: The line went dead.'},
    {role: 'assistant', content: 'Who is breathing on the other end?'},
    {role: 'user', content: `Signal: ${signal}\nFragment: ${opening}\nWrite only the final question.`}
  ], {max_new_tokens: 20, do_sample: true, temperature: 0.8, top_p: 0.9});
  const text = result[0].generated_text.at(-1).content.trim();
  const question = text.match(/^(?:who|whose|what|when|where|why|how|which)\b[^.!?\n]*\?/i)?.[0];
  if (question && (opening + ' ' + question).split(/\s+/).length <= 14) {
    return opening + ' ' + question;
  }
  return opening + ' ' + ending;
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
