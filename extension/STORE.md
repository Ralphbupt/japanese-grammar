# Chrome Web Store listing

Version 0.10.2. Package: `extension/jpnotes-extension.zip` (not in git — `cd extension/src && zip -r -q -X ../jpnotes-extension.zip . -x '.DS_Store'`).

Category: Education. Default language: English. The name and short description come from `src/_locales/` (en, zh_CN, zh_TW, vi, ko), so the store shows them in the reader's language by itself; the long description and screenshots are entered per language in the dashboard — English and Chinese (Simplified) below, the other three fall back to English.
Privacy policy URL: https://jpnotes.dev/about/#extension-privacy
Homepage: https://jpnotes.dev/extension/ (noindex and without an install button until `EXT_STORE_URL` in build.js holds the listing's address — set it the day the listing goes live, then push)
Single purpose (asked by the store): "Look up Japanese words on web pages with their JLPT level, and save them to a jpnotes.dev word list."
Permission justification
- Host permissions (all sites): "The extension looks up the Japanese word under the mouse pointer on whatever page the user is reading — including text in frames of the page and in text boxes (never password fields) — and (when the user turns it on) marks JLPT words and adds furigana on that page. Text is processed locally and never sent anywhere."
- storage: "Keeps the user's settings and the words they save."
- alarms: "Checks once a day whether a new version of the dictionary is available."
- (No clipboard permission: the copy key / button writes the word with `navigator.clipboard.writeText` on the user's own key press or click; the clipboard is never read.)
- Host permission https://audio.jpnotes.dev/*: "Downloads the full offline dictionary (static files) once and its updates; no user data is sent."
Data usage: does not collect or transmit any user data (tick "not collected" for every category). After a fresh install the extension opens `https://jpnotes.dev/extension/welcome/` once (an ordinary visit to the site; reviewers may ask — it is the quick start), and on jpnotes.dev pages only it marks the page with its version (`<html data-jpext>`), so the site can say "installed".

## English

Name: jpnotes — JLPT Hover Dictionary & Furigana

Short description (≤132 chars):
Hover over Japanese on any page: reading, meaning and JLPT level (N5–N1). Furigana, level colours, and a word list that syncs.

Description:
Reading Japanese news, blogs or social media? Rest the mouse on a word and jpnotes shows:
• its reading and meaning (English, Chinese, Vietnamese or Korean)
• its JLPT level, N5 to N1
• an example sentence and the word read aloud
• how many jpnotes.dev practice questions use it, with a link to try one

Conjugated forms are understood: 行かなかった, 見ています and 面白かった are looked up as 行く, 見る and 面白い.

It stays out of your way: have the card come up on hover, or only while you hold Shift, Alt or Ctrl; switch the dictionary on and off with a keyboard shortcut; turn the extension off on any site.

Turn on page modes from the toolbar:
• Mark levels — JLPT words get a coloured underline per level, so you see which words are exam vocabulary
• Furigana — readings over the kanji

You decide how much help you get. A slider marks the hardest 5–100% of each page's words. Or leave it on Auto: jpnotes marks only the words you probably don't know, judged from the level you are studying for, the words you looked up or saved, and your jpnotes word list. Press “I know it” on a card and that word is never marked again.

The toolbar also tells you how hard a page is before you read it: its words by JLPT level, and the share you probably know.

Press “＋ Word list” to keep a word. Your words go into your free jpnotes.dev word list the next time you open the site, where you can review them with spaced repetition — and if you are signed in, on every device. The toolbar also gives you a 5-question quiz on the words you looked up today.

Covers everyday Japanese too: after install it downloads a full offline dictionary of about 300,000 words and 150,000 names of people and places (JMdict, JMnedict), so news vocabulary and names are there as well — a name gets its reading and a “place” / “surname” label and is never marked as a word to learn; JLPT words come with Chinese meanings.

Private by design: everything runs in your browser. No page text, addresses or lookups are sent anywhere, and there are no analytics.

The card also says which form a conjugated word is (行かなかった: negative, past), lists a spelling’s other readings (市場: いちば, also しじょう) and the words a compound is made of, with their levels, and shows each kanji’s readings and the word’s pitch accent.

Numbers come in plain figures: 令和7年 → 2025, 1億2000万円 → ¥120,000,000, 6畳 → 9.72 m².

Works where the text is: inside frames, inside text boxes, and — with Shift held — on a picture’s description.

Keyboard: with a card up, S saves the word, P reads it aloud, C copies it, and Shift + ← → move to the word before and after.

Dictionary: JMdict, JMnedict and KANJIDIC (EDRDG, CC BY-SA 4.0). Pitch accents: Kanjium (CC BY-SA 4.0). JLPT levels come from Jonathan Waller's JLPT lists (tanos.co.uk, CC BY); words not in those lists show a level estimated from jpnotes questions, marked “~”.

Made by jpnotes.dev — free JLPT N5–N1 grammar notes, practice questions, listening and mock tests.

## 中文（简体）

名称：jpnotes — JLPT 日语划词查词与注音

简短说明（来自 `_locales/zh_CN`）：
鼠标停在网页的日语上，显示读音、意思和 JLPT 级别（N5–N1）。可加注音、按级别标色，存词进生词本。

详细说明：
看日语新闻、博客、社交媒体时，把鼠标停在词上，jpnotes 会显示：
• 读音和中文（或英文）意思
• JLPT 级别，N5 到 N1
• 例句，以及单词朗读
• jpnotes.dev 上有几道练习题用到这个词，点一下就能去做

动词、形容词的变形也认得：行かなかった、見ています、面白かった 会按 行く、見る、面白い 来查。

不打扰你：可以鼠标一停就出卡片，也可以设成按住 Shift、Alt 或 Ctrl 才出；一个快捷键开关查词；不想用的网站可以单独关闭。

在工具栏里还能打开两个页面模式：
• 标出级别：JLPT 词按级别画上不同颜色的下划线，一眼看出哪些是考试词汇
• 注音：给汉字加上假名

提示多少由你决定。拖动滑块，只标出每一页里最难的 5%–100% 的词；或者交给「自动」：jpnotes 只标你大概不认识的词，依据是你在学的级别、你查过和存过的词，以及你的 jpnotes 生词本。在卡片上点「已会」，这个词以后就不再标出。

工具栏还会告诉你这一页有多难：各级别的词占多少，你大概认识其中的百分之几。

点「＋ 生词本」存下这个词。下次打开 jpnotes.dev，词会进到你的免费生词本，用间隔重复来背；登录的话，所有设备都同步。工具栏里还有一个 5 题小测验，考你今天查过的词。

不只是 JLPT 词：装好后会下载一本完整的离线词典（约 30 万词，外加 15 万个人名、地名，来自 JMdict 和 JMnedict），新闻用词、人名地名都能查——人名地名只给读音和「地名」「姓」这样的标注，不会当成生词标出来；JLPT 词带中文释义，其他词目前是英文释义。

保护隐私：所有功能都在你的浏览器里运行。不会上传任何网页内容、网址或查词记录，也没有任何统计代码。

卡片还会告诉你变形是哪一种（行かなかった：否定、过去），列出同一写法的其他读音（市場：いちば，也读 しじょう）和复合词由哪几个词组成、各是几级，并标出声调（东京音）。

数字直接换算：令和7年 → 2025 年，1億2000万円 → ¥120,000,000，6畳 → 9.72 m²。

哪里有日文都能查：页面内嵌的框架、输入框，以及图片的文字说明（按住 Shift 把鼠标停在图片上）。

键盘操作：卡片出现时，S 存词，P 朗读，C 复制，Shift + ← → 看前一个、后一个词。

词典：JMdict、JMnedict、KANJIDIC（EDRDG，CC BY-SA 4.0 授权）。声调：Kanjium（CC BY-SA 4.0 授权）。JLPT 级别来自 Jonathan Waller 整理的 JLPT 词表（tanos.co.uk，CC BY 授权）；不在这份词表里的词，级别按 jpnotes 题库估算，显示为「约 N2」。

由 jpnotes.dev 制作：免费的 JLPT N5–N1 语法笔记、练习题、听力和模拟考试。

## Pictures (`store-shots/`, 1280×800, 24-bit PNG)
1. `1-hover-{en,zh}.png` — hover card on a news article (meaning, level, example, practice link)
2. `2-levels-furigana-{en,zh}.png` — Mark levels + furigana on an article, on auto for an N3 reader (only the harder words are marked; `auto-n3.png` from `ext-test.js` with `SHOTS`)
3. `3-popup-{en,zh}.png` — toolbar popup beside a headline: how much help (auto / slider), the page line, today's quiz (made by `ext-test.js` with `SHOTS`, like 1 and 4)
4. `4-wordlist-{en,zh}.png` — the jpnotes.dev word list with the saved words
- Small promo tile (440×280, required): `promo-small-440x280-rgb.png` (no alpha channel — the store refuses one).
- Store icon: `src/icon128.png` (the site's 文 tile, resized from `site/icons/favicon-512.png` — the same mark as the promo tile).

## What is different from other hover dictionaries
For the listing's wording and for answering readers (10ten Japanese Reader is the one they mention; checked against its store page on 2026-12-11):
- JLPT level on every word, and a page mode that underlines words by level
- Furigana and level marks for a share of the page: the reader's slider (hardest N %), or auto from their level, lookups, saved and known words
- How hard a page is: its words by level and the share the reader probably knows
- A word list with spaced repetition on jpnotes.dev, synced to the account
- Links to practice questions that use the word
- Meanings in Chinese, Traditional Chinese, Vietnamese and Korean for the ~7,400 JLPT words
Since 0.9 / 0.10 also what 10ten is known for: the conjugation named, every reading of a spelling, kanji readings, pitch accent, era-year and unit conversion, lookups in frames, text boxes and pictures' alt text, keys on the card.
What 10ten has and this does not: currency conversion (it fetches exchange rates; this extension makes no such request), its card drawn in the top page for text inside a small frame (ours is drawn inside the frame), a touch-screen puck, Firefox / Safari / Edge store builds, WaniKani and Bunpro labels, dictionaries in several European languages. Not measured side by side: 10ten could not be run in the test browser here.

## Submitting
1. Developer account: chromewebstore.google.com/devconsole, one-time US$5, with the address that will own the listing (a contact email is shown publicly — hello@jpnotes.dev).
2. New item → upload `jpnotes-extension.zip`.
3. Store listing: long description (above), category Education, language English; add Chinese (Simplified) with its description and the `-zh` screenshots. Screenshots 1–4, small promo tile.
4. Privacy practices: single purpose, the four permission justifications (above), "no remote code" (all scripts are in the package; the dictionary download is data), data usage = nothing collected (the "signed in on jpnotes.dev: yes / no" flag behind the popup's account line stays in the browser's local storage and is not authentication information: no address, no token), privacy policy URL.
5. Distribution: public, all regions. Review usually asks about the all-sites host permission — the justification above is the answer.
6. After it is published: put the store link on `/about/` and in the site's word-list page, and tell readers who asked.

Before each new upload: bump `version` in `src/manifest.json`, `node extension/test-lookup.js`, `node extension/test-hint.js`, `node ~/jpnotes-ops/tools/ext-test.js` (loads the unpacked extension in a headless Chromium; 92 checks, against the dictionary built in `extension/out/dict/`), `node extension/test-convert.js`, rebuild the zip. When build-jmdict.js's output changed, upload the new shards and `index.json` to R2 before the upload to the store (README, “Full dictionary”) — a copy with the old dictionary works, but has no names, no kana spellings, no other readings, and pitch accent only for the JLPT core words.
