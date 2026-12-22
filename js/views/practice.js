/* ============================================================
 * 单词神殿 · 自由练习(卡片 / 测验 / 拼写 三合一视图)
 * ============================================================ */
(function () {
  'use strict';

  function renderPractice(mode, label, iconName, desc) {
    const el = document.getElementById('view-' + mode);
    const due = Store.dueCount();
    const pid = 'p-' + mode + '-';
    el.innerHTML =
      '<div class="hero"><div class="sh-icon">' + UI.icon(iconName) + '</div>' +
      '<h1 class="hero-title">' + UI.esc(label) + '</h1>' +
      '<div class="hero-sub">' + UI.esc(desc) + '</div></div>' +
      '<div class="panel" style="margin-top:16px"><div class="panel-title">' + UI.icon('target') + '选择练习范围</div>' +
      '<div class="quick-row" style="grid-template-columns:repeat(3,1fr)">' +
      '<button class="quick-tile" id="' + pid + 'pool">' + UI.icon('book') + '选故事 / 范围</button>' +
      '<button class="quick-tile" id="' + pid + 'due">' + UI.icon('refresh') + '到期词(' + due + ')</button>' +
      '<button class="quick-tile" id="' + pid + 'rand">' + UI.icon('bolt') + '随机 20 词</button>' +
      '</div></div>' +
      '<div class="empty-box" style="margin-top:24px">' + UI.icon('info') +
      '<div style="margin-top:8px">提示:' + (mode === 'cards'
        ? '空格键翻面,1/2/3 评分。新词建议先在「故事」页读完故事再来学。'
        : mode === 'quiz'
          ? '干扰项优先取自同一个词源故事,答错会自动回放词源。'
          : '听发音看释义拼写单词,开着中文输入法也不影响。') +
      '</div></div>';

    el.querySelector('#' + pid + 'pool').onclick = function () { UI.pickPool(mode, label); };
    el.querySelector('#' + pid + 'due').onclick = function () {
      if (!due) return UI.toast('当前没有到期词');
      Session.run({ mode: mode, ids: Store.dueList().slice(0, 20), title: '到期词 · ' + label });
    };
    el.querySelector('#' + pid + 'rand').onclick = function () {
      const ids = UI.shuffle(Object.keys(VOCAB.words)).slice(0, 20);
      Session.run({ mode: mode, ids: ids, title: '随机 20 词 · ' + label });
    };
  }

  window.VIEWS = window.VIEWS || {};
  window.VIEWS.cards = { render: function () { renderPractice('cards', '翻转卡片', 'cards', '看单词回想释义,翻面核对,按记忆程度评分'); } };
  window.VIEWS.quiz = { render: function () { renderPractice('quiz', '选择题测验', 'target', '四选一,同族词做干扰项,答错自动回放词源'); } };
  window.VIEWS.spell = { render: function () { renderPractice('spell', '拼写听写', 'quill', '听发音看释义,拼出单词,系统逐字母判分'); } };
})();
