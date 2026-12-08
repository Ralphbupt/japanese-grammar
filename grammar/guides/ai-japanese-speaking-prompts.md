# 用 ChatGPT、Gemini 练日语口语：可以直接复制的提示词||Japanese Speaking Practice with ChatGPT & Gemini: Copy-Paste Prompts

:::zh
**ChatGPT 的语音模式和 Gemini Live 都能当日语口语陪练，但直接说"陪我练日语"效果很差。** AI 会顺着你的水平闲聊，不纠错，你说来说去还是那几句已经会的话。先给它定好规矩，效果完全不同：每次只说一两句、一次只问一个问题、对话中不纠错、结束时只挑 3 句让你当场重说。

下面是 6 段提示词，对应 6 种练法。复制后把方括号 [ ] 里的内容换成你自己的，就能用。提示词用中文写没有问题，AI 照样会用日语和你对话。
:::
:::en
**ChatGPT's voice mode and Gemini Live both work as a Japanese speaking partner — but "let's practise Japanese" gets you very little.** The AI chats along at whatever level you show, corrects nothing, and you keep saying the few sentences you already know. Give it rules first and it becomes a different exercise: one or two sentences per turn, one question at a time, no corrections while you talk, and at the end only three fixes, which you say again on the spot.

Below are six prompts for six kinds of practice. Copy one, replace what is in [square brackets] with your own details, and start. Writing the prompt in English is fine — the AI will still talk to you in Japanese.
:::

## 怎么用||How to Use These Prompts

:::zh
1. **先发文字，再开语音。** 新开一个对话，把提示词作为第一条消息发出去，然后在同一个对话里切到语音。ChatGPT 是输入框旁边的语音按钮，Gemini App 是 Live。在 Google AI Studio 的实时对话页面，可以把提示词贴进 System instructions。切到语音后它要是不记得规矩，就开口把要点再说一遍，用中文说也行。
2. **戴耳机。** 外放时 AI 的声音会被麦克风收进去，它会以为你在说话而打断自己。
3. **用日语指挥它。** 听不懂、太快、想换话题，都用日语说（见下面的[求救句](#用日语指挥_AI_的求救句)）。这本身就是最实用的口语。
4. **聊完别直接关掉。** 口头的纠正听完就没了。切回文字，用[提示词 6](#提示词_6：把这次练习变成笔记) 把这次练习整理成笔记。

两个产品的免费版一般都带语音对话，每天能用多久以它们自己的说明为准。
:::
:::en
1. **Send the text first, then switch to voice.** Start a new chat, send the prompt as the first message, then switch that same chat to voice: the voice button next to the input box in ChatGPT, Live in the Gemini app. On Google AI Studio's live page you can paste the prompt into System instructions. If it has forgotten the rules once you are in voice, just say the main points again — in English is fine.
2. **Wear headphones.** On a speaker the AI's own voice reaches the microphone, and it interrupts itself thinking you are talking.
3. **Steer it in Japanese.** Too fast, didn't catch it, want another topic — say so in Japanese (the [survival phrases](#用日语指挥_AI_的求救句) are below). That is speaking practice of the most useful kind.
4. **Don't just close the chat afterwards.** A spoken correction is gone the moment you have heard it. Switch back to text and use [Prompt 6](#提示词_6：把这次练习变成笔记) to turn the session into notes.

The free tiers of both usually include voice conversations; how much per day is up to each product.
:::

## 先选好你的级别||First, Pick Your Level

:::zh
AI 默认说的是给母语者听的日语：语速快、用词难。每段提示词里都有一个 [级别] 的位置，把下面对应的那一行贴进去：

| 你的水平 | 贴进提示词的话 |
|------|------|
| N5（刚入门） | JLPT N5。只用最基本的词和「です・ます」，每次只说一句短句，说得很慢、很清楚 |
| N4 | JLPT N4。用基本的词和语法（て形、た形、〜たことがある 这一类），每次 1～2 句，说慢一点 |
| N3 | JLPT N3。用日常会话的普通说法，不用难的汉语词和惯用语，每次 2～3 句，比正常语速稍慢 |
| N2 | JLPT N2。正常的语速和用词，可以用敬语和稍微正式的说法 |
| N1 | JLPT N1。像日本人之间聊天一样说，惯用语、敬语、口语体都可以用 |

不知道自己是哪一级：能看懂「昨日、友達と映画を見に行きました」是 N5，能看懂「雨が降りそうだから、傘を持っていったほうがいいよ」大约是 N4。更准的办法是做一套[模拟题](/mock-test/)。
:::
:::en
Left alone, the AI speaks Japanese for native speakers: fast, with hard words. Every prompt below has a [level] slot — paste the matching line into it:

| Your level | The line to paste |
|------|------|
| N5 (just starting) | JLPT N5. Use only the most basic words and です・ます, one short sentence per turn, and speak very slowly and clearly |
| N4 | JLPT N4. Use basic words and grammar (て-form, た-form, 〜たことがある and the like), one or two sentences per turn, a little slowly |
| N3 | JLPT N3. Ordinary everyday Japanese, no difficult kanji compounds or idioms, two or three sentences per turn, slightly slower than normal |
| N2 | JLPT N2. Normal speed and vocabulary; keigo and slightly formal expressions are fine |
| N1 | JLPT N1. Talk as Japanese people do with each other: idioms, keigo and casual speech are all fine |

Not sure of your level? If you can read 「昨日、友達と映画を見に行きました」 you are around N5; 「雨が降りそうだから、傘を持っていったほうがいいよ」 is about N4. A [mock test](/mock-test/) will tell you more exactly.
:::

## 提示词 1：日常对话伙伴（先用这个）||Prompt 1: An Everyday Conversation Partner (Start Here)

:::zh
```prompt
你是我的日语口语练习伙伴。我的母语是中文，日语水平：[JLPT N4。用基本的词和语法，每次 1～2 句，说慢一点]

我们这样练：
- 全程只说日语，不要超出我的水平。
- 一次只问我一个问题。
- 我停下来想词的时候不要接话，等我说完。
- 我卡住的时候，只提示一个关键词，不要把整句话替我说出来。
- 对话中不要纠正我的错误，也不要讲语法。
- 我说「中国語で」的时候，用中文解释你刚才那句话，然后继续说日语。
- 我说「まとめ」的时候，对话结束。只挑我说得最不自然的 3 句，逐句告诉我日本人会怎么说，各用一句中文说明原因，然后让我把这 3 句大声重说一遍。

现在用日语和我打招呼，问我今天过得怎么样。
```

每一条规矩都有用处：

- **一次一个问题、每次一两句**：AI 一口气说五句、问三个问题，你只能回答最后一个，开口的时间反而少。
- **卡住只给关键词**：它把整句话说出来，你只是在跟读；只给一个词，句子还是你自己造的。
- **对话中不纠错**：刚开口就被打断讲语法，说两句就不想说了。
- **结束只改 3 句，并且马上重说**：一次改十处一条也记不住。只挑最要紧的 3 句，当场开口再说一遍，才会留下来。
:::
:::en
```prompt
You are my Japanese speaking partner. My native language is English. My level: [JLPT N4. Use basic words and grammar, one or two sentences per turn, a little slowly]

How we practise:
- Speak only Japanese, and stay within my level.
- Ask me one question at a time.
- When I stop to search for a word, don't jump in. Wait until I finish.
- If I am stuck, give me one keyword as a hint. Don't say the whole sentence for me.
- Don't correct my mistakes and don't explain grammar while we talk.
- When I say 「英語で」, explain your last sentence in English, then go back to Japanese.
- When I say 「まとめ」, the conversation is over. Pick only the 3 things I said that sounded least natural, tell me how a Japanese person would say each one with a one-line reason in English, then have me say all 3 again out loud.

Now greet me in Japanese and ask how my day was.
```

Each rule is there for a reason:

- **One question, one or two sentences**: when the AI says five sentences and asks three things, you answer the last one — and talk less, not more.
- **Only a keyword when you are stuck**: if it says the whole sentence, you are just repeating; with one word, the sentence is still yours to build.
- **No corrections mid-talk**: get stopped for a grammar point every time you open your mouth and you stop opening it.
- **Three fixes at the end, said again at once**: ten corrections at a time leave nothing behind. Three that matter, repeated aloud straight away, stay.
:::

## 提示词 2：场景角色扮演||Prompt 2: Role-Play a Real Situation

:::zh
在日本生活要用到的场景，先和 AI 演一遍。把场景和角色换成你马上要遇到的那一个。

```prompt
我们来做一次 10 分钟的日语情景对话。我的水平：[JLPT N4。用基本的词和语法，每次 1～2 句，说慢一点]

场景：[在便利店结账]
你演：[店员]　我演：[客人]

- 全程日语，像真人一样说话，用这个角色实际会用的说法（店员就对客人用敬语）。
- 一次只问一件事，等我回答。
- 我卡住的时候只给一个关键词，不要替我把话说完。
- 一件事办完后，换一个同场景的小状况继续（比如：没有零钱、想要收据、东西卖完了）。
- 所有纠错留到最后。我说「おわり」之后，挑 3 句最该改的，告诉我更自然的说法，让我重说一遍。

你先开口。
```

可以换进去的场景：

| 场景 | 你会被问到、要说的 |
|------|------|
| 便利店、超市结账 | 要不要加热、要不要袋子、积分卡、怎么付款 |
| 餐厅 | 几位、点菜、忌口和过敏、结账、分开付 |
| 车站、路上 | 问路、换乘、买票、坐过站了 |
| 区役所、市役所 | 迁入登记、在留卡、国民健康保险、My Number |
| 诊所、药店 | 说症状、什么时候开始的、过敏、保险证 |
| 打工面试 | 为什么应聘、能上班的时间、以前的经验 |
| 租房、不动产 | 预算、离车站多远、初期费用、什么时候能入住 |
| 手机店、银行 | 办卡、套餐、开户、要带的证件 |
| 理发店 | 剪多短、刘海、不要打薄 |
| 和同事、同学闲聊 | 周末做了什么、推荐的店、约下次 |
:::
:::en
Rehearse the situations you will meet in Japan before you meet them. Swap in the scene and the roles you need next.

```prompt
Let's do a 10-minute role-play in Japanese. My level: [JLPT N4. Use basic words and grammar, one or two sentences per turn, a little slowly]

Scene: [paying at a convenience store]
You play: [the clerk]   I play: [the customer]

- Japanese only. Talk like a real person in that role, with the wording that role really uses (a clerk uses keigo with a customer).
- Ask one thing at a time and wait for my answer.
- If I am stuck, give me one keyword. Don't finish my sentence for me.
- When one errand is done, move to another small situation in the same scene (no change, I want a receipt, the item is sold out).
- Keep every correction for the end. After I say 「おわり」, pick the 3 sentences most worth fixing, tell me the more natural way to say each, and have me say them again.

You speak first.
```

Scenes to swap in:

| Scene | What you get asked and need to say |
|------|------|
| Convenience store, supermarket checkout | heating food, bags, point cards, how to pay |
| Restaurant | party size, ordering, allergies, the bill, paying separately |
| Station, on the street | directions, transfers, tickets, missing your stop |
| City or ward office | moving-in registration, residence card, health insurance, My Number |
| Clinic, pharmacy | symptoms, since when, allergies, insurance card |
| Part-time job interview | why you applied, when you can work, experience |
| Renting an apartment | budget, distance from the station, initial costs, move-in date |
| Phone shop, bank | contracts, plans, opening an account, documents to bring |
| Hair salon | how short, the fringe, no thinning |
| Small talk with co-workers or classmates | the weekend, places you recommend, making plans |
:::

## 提示词 3：找出你缺的表达||Prompt 3: Find the Expressions You Are Missing

:::zh
背"100 句地道日语"很难记住，因为它们离你平时想说的话太远。反过来做：先随便聊，让 AI 从你说得绕、反复用简单词、停住的地方，反推出你现在最缺的 3 个说法。

```prompt
帮我找出我最缺的日语表达。我的水平：[JLPT N3。用日常会话的普通说法，每次 2～3 句，比正常语速稍慢]

第一步（约 5 分钟）：用日语和我聊 [最近的工作]。先不要纠正我。
第二步：我说「診断」的时候，从我说得绕、反复用很简单的词、或者停住的地方，挑出 3 个日本人平时常用的说法，能把我想表达的意思说得更自然。不要挑生僻的惯用语。每个说法放在一个短例句里念给我听，让我跟着说一遍。
第三步：每个说法给我 2 个生活里的小情境，让我用它回答。我说得别扭的时候，顺口说一遍更自然的版本，让我再说一次。
最后：再聊几分钟别的，然后不给提示问我一个问题，看我还会不会用这些说法。
```

比如你想说"我本来想早点回你消息，结果忘了"，从中文直接翻是「早く返事したかったですが、忘れました」。日本人顺口说出来的是「早く返事しようと思ってたんだけど、すっかり忘れてた」。这类"意思我会，但想不到这么说"的地方，只有从你自己说的话里才找得出来。
:::
:::en
Lists of "100 natural Japanese phrases" don't stick, because they are far from anything you were trying to say. Work the other way round: talk freely first, then have the AI work back from where you rambled, reused the same simple words, or stalled — to the three expressions you are missing right now.

```prompt
Help me find the Japanese expressions I am missing. My level: [JLPT N3. Ordinary everyday Japanese, two or three sentences per turn, slightly slower than normal]

Step 1 (about 5 minutes): talk with me in Japanese about [my work lately]. Don't correct anything yet.
Step 2: when I say 「診断」, look at where I talked around something, kept using very simple words, or stalled, and pick 3 expressions Japanese people use every day that would say what I meant more naturally. No rare idioms. Say each one in a short example sentence and have me repeat it.
Step 3: give me 2 small everyday situations for each expression and let me answer using it. When my wording is awkward, casually say the smoother version and let me say it again.
Finally: chat about something else for a few minutes, then ask me one question without any hint, to see whether I still use them.
```

Say you want to tell someone "I meant to reply sooner, but I forgot." Word for word from English that becomes 「早く返事したかったですが、忘れました」. What a Japanese speaker says without thinking is 「早く返事しようと思ってたんだけど、すっかり忘れてた」. Gaps like this — you know the meaning but would never have put it that way — only show up in what you yourself say.
:::

## 提示词 4：把刚学的语法说出口||Prompt 4: Say the Grammar You Just Studied

:::zh
语法题做对了，说话时却想不起来用，这很常见。学完一课之后，挑两三个语法点，让 AI 把你"引"到要用它们的地方。

```prompt
我刚学了这几个日语语法：[〜たことがある、〜ながら、〜ようにしている]
我的水平：[JLPT N4。用基本的词和语法，每次 1～2 句，说慢一点]

用日语和我聊 [旅行和每天的习惯]。
- 你先在对话里自然地用这些语法一两次，让我听到它们怎么用。
- 然后问我一些"回答时自然会用到这些语法"的问题。不要直接说"请用这个语法造句"。
- 不讲解语法，一次只问一个问题。
- 我说「まとめ」的时候，告诉我每个语法我用对了几次、哪一句用错了、正确的说法是什么，让我把改好的句子重说一遍。
```

语法点可以从本站各级别的课里挑：[N5](/N5/)、[N4](/N4/)、[N3](/N3/)、[N2](/N2/)、[N1](/N1/)。每个语法点都有接续、例句和朗读，先听几遍例句再开口。
:::
:::en
Getting a grammar question right and reaching for that grammar when you speak are different skills. After a lesson, pick two or three points and have the AI lead you to where you need them.

```prompt
I have just studied these Japanese grammar points: [〜たことがある, 〜ながら, 〜ようにしている]
My level: [JLPT N4. Use basic words and grammar, one or two sentences per turn, a little slowly]

Talk with me in Japanese about [travel and daily habits].
- First use these grammar points yourself once or twice, naturally, so I hear how they work.
- Then ask me questions whose natural answer needs them. Don't say "make a sentence with this grammar."
- No grammar explanations, and one question at a time.
- When I say 「まとめ」, tell me how many times I used each point correctly, which sentence was wrong and what the right one is, and have me say the corrected sentences again.
```

Pick the grammar points from the lessons here, by level: [N5](/N5/), [N4](/N4/), [N3](/N3/), [N2](/N2/), [N1](/N1/). Every point has its conjugation, examples and audio — listen to the examples a few times before you start talking.
:::

## 提示词 5：连着说一分钟，再答追问||Prompt 5: Talk for One Minute, Then Take Follow-Ups

:::zh
一问一答说得还行，连着说三四句就乱了。面试、自我介绍、课堂发表都要这个能力。同一个题目说两遍，第二遍会明显顺很多。

```prompt
我要练习用日语连着说一段话。我的水平：[JLPT N3。用日常会话的普通说法，比正常语速稍慢]

1. 给我一个贴近生活的题目（比如：最近高兴的事、喜欢的地方、小时候的回忆）。
2. 我说的时候不要打断，也不要评论，最多用「うん」「それで？」回应，直到我说「以上です」。
3. 然后根据我说的内容，一个一个地问 3 个更深一点的问题：为什么、具体的例子、和别的比较。
4. 我说「まとめ」的时候，指出最影响表达的 3 个地方，把我说得最弱的那一段改写成 3～4 句自然的日语，让我照着重说一遍。
5. 之后同一个题目我再说一遍，听完告诉我哪里比第一遍好了。
```

练面试时把第 1 步换成：**你演 [咖啡店打工] 的面试官，问我志愿动机、能上班的时间和以前的经验。**
:::
:::en
Question-and-answer goes fine, then three sentences in a row fall apart. Interviews, self-introductions and class presentations all need this. Give the same topic twice: the second run is noticeably smoother.

```prompt
I want to practise speaking Japanese in longer stretches. My level: [JLPT N3. Ordinary everyday Japanese, slightly slower than normal]

1. Give me an everyday topic (something good that happened lately, a place I like, a childhood memory).
2. While I talk, don't interrupt and don't comment — at most 「うん」 or 「それで？」 — until I say 「以上です」.
3. Then ask me 3 deeper questions about what I said, one at a time: why, a concrete example, a comparison.
4. When I say 「まとめ」, point out the 3 things that hurt my talk most, rewrite my weakest part as 3–4 natural Japanese sentences, and have me say it again.
5. Then I will do the same topic once more; tell me what got better.
```

For interview practice, replace step 1 with: **You are the interviewer for [a part-time job at a café]. Ask me why I applied, when I can work, and what experience I have.**
:::

## 提示词 6：把这次练习变成笔记||Prompt 6: Turn the Session into Notes

:::zh
语音聊完，在同一个对话里切回文字，发这一段。把结果存进备忘录，第二天就从那 3 个开场问题开始。

```prompt
把我们刚才的日语对话整理成一份可以存进笔记的复盘，要短，方便以后扫一眼：
1. 值得记住的 3 处修改：我说的原句 → 自然的说法（汉字后面用括号标假名），加一句中文说明
2. 对话里出现过、我以后用得上的 3 个表达：读音、中文意思、一个短例句
3. 明天可以接着聊的 3 个开场问题，要能让我自然用上这些表达
不要长篇的语法讲解。
```
:::
:::en
After the voice session, switch back to text in the same chat and send this. Save the result in your notes, and start tomorrow from its three openers.

```prompt
Turn the Japanese conversation we just had into a short recap I can keep in my notes and skim later:
1. 3 fixes worth remembering: what I said → the natural way to say it (kana in brackets after kanji), plus one line of explanation in English
2. 3 expressions from our talk that I can reuse: reading, meaning, one short example each
3. 3 questions to open tomorrow's talk with, chosen so that I will naturally need those expressions again
No long grammar explanations.
```
:::

## 每天 15～20 分钟怎么安排||A 15–20 Minute Daily Routine

:::zh
时间不用长，但每个环节都要有。只聊不复盘，说的永远是已经会的那些。

| 时间 | 做什么 | 用哪段 |
|------|------|------|
| 3 分钟 | 热身：说说今天发生的一件小事，不管对错 | 提示词 1 |
| 10 分钟 | 进一个你真用得上的场景 | 提示词 2 |
| 5 分钟 | 说「まとめ」或「おわり」：听 3 处修改，每句大声重说 | 同一个对话 |
| 2 分钟 | 切回文字，整理成笔记 | 提示词 6 |

第二天从笔记里的 3 个开场问题开始。每周换一次口味：一天用提示词 3 找缺的表达，一天用提示词 5 练连着说，学完新课的那天用提示词 4。
:::
:::en
It doesn't need to be long, but it needs every part. Chat without the review and you only ever say what you already could.

| Time | What | Which prompt |
|------|------|------|
| 3 min | Warm up: one small thing that happened today, mistakes and all | Prompt 1 |
| 10 min | A scene you will really need | Prompt 2 |
| 5 min | Say 「まとめ」 or 「おわり」: hear the 3 fixes, say each one aloud again | same chat |
| 2 min | Back to text: turn it into notes | Prompt 6 |

Start the next day from the three openers in your notes. Vary it through the week: one day Prompt 3 to find missing expressions, one day Prompt 5 for longer talk, and Prompt 4 on the day you finish a new lesson.
:::

## 用日语指挥 AI 的求救句||Survival Phrases for Steering the AI

:::zh
这几句先背下来。对真人说也完全一样。

- もう一度お願いします。（请再说一遍。）
- もう少しゆっくり話してください。（请说慢一点。）
- もっと簡単な言葉で言ってください。（请用更简单的词说。）
- 今の言葉はどういう意味ですか。（刚才那个词是什么意思？）
- これは日本語で何と言いますか。（这个用日语怎么说？）
- ちょっと待ってください。今、考えています。（请等一下，我正在想。）
- 今の言い方は自然ですか。（我刚才的说法自然吗？）
- 話題を変えましょう。（换个话题吧。）
:::
:::en
Learn these first. They work exactly the same on people.

- もう一度お願いします。(Once more, please.)
- もう少しゆっくり話してください。(Please speak a little more slowly.)
- もっと簡単な言葉で言ってください。(Please say it in simpler words.)
- 今の言葉はどういう意味ですか。(What does that word mean?)
- これは日本語で何と言いますか。(How do you say this in Japanese?)
- ちょっと待ってください。今、考えています。(Just a moment, please. I'm thinking.)
- 今の言い方は自然ですか。(Did what I just said sound natural?)
- 話題を変えましょう。(Let's change the subject.)
:::

## AI 陪练做不到的事||What an AI Partner Can't Do

:::zh
- **它听到的不一定是你说的。** 语音识别会顺着上下文把你的话"听对"：长音说短了、促音漏了，它常常照样听懂。它没指出发音问题，不代表你的发音没问题。
- **它判断不了声调（高低アクセント）。** 让它评价你的音调，它会给出听起来很专业的回答，但靠不住。发音要靠跟读真人录音来练，本站每个例句都有[朗读](/grammar-audio/)，听力题也可以拿来[跟读](/listening/)。
- **它爱夸人。** 「上手ですね」不算反馈。所以提示词里要它只挑 3 处、说出具体的原句和改法。
- **级别会慢慢漂。** 聊着聊着它的用词变难了，就说一句「もっと簡単な言葉で言ってください」。
- **它的纠正偶尔也会错。** 拿不准的语法点，回到课文里核对：[语法专题对比](/guides/)。
- **它不会替你坚持。** 每天 15 分钟、连续一个月，比周末突击两小时有用得多。
:::
:::en
- **What it hears is not always what you said.** Speech recognition "hears you right" from context: shorten a long vowel or drop a small っ and it usually understands anyway. Silence about your pronunciation does not mean your pronunciation is fine.
- **It can't judge pitch accent.** Ask about your pitch and you get an answer that sounds expert and can't be trusted. Pronunciation comes from shadowing real recordings: every example on this site has [audio](/grammar-audio/), and the listening questions work for [shadowing](/listening/) too.
- **It flatters.** 「上手ですね」 is not feedback. That is why the prompts ask for exactly three things, with your original sentence and the fix.
- **The level drifts.** If its words get harder as you go, say 「もっと簡単な言葉で言ってください」.
- **Its corrections are sometimes wrong.** When a grammar point seems off, check it against the notes: [grammar comparison guides](/guides/).
- **It won't keep the habit for you.** Fifteen minutes a day for a month beats two hours on a weekend.
:::

## 不想自己管提示词||If You'd Rather Not Manage Prompts

:::zh
本站自己的 AI 口语陪练（jpnotes Speaking）把上面这套流程做成了现成的功能：选好 JLPT 级别和场景就能开口；对话结束后自动出一份文字讲评，只挑最值得改的 3 句和 3 个你缺的说法；AI 带你把改好的句子逐句重说、换个情境再用一遍；第二天可以接着上次的说法继续练，也可以带上你在本站刚学的语法点。目前是邀请内测，还没有公开开放。

上面的提示词永远免费，随便复制、修改、转发。
:::
:::en
jpnotes has its own AI speaking practice (jpnotes Speaking) with this whole routine built in: pick a JLPT level and a scene and start talking; a written review arrives by itself afterwards, with only the 3 sentences most worth fixing and 3 expressions you were missing; the AI then has you say each corrected sentence and use it in a new situation; the next day you can pick up from those expressions, or bring the grammar points you just studied here. It is in invite-only beta and not open to everyone yet.

The prompts above stay free. Copy them, change them, pass them on.
:::
