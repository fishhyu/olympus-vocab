/* ============================================================
 * 单词神殿 · 首页仪表盘
 * ============================================================ */
window.VIEWS = window.VIEWS || {};
window.VIEWS.home = {
  render: function () {
    const el = document.getElementById('view-home');
    const s = Store.stats();
    const due = Store.dueCount();
    const remain = Store.newRemaining();
    const learnedToday = Store.meta.daily.newCount || 0;
    const streak = Store.meta.streak.count || 0;
    const dateStr = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });

    el.innerHTML =
      '<div class="hero">' +
      '<div class="hero-date">' + UI.esc(dateStr) + '</div>' +
      '<h1 class="hero-title">' + UI.icon('moon') + '单词神殿' + UI.icon('moon') + '</h1>' +
      '<div class="hero-sub">读神话 · 记词源 · 战六级</div>' +
      '<div style="margin-top:12px"><span class="streak-pill">' + UI.icon('flame') +
      '连续学习 <b>' + streak + '</b> 天</span></div>' +
      '</div>' +

      '<div class="today-grid">' +
      '<button class="today-card frame" id="tc-review">' +
      '<span class="tc-icon">' + UI.icon('refresh') + '</span>' +
      '<span class="tc-body"><span class="tc-title">到期复习</span>' +
      '<span class="tc-desc">' + (due ? '艾宾浩斯提醒:' + due + ' 个词今天该复习' : '今天没有到期词') + '</span></span>' +
      '<span class="tc-num">' + due + '</span>' +
      '</button>' +
      '<button class="today-card frame' + (remain ? '' : ' empty') + '" id="tc-new">' +
      '<span class="tc-icon">' + UI.icon('star') + '</span>' +
      '<span class="tc-body"><span class="tc-title">学习新词</span>' +
      '<span class="tc-desc">' + (remain ? '今日还可学 ' + remain + ' 个新词(已学 ' + learnedToday + ')' : '今日新词已完成,明天再来') + '</span></span>' +
      '<span class="tc-num">' + remain + '</span>' +
      '</button>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('bolt') + '快捷入口</div>' +
      '<div class="quick-row">' +
      '<button class="quick-tile" data-nav="#/stories">' + UI.icon('book') + '读故事</button>' +
      '<button class="quick-tile" id="q-cards">' + UI.icon('cards') + '卡片练习</button>' +
      '<button class="quick-tile" id="q-quiz">' + UI.icon('target') + '选择题测验</button>' +
      '<button class="quick-tile" id="q-spell">' + UI.icon('quill') + '拼写听写</button>' +
      '</div></div>' +

      '<div class="panel"><div class="panel-title">' + UI.icon('chart') + '学习总览</div>' +
      '<div class="stat-big" style="margin:0">' +
      '<div class="stat-cell"><b>' + s.total + '</b><span>词库总数</span></div>' +
      '<div class="stat-cell"><b>' + s.mastered + '</b><span>已掌握</span></div>' +
      '<div class="stat-cell"><b>' + s.learning + '</b><span>学习中</span></div>' +
      '<div class="stat-cell"><b>' + s.fresh + '</b><span>未开始</span></div>' +
      '</div></div>';

    el.querySelector('#tc-review').onclick = function () {
      if (!due) return UI.toast('今天没有到期词,去学点新词吧');
      Router.go('#/review');
    };
    el.querySelector('#tc-new').onclick = function () {
      const r = Store.newRemaining();
      if (!r) return UI.toast('今日新词已学满,休息一下,明天再来');
      const ids = Store.pickNew(r);
      if (!ids.length) return UI.toast('词库已全部学完,可以开始总复习了');
      const isNew = {};
      ids.forEach(function (id) { isNew[id] = true; });
      Session.run({ mode: 'cards', ids: ids, title: '今日新词', isNew: isNew });
    };
    el.querySelector('#q-cards').onclick = function () { UI.pickPool('cards', '卡片练习'); };
    el.querySelector('#q-quiz').onclick = function () { UI.pickPool('quiz', '选择题测验'); };
    el.querySelector('#q-spell').onclick = function () { UI.pickPool('spell', '拼写听写'); };
  }
};
