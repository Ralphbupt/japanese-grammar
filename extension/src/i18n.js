/* jpnotes extension — interface strings in every meaning language.
 * Languages: zh (简体), zh-TW (繁體, Taiwan usage), en, vi, ko. Meanings come from:
 * zh → the core dictionary; zh-TW / vi / ko → m-<lang>.json (core words only);
 * en → the core / JMdict. A word without a meaning in the chosen language shows the
 * English one, labelled. jpnL(key, vars) formats a string; jpnLangOf() picks the
 * default from the browser's language. */
(function () {
  var S = {
    save: { zh: '＋ 生词本', 'zh-TW': '＋ 生詞本', en: '＋ Word list', vi: '＋ Sổ từ', ko: '＋ 단어장' },
    saved: { zh: '✓ 已在生词本', 'zh-TW': '✓ 已在生詞本', en: '✓ In word list', vi: '✓ Đã lưu', ko: '✓ 단어장에 있음' },
    savedNote: { zh: '下次打开 {a}jpnotes{/a} 时存进生词本', 'zh-TW': '下次開啟 {a}jpnotes{/a} 時存進生詞本', en: 'Goes into your {a}jpnotes{/a} list next visit', vi: 'Sẽ vào sổ từ {a}jpnotes{/a} lần tới bạn mở trang', ko: '다음에 {a}jpnotes{/a}를 열면 단어장에 저장돼요' },
    practice: { zh: 'jpnotes 上有 {n} 道 {lv} 题用到这个词，做一道 →', 'zh-TW': 'jpnotes 上有 {n} 道 {lv} 題用到這個詞，做一道 →', en: '{n} jpnotes {lv} {q} this word — try one →', vi: '{n} câu hỏi {lv} trên jpnotes dùng từ này — làm thử →', ko: 'jpnotes에 이 단어가 나오는 {lv} 문제 {n}개 — 풀어 보기 →' },
    enOnly: { zh: '（英文释义）', 'zh-TW': '（英文釋義）', en: '', vi: ' (tiếng Anh)', ko: ' (영어 뜻)' },
    est: { zh: '约 ', 'zh-TW': '約 ', en: '~', vi: '~', ko: '약 ' },
    estTip: { zh: '这个词不在公开的 JLPT 词表里，级别是按 jpnotes 题库估算的', 'zh-TW': '這個詞不在公開的 JLPT 詞表裡，級別是依 jpnotes 題庫估算的', en: 'Not in the public JLPT word lists; level estimated from jpnotes questions', vi: 'Không có trong danh sách JLPT công khai; cấp độ ước tính từ câu hỏi của jpnotes', ko: '공개 JLPT 단어 목록에 없는 단어로, 급수는 jpnotes 문제로 추정했어요' },
    lvTip: { zh: '级别来自公开的 JLPT 词表（tanos.co.uk）', 'zh-TW': '級別來自公開的 JLPT 詞表（tanos.co.uk）', en: 'Level from the public JLPT word lists (tanos.co.uk)', vi: 'Cấp độ theo danh sách JLPT công khai (tanos.co.uk)', ko: '급수는 공개 JLPT 단어 목록(tanos.co.uk) 기준' },
    know: { zh: '已会', 'zh-TW': '已會', en: 'I know it', vi: 'Đã biết', ko: '아는 단어' },
    knowOn: { zh: '✓ 已会', 'zh-TW': '✓ 已會', en: '✓ Known', vi: '✓ Đã biết', ko: '✓ 아는 단어' },
    knowTip: { zh: '认识的词不再标出（再点一次取消）', 'zh-TW': '認識的詞不再標出（再點一次取消）', en: 'Words you know are no longer marked (press again to undo)', vi: 'Từ đã biết sẽ không được đánh dấu nữa (bấm lần nữa để hoàn tác)', ko: '아는 단어는 더 이상 표시하지 않아요(다시 누르면 취소)' },
    // what a name names (the card's label where a word has its level)
    nm_f: { zh: '人名', 'zh-TW': '人名', en: 'person', vi: 'tên người', ko: '인명' },
    nm_u: { zh: '姓', 'zh-TW': '姓', en: 'surname', vi: 'họ', ko: '성' },
    nm_g: { zh: '名', 'zh-TW': '名', en: 'given name', vi: 'tên', ko: '이름' },
    nm_s: { zh: '站名', 'zh-TW': '站名', en: 'station', vi: 'ga', ko: '역' },
    nm_p: { zh: '地名', 'zh-TW': '地名', en: 'place', vi: 'địa danh', ko: '지명' },
    nm_c: { zh: '公司・机构', 'zh-TW': '公司・機構', en: 'company', vi: 'công ty', ko: '회사・기관' },
    nm_w: { zh: '作品・产品', 'zh-TW': '作品・產品', en: 'work / product', vi: 'tác phẩm', ko: '작품・제품' },
    nm_n: { zh: '专有名词', 'zh-TW': '專有名詞', en: 'name', vi: 'tên riêng', ko: '고유명사' },
    nmSep: { zh: '・', 'zh-TW': '・', en: ' / ', vi: ' / ', ko: '・' },
    nmTip: { zh: '这是专有名词；读音取最常见的一种，同样的写法也可能有别的读法', 'zh-TW': '這是專有名詞；讀音取最常見的一種，同樣的寫法也可能有別的讀法', en: 'A name. The usual reading is shown; the same spelling can be read in other ways', vi: 'Đây là tên riêng. Hiển thị cách đọc thông dụng; cùng cách viết có thể đọc khác', ko: '고유명사예요. 가장 흔한 읽기를 보여 주며, 같은 표기라도 다르게 읽을 수 있어요' },
    // the card: what a conjugated form says (deinflect.js tags), other readings, same-sounding words, a compound's parts
    why_pol: { zh: '礼貌', 'zh-TW': '禮貌', en: 'polite', vi: 'lịch sự', ko: '정중' },
    why_neg: { zh: '否定', 'zh-TW': '否定', en: 'negative', vi: 'phủ định', ko: '부정' },
    why_past: { zh: '过去', 'zh-TW': '過去', en: 'past', vi: 'quá khứ', ko: '과거' },
    why_te: { zh: 'て形', 'zh-TW': 'て形', en: 'te-form', vi: 'thể て', ko: 'て형' },
    why_want: { zh: '想做（たい）', 'zh-TW': '想做（たい）', en: 'want to', vi: 'muốn (たい)', ko: '희망(たい)' },
    why_vol: { zh: '意志', 'zh-TW': '意志', en: 'volitional', vi: 'ý chí', ko: '의지' },
    why_pot: { zh: '可能', 'zh-TW': '可能', en: 'potential', vi: 'khả năng', ko: '가능' },
    why_pass: { zh: '被动', 'zh-TW': '被動', en: 'passive', vi: 'bị động', ko: '수동' },
    why_caus: { zh: '使役', 'zh-TW': '使役', en: 'causative', vi: 'sai khiến', ko: '사역' },
    why_cpass: { zh: '使役被动', 'zh-TW': '使役被動', en: 'causative-passive', vi: 'sai khiến bị động', ko: '사역수동' },
    why_pp: { zh: '被动／可能', 'zh-TW': '被動／可能', en: 'passive / potential', vi: 'bị động / khả năng', ko: '수동/가능' },
    why_cond: { zh: '假定', 'zh-TW': '假定', en: 'conditional', vi: 'điều kiện', ko: '가정' },
    why_imp: { zh: '命令', 'zh-TW': '命令', en: 'imperative', vi: 'mệnh lệnh', ko: '명령' },
    why_prog: { zh: '进行（ている）', 'zh-TW': '進行（ている）', en: 'progressive', vi: 'tiếp diễn (ている)', ko: '진행(ている)' },
    why_while: { zh: '同时（ながら）', 'zh-TW': '同時（ながら）', en: 'while', vi: 'vừa… vừa (ながら)', ko: '동시(ながら)' },
    why_seem: { zh: '样态（そう）', 'zh-TW': '樣態（そう）', en: 'looks like', vi: 'có vẻ (そう)', ko: '양태(そう)' },
    why_too: { zh: '过度（すぎる）', 'zh-TW': '過度（すぎる）', en: 'too much', vi: 'quá mức (すぎる)', ko: '지나침(すぎる)' },
    why_easy: { zh: '容易（やすい）', 'zh-TW': '容易（やすい）', en: 'easy to', vi: 'dễ (やすい)', ko: '쉬움(やすい)' },
    why_hard: { zh: '难以（にくい）', 'zh-TW': '難以（にくい）', en: 'hard to', vi: 'khó (にくい)', ko: '어려움(にくい)' },
    why_stem: { zh: '连用形', 'zh-TW': '連用形', en: 'stem form', vi: 'thể liên dụng', ko: '연용형' },
    why_adv: { zh: '副词形', 'zh-TW': '副詞形', en: 'adverb form', vi: 'dạng trạng từ', ko: '부사형' },
    why_noun: { zh: '名词化（さ）', 'zh-TW': '名詞化（さ）', en: 'noun form', vi: 'danh từ hóa (さ)', ko: '명사화(さ)' },
    why_must: { zh: '必须（なきゃ）', 'zh-TW': '必須（なきゃ）', en: 'must', vi: 'phải (なきゃ)', ko: '의무(なきゃ)' },
    why_without: { zh: '不…而（ず）', 'zh-TW': '不…而（ず）', en: 'without doing', vi: 'mà không (ず)', ko: '~않고(ず)' },
    why_prep: { zh: '事先（ておく）', 'zh-TW': '事先（ておく）', en: 'in advance', vi: 'làm sẵn (ておく)', ko: '미리(ておく)' },
    why_done: { zh: '完了／遗憾（てしまう）', 'zh-TW': '完了／遺憾（てしまう）', en: 'done / regret', vi: 'hoàn tất / tiếc (てしまう)', ko: '완료/유감(てしまう)' },
    why_try: { zh: '试着（てみる）', 'zh-TW': '試著（てみる）', en: 'try', vi: 'thử (てみる)', ko: '시도(てみる)' },
    why_list: { zh: '列举（たり）', 'zh-TW': '列舉（たり）', en: 'and so on', vi: 'liệt kê (たり)', ko: '나열(たり)' },
    why_req: { zh: '命令（なさい）', 'zh-TW': '命令（なさい）', en: 'command', vi: 'yêu cầu (なさい)', ko: '명령(なさい)' },
    whySep: { zh: ' · ', 'zh-TW': ' · ', en: ' · ', vi: ' · ', ko: ' · ' },
    alsoRead: { zh: '也读', 'zh-TW': '也讀', en: 'Also read', vi: 'Cũng đọc', ko: '다른 읽기' },
    sameSound: { zh: '同音词', 'zh-TW': '同音詞', en: 'Sounds the same', vi: 'Đồng âm', ko: '동음어' },
    madeOf: { zh: '组成', 'zh-TW': '組成', en: 'Made of', vi: 'Gồm', ko: '구성' },
    play: { zh: '朗读', 'zh-TW': '朗讀', en: 'Read aloud', vi: 'Đọc to', ko: '소리 내어 읽기' },
    // the card: pitch accent, numbers in plain figures, text that is not on the page itself, copying
    pitch0: { zh: '声调 0（平板型）：第一拍低，之后一直高，不下降', 'zh-TW': '聲調 0（平板型）：第一拍低，之後一直高，不下降', en: 'Pitch accent 0 (heiban): low first mora, then high, with no drop', vi: 'Trọng âm 0 (heiban): phách đầu thấp, sau đó cao, không hạ giọng', ko: '악센트 0(평판형): 첫 박은 낮고 이후 계속 높으며 내려가지 않아요' },
    pitch1: { zh: '声调 1（头高型）：第一拍高，之后低', 'zh-TW': '聲調 1（頭高型）：第一拍高，之後低', en: 'Pitch accent 1 (atamadaka): high first mora, then low', vi: 'Trọng âm 1 (atamadaka): phách đầu cao, sau đó thấp', ko: '악센트 1(두고형): 첫 박이 높고 이후 낮아요' },
    pitchN: { zh: '声调 {n}（中高型）：第 {n} 拍之后下降', 'zh-TW': '聲調 {n}（中高型）：第 {n} 拍之後下降', en: 'Pitch accent {n} (nakadaka): the voice drops after mora {n}', vi: 'Trọng âm {n} (nakadaka): hạ giọng sau phách thứ {n}', ko: '악센트 {n}(중고형): {n}번째 박 뒤에서 내려가요' },
    pitchL: { zh: '声调 {n}（尾高型）：词内一直高，后面的助词变低', 'zh-TW': '聲調 {n}（尾高型）：詞內一直高，後面的助詞變低', en: 'Pitch accent {n} (odaka): high to the end of the word, the particle after it is low', vi: 'Trọng âm {n} (odaka): cao đến hết từ, trợ từ theo sau thì thấp', ko: '악센트 {n}(미고형): 단어 끝까지 높고 뒤의 조사가 낮아져요' },
    pitchNum: { zh: '声调（东京音）：数字是声音在第几拍之后下降，0 表示不下降', 'zh-TW': '聲調（東京腔）：數字是聲音在第幾拍之後下降，0 表示不下降', en: 'Pitch accent (Tokyo): the mora after which the voice drops; 0 = no drop', vi: 'Trọng âm (Tokyo): số phách mà sau đó giọng hạ xuống; 0 = không hạ', ko: '악센트(도쿄): 몇 번째 박 뒤에서 내려가는지, 0은 내려가지 않음' },
    cv: { zh: '换算', 'zh-TW': '換算', en: 'In figures', vi: 'Quy đổi', ko: '환산' },
    cvY: { zh: '{y} 年', 'zh-TW': '{y} 年', en: '{y}', vi: 'năm {y}', ko: '{y}년' },
    fromAlt: { zh: '图片说明', 'zh-TW': '圖片說明', en: 'Image text', vi: 'Mô tả ảnh', ko: '이미지 설명' },
    copy: { zh: '复制', 'zh-TW': '複製', en: 'Copy', vi: 'Sao chép', ko: '복사' },
    copyKeys: { zh: '复制这个词 (C) · 连读音和释义一起 (E)', 'zh-TW': '複製這個詞 (C) · 連讀音和釋義一起 (E)', en: 'Copy the word (C) · with reading and meaning (E)', vi: 'Sao chép từ (C) · kèm cách đọc và nghĩa (E)', ko: '단어 복사 (C) · 읽기와 뜻까지 (E)' },
    copied: { zh: '✓ 已复制', 'zh-TW': '✓ 已複製', en: '✓ Copied', vi: '✓ Đã sao chép', ko: '✓ 복사했어요' },
    // popup: the card's keys
    keysOn: { zh: '卡片快捷键', 'zh-TW': '卡片快速鍵', en: 'Keys on the card', vi: 'Phím tắt trên thẻ', ko: '카드 단축키' },
    keysHelp: { zh: '卡片出现时：S 存词 · P 朗读 · C 复制 · E 复制整条 · Shift+← → 前后的词 · Esc 关闭', 'zh-TW': '卡片出現時：S 存詞 · P 朗讀 · C 複製 · E 複製整條 · Shift+← → 前後的詞 · Esc 關閉', en: 'While a card is up: S save · P read aloud · C copy · E copy the entry · Shift+← → previous / next word · Esc close', vi: 'Khi thẻ đang hiện: S lưu · P đọc to · C sao chép · E sao chép cả mục · Shift+← → từ trước / sau · Esc đóng', ko: '카드가 떠 있을 때: S 저장 · P 읽기 · C 복사 · E 전체 복사 · Shift+← → 앞뒤 단어 · Esc 닫기' },
    altHelp: { zh: '图片里的文字说明：按住 {k} 把鼠标停在图片上。输入框里的日文也能查。', 'zh-TW': '圖片裡的文字說明：按住 {k} 把滑鼠停在圖片上。輸入框裡的日文也能查。', en: 'A picture’s description: hold {k} with the pointer on the picture. Japanese inside text boxes is looked up too.', vi: 'Mô tả của ảnh: giữ {k} khi rê chuột lên ảnh. Tiếng Nhật trong ô nhập cũng tra được.', ko: '이미지 설명: {k}를 누른 채 이미지에 마우스를 올리세요. 입력란의 일본어도 찾아볼 수 있어요.' },
    // popup
    trig: { zh: '查词方式：', 'zh-TW': '查詞方式：', en: 'Look up:', vi: 'Tra từ:', ko: '뜻 보기:' },
    trigHover: { zh: '鼠标停在词上', 'zh-TW': '滑鼠停在詞上', en: 'on hover', vi: 'khi rê chuột', ko: '마우스를 올리면' },
    trigKey: { zh: '按住 {k} 再停上去', 'zh-TW': '按住 {k} 再停上去', en: 'hover while holding {k}', vi: 'giữ {k} rồi rê chuột', ko: '{k}를 누른 채 올리면' },
    offSite: { zh: '在这个网站上关闭（{h}）', 'zh-TW': '在這個網站上關閉（{h}）', en: 'Off on this site ({h})', vi: 'Tắt trên trang này ({h})', ko: '이 사이트에서 끄기 ({h})' },
    shortcut: { zh: '快捷键 {s}：开关悬停查词', 'zh-TW': '快速鍵 {s}：開關懸停查詞', en: 'Shortcut {s}: hover dictionary on / off', vi: 'Phím tắt {s}: bật / tắt tra từ', ko: '단축키 {s}: 뜻 보기 켜기/끄기' },
    hover: { zh: '悬停查词', 'zh-TW': '懸停查詞', en: 'Hover dictionary', vi: 'Tra từ khi rê chuột', ko: '마우스 올려 뜻 보기' },
    color: { zh: '标出级别', 'zh-TW': '標出級別', en: 'Mark levels', vi: 'Tô màu cấp độ', ko: '급수 표시' },
    ruby: { zh: '注音', 'zh-TW': '注音', en: 'Furigana', vi: 'Furigana', ko: '후리가나' },
    amount: { zh: '提示多少', 'zh-TW': '提示多少', en: 'How much help', vi: 'Mức gợi ý', ko: '도움 정도' },
    auto: { zh: '自动', 'zh-TW': '自動', en: 'Auto', vi: 'Tự động', ko: '자동' },
    pctNote: { zh: '标出每一页里最难的 {p}% 的词。同一个词，在更难的文章里可能不标。', 'zh-TW': '標出每一頁裡最難的 {p}% 的詞。同一個詞，在更難的文章裡可能不標。', en: 'Marks the hardest {p}% of the words on each page — so a word marked here may be left alone in a harder text.', vi: 'Đánh dấu {p}% từ khó nhất trên mỗi trang — nên một từ được đánh dấu ở đây có thể không được đánh dấu trong bài khó hơn.', ko: '페이지마다 가장 어려운 단어 {p}%를 표시해요. 같은 단어라도 더 어려운 글에서는 표시되지 않을 수 있어요.' },
    autoNote: { zh: '只标你大概不认识的词：按你的级别、查过和存过的词来估计，最多标一页的 {c}%。', 'zh-TW': '只標你大概不認識的詞：依你的級別、查過和存過的詞來估計，最多標一頁的 {c}%。', en: 'Marks only the words you probably don’t know — judged from your level and the words you looked up or saved — up to {c}% of a page.', vi: 'Chỉ đánh dấu những từ có lẽ bạn chưa biết — ước tính từ cấp độ của bạn và các từ bạn đã tra hoặc lưu — tối đa {c}% một trang.', ko: '모를 것 같은 단어만 표시해요. 급수와 찾아보거나 저장한 단어로 추정하며, 한 페이지의 최대 {c}%까지예요.' },
    me: { zh: '我在学的级别：', 'zh-TW': '我在學的級別：', en: 'I’m studying for:', vi: 'Tôi đang học cấp:', ko: '공부 중인 급수:' },
    pageOn: { zh: '这一页：{n} 个词，估计你认识 {k}%，标出 {m}%。', 'zh-TW': '這一頁：{n} 個詞，估計你認識 {k}%，標出 {m}%。', en: 'This page: {n} words · you probably know {k}% · {m}% marked.', vi: 'Trang này: {n} từ · có lẽ bạn biết {k}% · đánh dấu {m}%.', ko: '이 페이지: 단어 {n}개 · 아는 단어 약 {k}% · {m}% 표시.' },
    pageOff: { zh: '这一页：{n} 个词，估计你认识 {k}%。', 'zh-TW': '這一頁：{n} 個詞，估計你認識 {k}%。', en: 'This page: {n} words · you probably know {k}%.', vi: 'Trang này: {n} từ · có lẽ bạn biết {k}%.', ko: '이 페이지: 단어 {n}개 · 아는 단어 약 {k}%.' },
    pageHard: { zh: '这篇对你偏难。', 'zh-TW': '這篇對你偏難。', en: 'A hard text for your level.', vi: 'Bài này khó so với cấp độ của bạn.', ko: '지금 급수에는 어려운 글이에요.' },
    other: { zh: '词表外', 'zh-TW': '詞表外', en: 'not in the JLPT lists', vi: 'ngoài danh sách JLPT', ko: 'JLPT 목록 밖' },
    list: { zh: '存下的词', 'zh-TW': '存下的詞', en: 'Saved words', vi: 'Từ đã lưu', ko: '저장한 단어' },
    open: { zh: '打开 jpnotes 生词本', 'zh-TW': '開啟 jpnotes 生詞本', en: 'Open my jpnotes word list', vi: 'Mở sổ từ jpnotes', ko: 'jpnotes 단어장 열기' },
    pending: { zh: '{n} 个词下次打开 jpnotes.dev 时存进生词本。', 'zh-TW': '{n} 個詞下次開啟 jpnotes.dev 時存進生詞本。', en: '{n} {q} into your jpnotes.dev list next time you open it.', vi: '{n} từ sẽ vào sổ từ khi bạn mở jpnotes.dev.', ko: '{n}개 단어는 다음에 jpnotes.dev를 열면 단어장에 저장돼요.' },
    acctIn: { zh: '已登录 jpnotes：生词本跟着账号，在别的设备上也能看到。', 'zh-TW': '已登入 jpnotes：生詞本跟著帳號，在其他裝置上也看得到。', en: 'Signed in to jpnotes: your word list follows your account to your other devices.', vi: 'Đã đăng nhập jpnotes: sổ từ đi theo tài khoản sang các thiết bị khác của bạn.', ko: 'jpnotes에 로그인됨: 단어장이 계정을 따라 다른 기기에서도 보여요.' },
    acctOut: { zh: '登录 jpnotes（免费），生词本可以在别的设备上看到 →', 'zh-TW': '登入 jpnotes（免費），生詞本就能在其他裝置上看到 →', en: 'Sign in to jpnotes (free) to see your word list on your other devices →', vi: 'Đăng nhập jpnotes (miễn phí) để xem sổ từ trên các thiết bị khác →', ko: 'jpnotes에 로그인(무료)하면 다른 기기에서도 단어장을 볼 수 있어요 →' },
    none: { zh: '还没有。查词卡片里点「＋ 生词本」。', 'zh-TW': '還沒有。查詞卡片裡點「＋ 生詞本」。', en: 'None yet — press “＋ Word list” on a card.', vi: 'Chưa có — bấm “＋ Sổ từ” trên thẻ tra từ.', ko: '아직 없어요. 카드에서 “＋ 단어장”을 누르세요.' },
    quiz: { zh: '今天的小测验', 'zh-TW': '今天的小測驗', en: 'Today’s quiz', vi: 'Bài kiểm tra hôm nay', ko: '오늘의 퀴즈' },
    quizEmpty: { zh: '今天查过的词会出现在这里，做 5 道题记一记。', 'zh-TW': '今天查過的詞會出現在這裡，做 5 道題記一記。', en: 'Words you look up today show up here as a 5-question quiz.', vi: 'Các từ bạn tra hôm nay sẽ xuất hiện ở đây thành 5 câu hỏi.', ko: '오늘 찾아본 단어로 5문제 퀴즈가 나와요.' },
    right: { zh: '答对 {n} / {t}', 'zh-TW': '答對 {n} / {t}', en: '{n} / {t} right', vi: 'Đúng {n} / {t}', ko: '{t}문제 중 {n}개 정답' },
    again: { zh: '再来一轮', 'zh-TW': '再來一輪', en: 'Again', vi: 'Làm lại', ko: '다시 하기' },
    study: { zh: '去 jpnotes 背单词 →', 'zh-TW': '去 jpnotes 背單字 →', en: 'Study them on jpnotes →', vi: 'Ôn từ trên jpnotes →', ko: 'jpnotes에서 단어 복습하기 →' },
    dictWait: { zh: '完整词典：准备下载…', 'zh-TW': '完整詞典：準備下載…', en: 'Full dictionary: about to download…', vi: 'Từ điển đầy đủ: chuẩn bị tải…', ko: '전체 사전: 곧 내려받아요…' },
    dictLoading: { zh: '完整词典下载中 {p}%（约 {w} 万个词，下载完离线可用）', 'zh-TW': '完整詞典下載中 {p}%（約 {w} 萬個詞，下載完可離線使用）', en: 'Downloading the full dictionary {p}% (~{k}k words, then offline)', vi: 'Đang tải từ điển đầy đủ {p}% (~{k} nghìn từ, sau đó dùng ngoại tuyến)', ko: '전체 사전 내려받는 중 {p}% (약 {w}만 단어, 이후 오프라인)' },
    dictDone: { zh: '完整词典：约 {w} 万个词，已离线可用', 'zh-TW': '完整詞典：約 {w} 萬個詞，已可離線使用', en: 'Full dictionary: ~{k}k words, offline', vi: 'Từ điển đầy đủ: ~{k} nghìn từ, dùng ngoại tuyến', ko: '전체 사전: 약 {w}만 단어, 오프라인 사용 가능' },
    langNote: { zh: '', 'zh-TW': '', en: '', vi: 'Nghĩa tiếng Việt có cho khoảng 7.300 từ JLPT; các từ khác hiển thị nghĩa tiếng Anh.', ko: '한국어 뜻은 JLPT 단어 약 7,300개에 있어요. 나머지는 영어 뜻이 나와요.' }
  };
  window.JPN_LANGS = [['zh', '简体中文'], ['zh-TW', '繁體中文'], ['en', 'English'], ['vi', 'Tiếng Việt'], ['ko', '한국어']];
  window.jpnLangOf = function (nav) {
    nav = String(nav || '').toLowerCase();
    if (/^zh-(tw|hk|mo|hant)/.test(nav)) return 'zh-TW';
    if (/^zh/.test(nav)) return 'zh';
    if (/^vi/.test(nav)) return 'vi';
    if (/^ko/.test(nav)) return 'ko';
    return 'en';
  };
  window.jpnL = function (lang, key, vars) {
    var e = S[key] || {}, s = e[lang] != null ? e[lang] : e.en || '';
    vars = vars || {};
    return s.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; }).replace(/\{\/?a\}/g, function (m) { return m === '{a}' ? (vars.a || '') : (vars['/a'] || ''); });
  };
})();
