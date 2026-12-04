const voice = 'Speak from inside the Matrix. Find the subject of the incoming message. Turn that very subject into one eerie, impossible question of at most 14 words. Reuse a concrete word from the message. Write only the question.';
const filler = new Set('a an the to of in at by on and or i my me you your we our is are am be been do does did can could would should will have has how what which who why when where tell please about write explain give help make some it that this for with more long essay come from does into write some really very want would like something'.split(' '));
let generator;

function words(text) {
  return text.match(/[\p{L}\p{N}]+/gu) || [];
}

// Treat simple inflections ("train", "trains", "training") as the same word.
function sameWord(a, b) {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short) && long.length - short.length <= 3;
}

// Take the first sentence, without a role label, markdown or wrapping quotes.
// Dots inside numbers ("3.14") do not end it, and "...?" stays whole.
function firstSentence(text) {
  const body = text.trim()
    .replace(/^(?:assistant|answer|neolink|question|reply)\s*:\s*/i, '')
    .replace(/^[\s"'“”‘’«»*_`~#>]+/, '');
  return body.match(/^(?:[^.!?\n]|\.(?=\d))+[.!?]+/)?.[0];
}

async function makeReply(signal) {
  const tokens = words(signal);
  const details = tokens.filter(word => !filler.has(word.toLowerCase()));
  const topic = details.slice(-3).join(' ') || signal.trim().split(/\s+/).slice(0, 3).join(' ');
  const result = await generator([
    {role: 'system', content: voice},
    {role: 'user', content: 'Why do trains run late?'},
    {role: 'assistant', content: 'If the trains run late, why do their shadows arrive on time?'},
    {role: 'user', content: 'How do I make coffee?'},
    {role: 'assistant', content: 'Who stirred the coffee before your spoon touched the cup?'},
    {role: 'user', content: `Message: ${signal}\nWrite a cryptic line about ${topic}. Keep its subject recognizable.`}
  ], {max_new_tokens: 28, do_sample: true, temperature: 0.65, top_p: 0.9});
  const line = firstSentence(result[0].generated_text.at(-1).content);
  const anchors = details.length ? details : tokens;
  if (line && line.toLowerCase() !== signal.trim().toLowerCase() && line.split(/\s+/).length <= 14) {
    const used = words(line.toLowerCase());
    if (anchors.some(word => used.some(other => sameWord(word.toLowerCase(), other)))) return line;
  }

  // Keep the user's own subject even when the model wanders or runs long.
  return `Who wrote “${Array.from(topic).slice(0, 64).join('')}” into the simulation before you asked?`;
}

self.onmessage = async ({data: messages}) => {
  try {
    if (!generator) {
      const {pipeline, env} = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      // Report one overall download percentage across the model's files.
      const files = new Map();
      let shown = -1;
      generator = await pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        device: 'wasm', dtype: 'q4',
        progress_callback: info => {
          if (info.status !== 'progress' || !info.total) return;
          files.set(info.file, [info.loaded, info.total]);
          let loaded = 0, total = 0;
          for (const [done, size] of files.values()) { loaded += done; total += size; }
          const percent = Math.floor(loaded / total * 100);
          if (percent !== shown) self.postMessage({progress: shown = percent});
        }
      });
      self.postMessage({ready: true});
    }
    self.postMessage({answer: await makeReply(messages.at(-1).content)});
  } catch (error) {
    self.postMessage({error: error.message || String(error)});
  }
};
