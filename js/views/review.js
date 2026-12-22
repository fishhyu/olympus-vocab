/* ============================================================
 * 单词神殿 · 复习中心(艾宾浩斯分流)
 * L0-1 卡片重学 / L2-3 选择题 / L>=4 拼写
 * ============================================================ */
window.VIEWS = window.VIEWS || {};
window.VIEWS.review = {
  render: function () {
    const el = document.getElementById('view-review');
    const b = Store.bands();
    const total = b[0].length + b[1].length + b[2].length;
    const remain = Store.newRemaining();

    let html =
      '<div class="hero"><div class="sh-icon">' + UI.icon('refresh') + '</div>' +
      '<h1 class="hero-title">复习中心</h1>' +
      '<div class="hero-sub">按艾宾浩斯记忆曲线,在快遗忘的时候复习</div></div>';

    if (!total) {
      html += '<div class="panel empty-box" style="margin-top:18px">' + UI.icon('check') +
        '<div style="margin-top:8px">今天没有到期词' +
        (Store.dueCount() === 0 && Store.meta.streak.count >= 0 ? ',去学点新词或读个故事吧' : '') +
        '</div>' +
        '<div style="margin-top:14px"><button class="btn" data-nav="#/stories">' + UI.icon('book') + ' 去读故事</button> ' +
        '<button class="btn" data-nav="#/home">' + UI.icon('home') + ' 回首页</button></div></div>';
    } else {
      html +=
        '<div class="story-cta" style="margin-top:14px"><button class="btn primary big" id="rv-mixed">' +
        UI.icon('bolt') + ' 混合复习全部 ' + total + ' 词</button></div>' +
        '<div class="panel-title" style="margin-top:20px">' + UI.icon('info') + '或按熟练度单独练</div>' +
        '<div class="band-grid">' +
        '<div class="band-card frame"><div class="band-num">' + b[0].length + '</div>' +
        '<div class="band-label">生疏词(L0-1)· 卡片重学</div>' +
        '<button class="btn rv-band" data-b="0"' + (b[0].length ? '' : ' disabled') + '>开始</button></div>' +
        '<div class="band-card frame"><div class="band-num">' + b[1].length + '</div>' +
        '<div class="band-label">半熟词(L2-3)· 四选一</div>' +
        '<button class="btn rv-band" data-b="1"' + (b[1].length ? '' : ' disabled') + '>开始</button></div>' +
        '<div class="band-card frame"><div class="band-num">' + b[2].length + '</div>' +
        '<div class="band-label">较熟词(L4+)· 拼写听写</div>' +
        '<button class="btn rv-band" data-b="2"' + (b[2].length ? '' : ' disabled') + '>开始</button></div>' +
        '</div>';
    }

    if (remain > 0) {
      html += '<div class="panel" style="margin-top:16px;display:flex;align-items:center;gap:12px">' +
        '<span style="flex:1;color:var(--ink-dim);font-size:13px">今日新词还剩 ' + remain + ' 个没学</span>' +
        '<button class="btn" id="rv-new">' + UI.icon('star') + ' 学新词</button></div>';
    }

    el.innerHTML = html;
    const mixed = el.querySelector('#rv-mixed');
    if (mixed) mixed.onclick = function () {
      Session.run({ mode: 'mixed', ids: Store.dueList(), title: '混合复习 ' + total + ' 词' });
    };
    el.querySelectorAll('.rv-band').forEach(function (btn) {
      btn.onclick = function () {
        const i = +btn.dataset.b;
        const mode = i === 0 ? 'cards' : (i === 1 ? 'quiz' : 'spell');
        const label = i === 0 ? '生疏词重学' : (i === 1 ? '半熟词测验' : '较熟词听写');
        Session.run({ mode: mode, ids: b[i], title: label });
      };
    });
    const nw = el.querySelector('#rv-new');
    if (nw) nw.onclick = function () {
      const ids = Store.pickNew(Store.newRemaining());
      const isNew = {};
      ids.forEach(function (id) { isNew[id] = true; });
      Session.run({ mode: 'cards', ids: ids, title: '今日新词', isNew: isNew });
    };
  }
};
