  function wireControls(root) {
    root.querySelectorAll('.js-theme-btn').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); toggleThemeMenu(b); });
    });
    wireChoices(root);
    root.querySelectorAll('.js-ruby-toggle').forEach(function (i) {
      i.addEventListener('change', function () { setRuby(this.checked, 'settings'); });
    });
    root.querySelectorAll('.js-lang-btn').forEach(function (b) { b.addEventListener('click', toggleLang); });
    sync();
  }

  // Desktop only (CSS hides it at ≤768px, where the phone top bar takes over):
  // search / AI / language / account, top right. The account button opens the
  // dialog below, which also holds theme, furigana and share.
