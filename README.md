# NeoLink

A minimal Matrix-inspired chat. Green code falls while the local model loads or prepares a reply. Type at the blinking cursor at the top and press Enter or the mobile keyboard’s Send key. Only the latest reply appears at the bottom. Each message starts with fresh context.

[Open NeoLink](https://laozhuca.github.io/neolink/)

To run locally:

    python -m http.server 8000 --directory dist

Open http://localhost:8000. The animation respects the system’s reduced-motion preference.

## Where replies come from

When `replyServer` in `dist/app.js` is set, each message goes to NeoLink's reply server (`server/`), which asks DeepSeek V4 Flash through OpenRouter for one line. Nothing is downloaded, and the prompt appears at once. Messages leave the device; the server does not log them.

Without a reply server, or when it cannot be reached, the page loads Transformers.js and a quantized SmolLM2 model into the browser instead (SmolLM2-360M-Instruct, or SmolLM2-135M-Instruct on iPhone and iPad), and prompts stay on the device. Allow several hundred MB of free browser storage.

## Reply server

`server/oracle.py` uses only the Python standard library. It holds the OpenRouter key, answers only the site's origin, allows each visitor 6 messages a minute and 200 a day, stops after 5,000 replies a day, and refuses messages over 500 characters. The counts live in memory, so it runs as a single Cloud Run instance.

To deploy it (needs `gcloud` signed in to the project):

    PROJECT=your-project server/deploy.sh

The first run asks for an OpenRouter key and stores it in Secret Manager. Use a key made for NeoLink, with a credit limit set in OpenRouter: the server is public, and that limit caps what it can spend. Then set `replyServer` in `dist/app.js` to the printed `/reply` URL.

To run it locally:

    OPENROUTER_API_KEY=... ALLOWED_ORIGINS=http://localhost:8000 python3 server/oracle.py

GitHub Pages serves the contents of dist from the root of the gh-pages branch.
