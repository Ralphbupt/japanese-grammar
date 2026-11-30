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
    practice: { zh: 'jpnotes 上有 {n} 道 {lv} 题用到这个词，做一道 →', 'zh-TW': 'jpnotes 上有 {n} 道 {lv} 題用到這個詞，做一道 →', en: '{n} jpnotes {lv} question(s) use this word — try one →', vi: '{n} câu hỏi {lv} trên jpnotes dùng từ này — làm thử →', ko: 'jpnotes에 이 단어가 나오는 {lv} 문제 {n}개 — 풀어 보기 →' },
    enOnly: { zh: '（英文释义）', 'zh-TW': '（英文釋義）', en: '', vi: ' (tiếng Anh)', ko: ' (영어 뜻)' },
    est: { zh: '约 ', 'zh-TW': '約 ', en: '~', vi: '~', ko: '약 ' },
    estTip: { zh: '这个词不在公开的 JLPT 词表里，级别是按 jpnotes 题库估算的', 'zh-TW': '這個詞不在公開的 JLPT 詞表裡，級別是依 jpnotes 題庫估算的', en: 'Not in the public JLPT word lists; level estimated from jpnotes questions', vi: 'Không có trong danh sách JLPT công khai; cấp độ ước tính từ câu hỏi của jpnotes', ko: '공개 JLPT 단어 목록에 없는 단어로, 급수는 jpnotes 문제로 추정했어요' },
    lvTip: { zh: '级别来自公开的 JLPT 词表（tanos.co.uk）', 'zh-TW': '級別來自公開的 JLPT 詞表（tanos.co.uk）', en: 'Level from the public JLPT word lists (tanos.co.uk)', vi: 'Cấp độ theo danh sách JLPT công khai (tanos.co.uk)', ko: '급수는 공개 JLPT 단어 목록(tanos.co.uk) 기준' },
    // popup
    hover: { zh: '悬停查词', 'zh-TW': '懸停查詞', en: 'Hover dictionary', vi: 'Tra từ khi rê chuột', ko: '마우스 올려 뜻 보기' },
    color: { zh: '标出级别', 'zh-TW': '標出級別', en: 'Mark levels', vi: 'Tô màu cấp độ', ko: '급수 표시' },
    ruby: { zh: '注音', 'zh-TW': '注音', en: 'Furigana', vi: 'Furigana', ko: '후리가나' },
    from: { zh: '标色和注音从这一级起：', 'zh-TW': '標色和注音從這一級起：', en: 'Mark and add furigana from level:', vi: 'Tô màu và furigana từ cấp:', ko: '표시·후리가나 시작 급수:' },
    list: { zh: '存下的词', 'zh-TW': '存下的詞', en: 'Saved words', vi: 'Từ đã lưu', ko: '저장한 단어' },
    open: { zh: '打开 jpnotes 生词本', 'zh-TW': '開啟 jpnotes 生詞本', en: 'Open my jpnotes word list', vi: 'Mở sổ từ jpnotes', ko: 'jpnotes 단어장 열기' },
    pending: { zh: '{n} 个词下次打开 jpnotes.dev 时存进生词本（登录后跟账号同步）。', 'zh-TW': '{n} 個詞下次開啟 jpnotes.dev 時存進生詞本（登入後與帳號同步）。', en: '{n} word(s) go into your jpnotes.dev list next time you open it (synced to your account if signed in).', vi: '{n} từ sẽ vào sổ từ khi bạn mở jpnotes.dev (đồng bộ với tài khoản nếu đã đăng nhập).', ko: '{n}개 단어는 다음에 jpnotes.dev를 열면 단어장에 저장돼요(로그인하면 계정과 동기화).' },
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
