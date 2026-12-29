/* ============================================================
 * 单词神殿 · 修习
 * 到期复习 / 学新词 / 翻牌 · 选义 · 拼写
 * 随时可用,不依赖当天有没有抽牌。
 * ============================================================ */
(function () {
  'use strict';
  window.VIEWS = window.VIEWS || {};

  function el() { return document.getElementById('view-practice'); }

  function render() {
    const due = Store.dueCount();
    const bands = Store.bands();
    const remain = Store.newRemaining();
    const learnedToday = Store.meta.daily.newCount || 0;

    const modes = [
      { key: 'cards', label: '翻牌认词', icon: 'cards', desc: '看词想义，翻面核对；按 1 / 2 / 3 评分', hint: '新词先在这里混个脸熟' },
      { key: 'quiz', label: '四选一', icon: 'target', desc: '同词根词做干扰项，答错自动回看词源', hint: '适合半熟词' },
      { key: 'spell', label: '拼写听写', icon: 'quill', desc: '听发音、看释义，把单词拼出来', hint: '适合较熟的词' }
    ];

    el().innerHTML =
      '<div class="practice-page">' +
        '<div class="deck-head">' +
          '<div class="table-eyebrow">PRACTICE · 随时可用</div>' +
          '<h1>修习</h1>' +
          '<p class="deck-lead">不用等抽牌。到期复习、学新词和三种练习都在这里，按艾宾浩斯曲线走。</p>' +
        '</div>' +

        '<div class="practice-main">' +
          '<button class="pm-card primary" id="p-due"' + (due ? '' : ' disabled') + '>' +
            '<span class="pm-icon">' + UI.icon('refresh') + '</span>' +
            '<span class="pm-body"><b>到期复习</b><small>' + (due ? '按熟练度自动分配翻牌 / 选义 / 拼写' : '今天没有到期词，可以学点新词') + '</small></span>' +
            '<span class="pm-num">' + due + '</span>' +
          '</button>' +
          '<button class="pm-card" id="p-new"' + (remain ? '' : ' disabled') + '>' +
            '<span class="pm-icon">' + UI.icon('star') + '</span>' +
            '<span class="pm-body"><b>学新词</b><small>' + (remain ? '今日还可学 ' + remain + ' 个（已学 ' + learnedToday + '）' : '今天的新词额度用完了，明天再来') + '</small></span>' +
            '<span class="pm-num">' + remain + '</span>' +
          '</button>' +
        '</div>' +

        (due ? '<div class="practice-bands">' +
          '<div class="band-card frame"><div class="band-num">' + bands[0].length + '</div><div class="band-label">生疏 · 翻牌重学</div>' +
            '<button class="btn rv-band" data-b="0"' + (bands[0].length ? '' : ' disabled') + '>开始</button></div>' +
          '<div class="band-card frame"><div class="band-num">' + bands[1].length + '</div><div class="band-label">半熟 · 四选一</div>' +
            '<button class="btn rv-band" data-b="1"' + (bands[1].length ? '' : ' disabled') + '>开始</button></div>' +
          '<div class="band-card frame"><div class="band-num">' + bands[2].length + '</div><div class="band-label">较熟 · 拼写听写</div>' +
            '<button class="btn rv-band" data-b="2"' + (bands[2].length ? '' : ' disabled') + '>开始</button></div>' +
          '</div>' : '') +

        '<div class="practice-modes">' +
          modes.map(function (m) {
            return '<section class="mode-card frame">' +
              '<div class="mc-head"><span class="mc-icon">' + UI.icon(m.icon) + '</span><div><b>' + m.label + '</b><small>' + m.hint + '</small></div></div>' +
              '<p class="mc-desc">' + m.desc + '</p>' +
              '<div class="mc-actions">' +
                '<button class="btn primary mc-pool" data-mode="' + m.key + '">选牌 / 范围</button>' +
                '<button class="btn mc-due" data-mode="' + m.key + '"' + (due ? '' : ' disabled') + '>到期词 (' + Math.min(due, 20) + ')</button>' +
                '<button class="btn ghost mc-rand" data-mode="' + m.key + '">随机 20 词</button>' +
              '</div>' +
            '</section>';
          }).join('') +
        '</div>' +
      '</div>';

    const root = el();
    const pDue = root.querySelector('#p-due');
    if (pDue) pDue.onclick = function () {
      if (!Store.dueCount()) return UI.toast('今天没有到期词');
      Session.run({ mode: 'mixed', ids: Store.dueList(), title: '到期复习', retHash: '#/practice' });
    };
    const pNew = root.querySelector('#p-new');
    if (pNew) pNew.onclick = function () {
      const r = Store.newRemaining();
      if (!r) return UI.toast('今日新词额度用完了');
      const ids = Store.pickNew(r);
      if (!ids.length) return UI.toast('词库已经全部学过一遍了');
      const isNew = {};
      ids.forEach(function (id) { isNew[id] = true; });
      Session.run({ mode: 'cards', ids: ids, title: '新词 · 牌库顺序', isNew: isNew, retHash: '#/practice' });
    };
    root.querySelectorAll('.rv-band').forEach(function (b) {
      b.onclick = function () {
        const i = +b.dataset.b;
        const mode = i === 0 ? 'cards' : (i === 1 ? 'quiz' : 'spell');
        const label = i === 0 ? '生疏词 · 翻牌重学' : (i === 1 ? '半熟词 · 四选一' : '较熟词 · 拼写听写');
        Session.run({ mode: mode, ids: bands[i], title: label, retHash: '#/practice' });
      };
    });
    root.querySelectorAll('.mc-pool').forEach(function (b) {
      b.onclick = function () {
        const label = ({ cards: '翻牌认词', quiz: '四选一', spell: '拼写听写' })[b.dataset.mode];
        UI.pickPool(b.dataset.mode, label);
      };
    });
    root.querySelectorAll('.mc-due').forEach(function (b) {
      b.onclick = function () {
        if (!Store.dueList().length) return UI.toast('今天没有到期词');
        const label = ({ cards: '翻牌', quiz: '四选一', spell: '拼写' })[b.dataset.mode];
        Session.run({ mode: b.dataset.mode, ids: Store.dueList().slice(0, 20), title: '到期词 · ' + label, retHash: '#/practice' });
      };
    });
    root.querySelectorAll('.mc-rand').forEach(function (b) {
      b.onclick = function () {
        const label = ({ cards: '翻牌', quiz: '四选一', spell: '拼写' })[b.dataset.mode];
        const ids = UI.shuffle(Object.keys(VOCAB.words)).slice(0, 20);
        Session.run({ mode: b.dataset.mode, ids: ids, title: '随机 20 词 · ' + label, retHash: '#/practice' });
      };
    });
  }

  window.VIEWS.practice = { render: render };
})();
