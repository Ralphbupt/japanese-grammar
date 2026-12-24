#!/usr/bin/env python3
"""Generate TTS audio (.mp3) for Japanese example sentences.

Reads dist/.audio-requests.json (written by build.js) which contains
{ id, text } entries; the id is a hash of the text (see audioIdFor in
build.js), so an existing file is always the right audio for its id.

Output: audio/{id}.mp3 (committed to repo, copied to dist/audio/ by CI)
"""

import asyncio
import json
import os
import re
import sys

try:
    import edge_tts
except ImportError:
    print("ERROR: edge-tts not installed. Run: pip install edge-tts", file=sys.stderr)
    sys.exit(1)

# Since 2026-10 Microsoft refuses the old readaloud endpoint (403) in some
# regions, Japan included; Edge itself now talks to api.msedgeservices.com,
# which accepts the same client key and Sec-MS-GEC token. Drop this override
# once edge-tts ships the new endpoint.
import edge_tts.communicate
from edge_tts.constants import TRUSTED_CLIENT_TOKEN
edge_tts.communicate.WSS_URL = (
    "wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1"
    f"?Ocp-Apim-Subscription-Key={TRUSTED_CLIENT_TOKEN}"
)

VOICE = "ja-JP-NanamiNeural"

# Words Nanami misreads, rewritten in kana before the text goes to TTS. The
# request text (and so the audio id) stays as written; only what is spoken
# changes. Found by transcribing every mp3 with Whisper and Gemini (2026-10-30).
# A new rule doesn't touch existing mp3s: delete the ones it should fix and
# rerun. Standalone 町 is まち, in words (町内, 市町村, 町名) ちょう.
KANJI = r"一-鿿々"
TTS_READINGS = [
    (r"悔や", "くや"),                                         # Gemini: きわめば / こやめば (2026-11-09)
    (r"何時(?!間|でも|か(?!ら)|も)", "なんじ"),             # not いつ
    (r"九時間", "きゅうじかん"),                               # not くじかん
    (r"みどり町", "みどりちょう"),                           # place name in an N5 reading
    (rf"(?<![{KANJI}])町(?![{KANJI}])", "まち"),
    (r"(?<!不)気味(?![がの悪])", "ぎみ"),          # 遅れ気味, 風邪気味 — not きみ (気味が悪い, 不気味 keep it)
    (r"(?<=腹が)空(?=[いきくけ])", "す"),          # お腹が空いた: すいた, not あいた
    (r"一目(?=見)", "ひとめ"),                      # 一目見るなり: not いちもく
    (r"あろう方", "あろうかた"),                    # 〜ともあろう方: not ほう
    (r"床(?=といわず|に)", "ゆか"),                 # 床に落ちる, 床といわず: not とこ / しょう
    (r"何着", "なんちゃく"),                        # not なんき
    (r"(?<=て)来(?=な)", "こ"),                             # 持って来なければ
    (r"気を遣", "気をつか"),
    (r"寒気(?=[もが]する)", "さむけ"),
    (rf"(?:(?<![{KANJI}])|(?<=毎朝))家から", "いえから"),        # not 専門家から, 農家から
    (r"間違", "まちが"),
    (r"小さな", "ちいさな"),
    (r"平仮名", "ひらがな"),
    (r"お父様", "おとうさま"),
    (r"お応え", "おこたえ"),
    (r"餞", "はなむけ"),
    (r"過疎化", "かそか"),
    (r"正々堂々", "せいせいどうどう"),
    (r"感動作", "かんどうさく"),
    (r"忘るべからず", "わするべからず"),
    (r"めったに空いて", "めったにすいて"),
    (r"辛(?=い|く|そう)", "から"),                              # every 辛い here is spicy
    (r"大事にならず", "おおごとにならず"),
    (r"体を大事に", "体をだいじに"),
    (r"ポストには入れないで", "ポストには いれないで"),
    (r"人にプレゼント", "ひとにプレゼント"),
    (r"(?<=暑い)日", "ひ"),
    (r"人が少ない", "ひとが少ない"),
    (r"半年", "はんとし"),
    (r"になって行ってきた", "になっておこなってきた"),
    (r"ごろ会社", "ごろ、会社"),                             # else read as one word, がいしゃ
    (r"助手", "じょしゅ"),                                     # Gemini: じょし (listening N2)
    (r"迷惑", "めいわく"),                                     # Gemini: めいよ (listening N2)
    (r"お義父さん", "おとうさん"),                             # Gemini: おぎふさん (listening N1)
    (r"お義母さん", "おかあさん"),
    (r"材料費", "ざいりょうひ"),                               # Gemini: ざいりょうし (listening N2)
    # Kana rows on /japanese-alphabet/ (2026-11-26, Whisper ×2): a lone は / へ is
    # read as the particle (wa / e), so that row is spoken in katakana; ら・だ・わ
    # and しゃ rows run together with 、 (ろ → "ズロ", ど → "インド") and are split with 。
    (r"^は、ひ、ふ、へ、ほ。$", "ハ、ヒ、フ、ヘ、ホ。"),
    (r"^ら、り、る、れ、ろ。$", "ら。り。る。れ。ろ。"),
    (r"^だ、で、ど。$", "だ。で。ど。"),
    (r"^わ、を、ん。$", "わ。を。ん。"),
    (r"^しゃ、しゅ、しょ。$", "しゃ。しゅ。しょ。"),
    (r"好いとう", "すいとう"),                                 # Hakata 好いとうよ: not いいとう
    (r"頑な", "かたくな"),                                     # Edge: がんな (reader feedback 2026-12-05, N1 用法)
    # 2026-12-17, the new N2 / N1 reading passages (heard with Whisper)
    (rf"(?<![{KANJI}])間もな", "まもな"),                      # 始めて間もない: not あいだもない
    (rf"(?<![{KANJI}])間に合", "まにあ"),
    (r"額(?=に入れ|とは)", "がく"),                          # a picture frame: not ひたい
    (r"(?<=[、，])薬(?=[、，])", "くすり"),                   # in a list: not やく
    (r"(?<=の)値が(?=[上下])", "ねが"),                      # not あたい
    (r"に値する", "にあたいする"),                          # not ねする
    (r"(?<=[、。])人が(?=手を|横に)", "ひとが"),            # not にんが
    (r"形に(?=な|埋)", "かたちに"),                           # not けい
    (r"前と後(?=と|で)", "まえとあと"),                      # not ご
    (r"(?<=だけ)大事", "だいじ"),
    (r"黒衣", "くろご"), (r"黒子に徹", "くろこにてっ"),       # the stagehand: not こくい / ほくろ
    (r"ホテル港の風", "ホテルみなとのかぜ"),
]


def spoken(text):
    for pattern, kana in TTS_READINGS:
        text = re.sub(pattern, kana, text)
    return text
OUT_DIR = os.path.join(os.path.dirname(__file__), "audio")
REQUESTS_PATH = os.path.join(os.path.dirname(__file__), "dist", ".audio-requests.json")
MAX_CONCURRENT = int(os.environ.get("TTS_CONCURRENCY", "8"))   # lower it after a 429 (rate limit)


async def generate_one(text, filepath, semaphore):
    async with semaphore:
        try:
            communicate = edge_tts.Communicate(spoken(text), VOICE)
            await communicate.save(filepath)
            return True
        except Exception as e:
            # save() creates the file before streaming; don't leave an empty
            # mp3 that the next run would skip as "already generated".
            if os.path.exists(filepath):
                os.remove(filepath)
            print(f"  WARN: failed '{text[:30]}...': {e}", file=sys.stderr)
            return False


async def main():
    if not os.path.exists(REQUESTS_PATH):
        print(f"ERROR: {REQUESTS_PATH} not found. Run `npm run build:site` first.", file=sys.stderr)
        sys.exit(1)

    with open(REQUESTS_PATH, "r", encoding="utf-8") as f:
        requests = json.load(f)

    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"Audio requests: {len(requests)} sentences")

    # Skip already-generated files (incremental)
    to_generate = []
    for entry in requests:
        filepath = os.path.join(OUT_DIR, f"{entry['id']}.mp3")
        # An empty file is a failed earlier run, not audio.
        if os.path.exists(filepath) and os.path.getsize(filepath) > 0:
            continue
        to_generate.append((entry["text"], filepath))

    print(f"  {len(requests) - len(to_generate)} already exist, {len(to_generate)} new.")

    if to_generate:
        semaphore = asyncio.Semaphore(MAX_CONCURRENT)
        tasks = [generate_one(text, path, semaphore) for text, path in to_generate]
        results = await asyncio.gather(*tasks)
        success = sum(1 for r in results if r)
        print(f"  Generated {success}/{len(to_generate)} audio files.")

    print(f"\nDone. Output: {OUT_DIR}/ ({len(requests)} total files)")


if __name__ == "__main__":
    asyncio.run(main())
