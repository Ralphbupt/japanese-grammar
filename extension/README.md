# jpnotes browser extension

Hover dictionary for JLPT words on any page (reading, 中文 / English meaning, level) that saves words into the jpnotes.dev 生词本.

- `node extension/build-dict.js` — `src/dict.json` from the site's word lists (`dist/quiz/{lv}-words.{zh,en}.json`, so `npm run build` first) plus `basic.json` (very common words the site's lists leave out).
- `src/` is the unpacked extension (Manifest V3): `deinflect.js` (inflected form → dictionary forms), `lookup.js` (longest word at the pointer), `content.js` (hover card, saving, handing saved words to jpnotes.dev), `popup.html/js` (on/off, language, saved words).
- Saved words stay in `chrome.storage.local` until the reader opens jpnotes.dev; the content script there writes them into `jp_quiz_v1 → words` and posts `{jpext: 1, op: 'words'}`, which `site/settings-modal.js` turns into a state reload + account sync (GA `ext_words`).
- Nothing is sent anywhere: no analytics, no page text or address leaves the browser.
- Try it: chrome://extensions → Developer mode → Load unpacked → `extension/src`.
- Package for the Chrome Web Store: `cd extension/src && zip -r ../jpnotes-extension.zip .`

Full dictionary (since v0.2): `node extension/build-jmdict.js <jmdict-eng.json>` (from scriptin/jmdict-simplified releases) → `extension/out/dict/` (256 shards by first character `codePoint % 256` + `index.json`; not in git). Upload to R2: `jpnotes-audio/ext/dict/<version>/<xx>.json` (immutable) and `ext/dict/index.json` (max-age 3600). `src/background.js` downloads them into IndexedDB once and checks daily; content scripts ask it for one shard at a time and fall back to the bundled core. JMdict is CC BY-SA 4.0 (EDRDG) — credited in the popup, STORE.md and about.md. `node extension/test-lookup.js` runs the lookup regression cases.
