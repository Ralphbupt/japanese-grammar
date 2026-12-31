# build/

`node build.js` runs the steps listed in `build.js`, in that order. Each step is a file here with `run(site)`; `site` carries what later steps need (lesson pages, the sidebar's html, the question banks …). A file without `run` only holds functions and texts others use.

- `config.js` — addresses, folders, switches (`NOTES_SRC`, `AB_SRC`, `WORDS_LIVE` …)
- `text/` — markdown, furigana, titles, dates, grammar-point links
- `frame/` — what every page has: head, sidebar, header, buttons, comments, analytics
- `learn/` — lessons, checklists, level overviews, word pages, grammar audio
- `practice/` — question banks, practice pages, mock tests, their hubs
- `read/` — guides, about and policy pages, 每日日语 (life.js), writing
- `mine/` — the reader's own pages: word list, progress, review, missed questions, discussion
- `home.js`, `start.js`, `out/` — the home page; the start of a build; sitemap, feeds, redirects, pictures

The practice app `site/quiz/` is written in parts too and joined into one `/quiz.js` (`site/quiz/index.js`); `site/settings/` the same way into `/settings-modal.js`.

A new page goes into the folder of its subject, its step (if it is a new one) into the list in `build.js`. The order matters: the discussion page lists every page written before it.

After moving code, build before and after with the same settings and compare the two `dist/` folders file by file (`DISCUSS_FETCH=0`, so the discussion's threads don't change between the two).
