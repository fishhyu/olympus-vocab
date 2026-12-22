/* ============================================================
 * 单词神殿 · 统计页
 * ============================================================ */
window.VIEWS = window.VIEWS || {};
window.VIEWS.stats = {
  render: function () {
    const el = document.getElementById('view-stats');
    const s = Store.stats();
    const meta = Store.meta;
    const streak = meta.streak.count || 0;

    /* 最近 30 天热力条 */
    let heat = '';
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const h = meta.history[key];
      const n = h ? h.total : 0;
      const lv = n === 0 ? '' : (n < 8 ? 'l1' : (n < 20 ? 'l2' : 'l3'));
      heat += '<span class="heat-cell ' + lv + (i === 0 ? ' today' : '') + '" title="' + key + ' 答 ' + n + ' 题"></span>';
    }

    /* 家族进度(按掌握率排序) */
    const fams = VOCAB.stories.map(function (st) {
      const m = st.wordIds.filter(function (id) { return Store.statusOf(id) === 'mastered'; }).length;
      return { id: st.id, title: st.title, m: m, total: st.wordIds.length };
    }).sort(function (a, b) { return (b.m / b.total) - (a.m / a.total) || b.m - a.m; });

    const distTotal = Math.max(1, s.okSum + s.lapsSum + s.failSum);

    el.innerHTML =
      '<div class="hero"><div class="sh-icon">' + UI.icon('chart') + '</div>' +
      '<h1 class="hero-title">学习统计</h1></div>' +

      '<div class="stat-big">' +
      '<div class="stat-cell frame"><b>' + s.total + '</b><span>词库总数</span></div>' +
      '<div class="stat-cell frame"><b>' + s.mastered + '</b><span>已掌握</span></div>' +
      '<div class="stat-cell frame"><b>' + s.learning + '</b><span>学习中</span></div>' +
      '<div class="stat-cell frame"><b>' + streak + '</b><span>连续打卡天数</span></div>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('flame') + '最近 30 天活跃度</div>' +
      '<div class="heat-row">' + heat + '</div></div>' +

      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('target') + '答题评分分布</div>' +
      '<div class="dist-row ok"><span class="dr-label">认识</span><div class="dr-bar"><i style="width:' + (s.okSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.okSum + '</span></div>' +
      '<div class="dist-row fuzzy"><span class="dr-label">模糊</span><div class="dr-bar"><i style="width:' + (s.lapsSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.lapsSum + '</span></div>' +
      '<div class="dist-row fail"><span class="dr-label">不认识</span><div class="dr-bar"><i style="width:' + (s.failSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.failSum + '</span></div>' +
      '</div>' +

      '<div class="panel"><div class="panel-title">' + UI.icon('book') + '各词源家族进度(点击进入故事)</div>' +
      fams.map(function (f) {
        const pct = f.total ? Math.round(f.m / f.total * 100) : 0;
        return '<div class="fam-row" data-story="' + f.id + '">' +
          '<span class="fr-name">' + UI.esc(f.title) + '</span>' +
          '<div class="fr-bar"><i style="width:' + pct + '%"></i></div>' +
          '<span class="fr-num">' + f.m + '/' + f.total + '</span></div>';
      }).join('') +
      '</div>';

    el.querySelectorAll('[data-story]').forEach(function (r) {
      r.onclick = function () { Router.go('#/story/' + r.dataset.story); };
    });
  }
};
