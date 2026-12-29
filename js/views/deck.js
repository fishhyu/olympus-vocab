/* ============================================================
 * 单词神殿 · 牌库
 * 78 张牌组成的课程与图鉴:按大阿卡纳 / 四花色浏览,单牌页是内容页。
 * ============================================================ */
(function () {
  'use strict';
  window.VIEWS = window.VIEWS || {};

  let filter = 'all';
  let detailCard = null;
  let detailRev = false;

  function el() { return document.getElementById('view-deck'); }
  function progMap() { return Store.allProg(); }

  function cardStatus(card, prog, today) {
    return Tarot.cardProgress(card.id, prog, today);
  }

  function statusText(p) {
    return p.status === 'lit' ? '已点亮' : (p.status === 'learning' ? (p.due ? '在学 · 今日到期' : '在学') : '未启');
  }

  /* ---------------- 牌库首页 ---------------- */
  function renderIndex() {
    const prog = progMap(), today = Store.today();
    const stats = TAROT.cards.map(function (c) { return cardStatus(c, prog, today); });
    const lit = stats.filter(function (s) { return s.status === 'lit'; }).length;
    const learning = stats.filter(function (s) { return s.status === 'learning'; }).length;
    const filters = [['all', '全部 78']].concat([['major', '大阿卡纳']], TAROT.suitOrder.map(function (s) { return [s, TAROT.suitName[s]]; }));
    const shown = TAROT.cards.filter(function (c) {
      if (filter === 'all') return true;
      if (filter === 'major') return c.arcana === 'major';
      return c.suit === filter;
    });

    el().innerHTML =
      '<div class="deck-page">' +
        '<div class="deck-head">' +
          '<div class="table-eyebrow">THE DECK · 78 张牌</div>' +
          '<h1>牌库</h1>' +
          '<p class="deck-lead">每一张牌是一节课：牌义、词根和一组六级核心词。点亮一张牌，就把它的词全部掌握。</p>' +
        '</div>' +
        '<div class="deck-summary">' +
          '<div class="ds-item"><b>' + lit + '<i>/78</i></b><span>已点亮</span></div>' +
          '<div class="ds-item"><b>' + learning + '</b><span>在学</span></div>' +
          '<div class="ds-item"><b>' + (78 - lit - learning) + '</b><span>未启</span></div>' +
          '<div class="ds-bar"><i style="width:' + Math.round(lit / 78 * 100) + '%"></i></div>' +
        '</div>' +
        '<div class="deck-filters" role="tablist" aria-label="按牌组筛选">' +
          filters.map(function (f) {
            return '<button class="df-chip' + (filter === f[0] ? ' active' : '') + '" data-filter="' + f[0] + '" role="tab" aria-selected="' + (filter === f[0]) + '">' + UI.esc(f[1]) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="deck-grid">' +
          shown.map(function (c) {
            const p = cardStatus(c, prog, today);
            return '<button class="deck-tile status-' + p.status + '" data-nav="#/deck/' + c.id + '">' +
              '<span class="dt-pic">' + CardUI.face(c, { reversed: false }) +
                '<span class="dt-bar"><i style="width:' + p.pct + '%"></i></span>' +
                (p.status === 'lit' ? '<span class="dt-lit">' + UI.icon('star') + '</span>' : '') +
              '</span>' +
              '<span class="dt-meta"><b>' + UI.esc(c.name) + '</b><small>' + UI.esc(c.nameEn) + '</small>' +
              '<span class="dt-status">' + UI.esc(statusText(p)) + '</span></span>' +
            '</button>';
          }).join('') +
        '</div>' +
      '</div>';

    el().querySelectorAll('[data-filter]').forEach(function (b) {
      b.onclick = function () { filter = b.dataset.filter; renderIndex(); };
    });
  }

  /* ---------------- 单牌页 ---------------- */
  function groupLabel(card) {
    if (card.arcana === 'major') return '大阿卡纳 · ' + card.nameEn;
    return TAROT.suitName[card.suit] + ' · ' + TAROT.rankName[card.rank];
  }

  function wordRow(id, card) {
    const w = VOCAB.words[id];
    if (!w) return '';
    const p = Store.prog(id);
    const today = Store.today();
    const st = !p ? 'new' : (p.L >= 5 ? 'mastered' : 'learning');
    const stTxt = !p ? '未学' : (p.L >= 5 ? '已掌握' : 'L' + p.L + ' 在学');
    const due = p && p.due <= today;
    const rg = VOCAB.rootById[w.rootGroup];
    return '<button class="card-word-row word-link" data-word="' + w.id + '">' +
      '<span class="cwr-main"><b class="en">' + UI.esc(w.w) + '</b>' +
      '<span class="cwr-mean">' + UI.esc(w.pos || '') + ' ' + UI.esc(w.mean) + '</span></span>' +
      '<span class="cwr-side"><span class="cwr-root">' + UI.esc(rg ? rg.label : '') + '</span>' +
      '<span class="cwr-state ' + st + (due ? ' due' : '') + '">' + stTxt + (due ? ' · 今天到期' : '') + '</span></span>' +
      '</button>';
  }

  function renderDetail(id) {
    const card = TAROT.cardById[id];
    if (!card) { Router.go('#/deck'); return; }
    if (detailCard !== id) { detailCard = id; detailRev = false; }
    if (!Store.isRead(card.id)) Store.markRead(card.id);

    const side = CardUI.reading(card, detailRev);
    const prog = progMap();
    const p = cardStatus(card, prog, Store.today());
    const sel = Tarot.selectCardWords(card.id, Tarot.srsCtx(Store));
    const rootLabels = [];
    card.wordIds.forEach(function (wid) {
      const g = VOCAB.rootById[VOCAB.words[wid].rootGroup];
      if (g && rootLabels.indexOf(g.label) < 0) rootLabels.push(g.label);
    });

    el().innerHTML =
      '<div class="card-page">' +
        '<div class="card-nav"><button class="btn ghost" data-nav="#/deck">' + UI.icon('arrow-left') + ' 牌库</button>' +
        '<span class="card-loc">' + UI.esc(groupLabel(card)) + '</span></div>' +
        '<div class="card-hero">' +
          '<div class="card-art-col">' +
            '<div class="card-art-big' + (detailRev ? ' is-reversed-frame' : '') + '">' + CardUI.face(card, { reversed: detailRev, eager: true }) + '</div>' +
            '<div class="ori-toggle" role="group" aria-label="切换正逆位">' +
              '<button class="' + (!detailRev ? 'active' : '') + '" data-ori="up" aria-pressed="' + (!detailRev) + '">正位</button>' +
              '<button class="' + (detailRev ? 'active' : '') + '" data-ori="rev" aria-pressed="' + detailRev + '">逆位</button>' +
            '</div>' +
          '</div>' +
          '<div class="card-info">' +
            '<h1 class="card-name">' + UI.esc(card.name) + '</h1>' +
            '<div class="card-en">' + UI.esc(card.nameEn) + '</div>' +
            '<div class="card-pills">' +
              '<span class="pill status-' + p.status + '">' + UI.esc(statusText(p)) + '</span>' +
              '<span class="pill">' + p.mastered + ' / ' + p.total + ' 词已掌握</span>' +
              (p.due ? '<span class="pill due">' + p.due + ' 词今天到期</span>' : '') +
            '</div>' +
            '<div class="kw-row">' + (side.keywords || []).map(function (k) { return '<span class="kw">' + UI.esc(k) + '</span>'; }).join('') + '</div>' +
            '<p class="card-side-text">' + UI.esc(side.text) + '</p>' +
            '<div class="card-cta">' +
              (sel.wordIds.length
                ? '<button class="btn primary big" id="c-study">' + UI.icon('bolt') + ' 修习这张牌 · ' + sel.wordIds.length + ' 词</button>'
                : '<span class="card-cta-note">' + UI.esc(sel.note) + '</span>') +
              '<button class="btn ghost" data-nav="#/practice">' + UI.icon('quill') + ' 去修习页</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<section class="panel card-reading">' +
          '<div class="panel-title">' + UI.icon('eye') + '牌义文 <span class="panel-sub">把这张牌的词放进一段记忆里</span></div>' +
          '<p class="card-reading-text">' + UI.renderCardText(card.reading) + '</p>' +
          (rootLabels.length ? '<div class="root-line">' + UI.icon('layers') + rootLabels.map(function (l) { return '<span>' + UI.esc(l) + '</span>'; }).join('') + '</div>' : '') +
        '</section>' +
        '<section class="panel card-words">' +
          '<div class="panel-title">' + UI.icon('book') + '本牌词集 <span class="panel-sub">' + card.wordIds.length + ' 个六级核心词 · 点词看词源与例句</span></div>' +
          '<div class="card-word-list">' + card.wordIds.map(function (wid) { return wordRow(wid, card); }).join('') + '</div>' +
        '</section>' +
      '</div>';

    el().querySelectorAll('[data-ori]').forEach(function (b) {
      b.onclick = function () { detailRev = b.dataset.ori === 'rev'; renderDetail(id); };
    });
    const study = el().querySelector('#c-study');
    if (study) study.onclick = function () {
      const s = Tarot.selectCardWords(card.id, Tarot.srsCtx(Store));
      if (!s.wordIds.length) return UI.toast(s.note || '今天没有可学的词');
      const isNew = {};
      s.isNewIds.forEach(function (wid) { isNew[wid] = true; });
      Session.run({ mode: 'mixed', ids: s.wordIds, title: '修习 · ' + card.name, isNew: isNew, retHash: '#/deck/' + card.id });
    };
  }

  window.VIEWS.deck = {
    render: function (param) {
      if (param) renderDetail(param);
      else { detailCard = null; renderIndex(); }
    }
  };
})();
