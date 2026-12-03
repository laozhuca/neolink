# NeoLink
A Matrix-inspired, browser-local LLM chat with animated code rain and an original wireframe rabbit. Serve the static files with any HTTP server.

    python -m http.server 8000 --directory dist

Visit http://localhost:8000. The first message downloads Transformers.js from jsDelivr and the quantized SmolLM2-360M-Instruct model from Hugging Face. Allow several hundred MB of free browser storage. Inference runs in a Web Worker using WebAssembly. Conversations stay in memory and New session clears the transcript. The small model suits short exchanges and may give inaccurate answers.

For GitHub Pages, publish the contents of dist as the site root.
