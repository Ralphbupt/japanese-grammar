# Chrome Web Store listing

Version 0.4.0. Package: `extension/jpnotes-extension.zip` (not in git — `cd extension/src && zip -r -q -X ../jpnotes-extension.zip . -x '.DS_Store'`).

Category: Education. Default language: English. The name and short description come from `src/_locales/` (en, zh_CN, zh_TW, vi, ko), so the store shows them in the reader's language by itself; the long description and screenshots are entered per language in the dashboard — English and Chinese (Simplified) below, the other three fall back to English.
Privacy policy URL: https://jpnotes.dev/about/#extension-privacy
Homepage: https://jpnotes.dev/
Single purpose (asked by the store): "Look up Japanese words on web pages with their JLPT level, and save them to a jpnotes.dev word list."
Permission justification
- Host permissions (all sites): "The extension looks up the Japanese word under the mouse pointer on whatever page the user is reading, and (when the user turns it on) marks JLPT words and adds furigana on that page. Text is processed locally and never sent anywhere."
- storage: "Keeps the user's settings and the words they save."
- alarms: "Checks once a day whether a new version of the dictionary is available."
- Host permission https://audio.jpnotes.dev/*: "Downloads the full offline dictionary (static files) once and its updates; no user data is sent."
Data usage: does not collect or transmit any user data (tick "not collected" for every category).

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

Turn on page modes from the toolbar:
• Mark levels — JLPT words get a coloured underline per level, so you see at a glance how hard an article is and which words are exam vocabulary
• Furigana — readings over the kanji, from the level you choose upward (e.g. only N3 and above)

Press “＋ Word list” to keep a word. Your words go into your free jpnotes.dev word list the next time you open the site, where you can review them with spaced repetition — and if you are signed in, on every device. The toolbar also gives you a 5-question quiz on the words you looked up today.

Covers everyday Japanese too: after install it downloads a full offline dictionary of about 290,000 words (JMdict), so names, places and news vocabulary are there as well; JLPT words come with Chinese meanings.

Private by design: everything runs in your browser. No page text, addresses or lookups are sent anywhere, and there are no analytics.

Dictionary: JMdict (EDRDG, CC BY-SA 4.0). JLPT levels come from Jonathan Waller's JLPT lists (tanos.co.uk, CC BY); words not in those lists show a level estimated from jpnotes questions, marked “~”.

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

在工具栏里还能打开两个页面模式：
• 标出级别：JLPT 词按级别画上不同颜色的下划线，一眼看出文章有多难、哪些是考试词汇
• 注音：给汉字加上假名，可以只给你选的级别以上的词加（比如只给 N3 以上）

点「＋ 生词本」存下这个词。下次打开 jpnotes.dev，词会进到你的免费生词本，用间隔重复来背；登录的话，所有设备都同步。工具栏里还有一个 5 题小测验，考你今天查过的词。

不只是 JLPT 词：装好后会下载一本约 29 万词的完整离线词典（JMdict），人名、地名、新闻用词都能查；JLPT 词带中文释义，其他词目前是英文释义。

保护隐私：所有功能都在你的浏览器里运行。不会上传任何网页内容、网址或查词记录，也没有任何统计代码。

词典：JMdict（EDRDG，CC BY-SA 4.0 授权）。JLPT 级别来自 Jonathan Waller 整理的 JLPT 词表（tanos.co.uk，CC BY 授权）；不在这份词表里的词，级别按 jpnotes 题库估算，显示为「约 N2」。

由 jpnotes.dev 制作：免费的 JLPT N5–N1 语法笔记、练习题、听力和模拟考试。

## Pictures (`store-shots/`, 1280×800, 24-bit PNG)
1. `1-hover-{en,zh}.png` — hover card on a news article (meaning, level, example, practice link)
2. `2-levels-furigana-{en,zh}.png` — Mark levels + furigana on an article
3. `3-popup-{en,zh}.png` — toolbar popup: switches, today's quiz
4. `4-wordlist-{en,zh}.png` — the jpnotes.dev word list with the saved words
- Small promo tile (440×280, required): `promo-small-440x280-rgb.png` (no alpha channel — the store refuses one).
- Store icon: `src/icon128.png`.

## What is different from other hover dictionaries
For the listing's wording and for answering readers (10ten Japanese Reader is the one they mention; checked against its store page on 2026-12-11):
- JLPT level on every word, and a page mode that underlines words by level
- Furigana on the page from a level you choose upward
- A word list with spaced repetition on jpnotes.dev, synced to the account
- Links to practice questions that use the word
- Meanings in Chinese, Traditional Chinese, Vietnamese and Korean for the ~7,400 JLPT words
What 10ten has and this does not: pitch accent, era / unit conversion, WaniKani and Bunpro labels, dictionaries in several European languages.

## Submitting
1. Developer account: chromewebstore.google.com/devconsole, one-time US$5, with the address that will own the listing (a contact email is shown publicly — hello@jpnotes.dev).
2. New item → upload `jpnotes-extension.zip`.
3. Store listing: long description (above), category Education, language English; add Chinese (Simplified) with its description and the `-zh` screenshots. Screenshots 1–4, small promo tile.
4. Privacy practices: single purpose, the four permission justifications (above), "no remote code" (all scripts are in the package; the dictionary download is data), data usage = nothing collected, privacy policy URL.
5. Distribution: public, all regions. Review usually asks about the all-sites host permission — the justification above is the answer.
6. After it is published: put the store link on `/about/` and in the site's word-list page, and tell readers who asked.

Before each new upload: bump `version` in `src/manifest.json`, `node extension/test-lookup.js`, `node ~/jpnotes-ops/tools/ext-test.js` (loads the unpacked extension in a headless Chromium; 25 checks), rebuild the zip.
