# NeoLink

A minimal Matrix-inspired chat. Green code falls while the local model loads or prepares a reply. Type at the blinking cursor at the top and press Enter or the mobile keyboard’s Send key. Only the latest reply appears at the bottom. Each message starts with fresh context.

[Open NeoLink](https://laozhuca.github.io/neolink/)

To run locally:

    python -m http.server 8000 --directory dist

Open http://localhost:8000. The first prompt downloads Transformers.js and the quantized SmolLM2-360M-Instruct model. Allow several hundred MB of free browser storage. The download percentage appears at the bottom while the model loads. Inference runs in a browser worker, and prompts stay on the device. The animation respects the system’s reduced-motion preference.

GitHub Pages serves the contents of dist from the root of the gh-pages branch.
