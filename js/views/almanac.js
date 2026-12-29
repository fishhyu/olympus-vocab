/* ============================================================
 * 单词神殿 · 星历
 * 学习统计 / 牌面点亮进度 / 牌阵记录(只存本机)
 * ============================================================ */
(function () {
  'use strict';
  window.VIEWS = window.VIEWS || {};

  function el() { return document.getElementById('view-almanac'); }

  function groupProgress(cards, prog) {
    let mastered = 0, total = 0, lit = 0;
    cards.forEach(function (c) {
      total += c.wordIds.length;
      let all = true;
      c.wordIds.forEach(function (id) {
        const p = prog[id];
        if (!p) { all = false; return; }
        if (p.L >= 5) mastered++; else all = false;
      });
      if (all && c.wordIds.length) lit++;
    });
    return { mastered: mastered, total: total, lit: lit, cards: cards.length };
  }

  function wordsChips(ids) {
    if (!ids || !ids.length) return '<span class="jm-none">无</span>';
    return ids.map(function (id) {
      const w = VOCAB.words[id];
      return w ? '<button class="word-chip word-link" data-word="' + id + '">' + UI.esc(w.w) + '</button>' : '';
    }).join('');
  }

  function journalHTML() {
    const list = Store.getJournal();
    if (!list.length) {
      return '<div class="empty-box almanac-empty">' + UI.icon('tarot') +
        '<div style="margin-top:8px">还没有牌阵记录。去牌桌抽今天的第一场牌。</div>' +
        '<div style="margin-top:14px"><button class="btn primary" data-nav="#/table">' + UI.icon('tarot') + ' 去牌桌</button></div></div>';
    }
    return list.map(function (d) {
      const sp = TAROT.spreadById[d.spreadId];
      const res = d.resolved;
      let body = '';
      if (res && res.positions && d.cards) {
        body = '<div class="jm-positions">' + d.cards.map(function (c, i) {
          const card = TAROT.cardById[c.cardId];
          const p = res.positions[i];
          if (!card || !p) return '';
          let line = '<div class="jm-pos"><div class="jm-pos-head"><b>' + UI.esc(c.label) + '</b>' +
            '<span>' + UI.esc(card.name) + ' · ' + CardUI.orientLabel(c.reversed) + '</span></div>';
          if (p.mode === 'study') line += '<div class="jm-words">' + wordsChips(p.wordIds) + '</div>';
          else if (p.mode === 'preview') line += '<div class="jm-words preview">' + wordsChips(p.previewIds) + '</div>';
          else line += '<div class="jm-none">' + UI.esc(p.note || '这一位没有词') + '</div>';
          return line + '</div>';
        }).join('') + '</div>';
      }
      const names = (d.cards || []).map(function (c) {
        const card = TAROT.cardById[c.cardId];
        return card ? card.name + (c.reversed ? '逆' : '正') : '';
      }).filter(Boolean).join(' · ');
      const count = (d.cards || []).length;
      return '<details class="journal-item">' +
        '<summary><span class="jm-date">' + UI.esc(d.date || '') + '</span>' +
        '<span class="jm-title">' + UI.esc(sp ? sp.name : '牌阵') + '</span>' +
        '<span class="jm-cards">' + UI.esc(names) + '</span>' +
        '<span class="jm-count">' + count + ' 张</span></summary>' +
        body + '</details>';
    }).join('');
  }

  function render() {
    const s = Store.stats();
    const meta = Store.meta;
    const streak = meta.streak.count || 0;
    const prog = Store.allProg();

    let heat = '';
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const h = meta.history[key];
      const n = h ? h.total : 0;
      const lv = n === 0 ? '' : (n < 8 ? 'l1' : (n < 20 ? 'l2' : 'l3'));
      heat += '<span class="heat-cell ' + lv + (i === 0 ? ' today' : '') + '" title="' + key + ' 答 ' + n + ' 题"></span>';
    }

    const groups = [
      { name: '大阿卡纳', cards: TAROT.cards.filter(function (c) { return c.arcana === 'major'; }) },
      { name: '权杖', cards: TAROT.cards.filter(function (c) { return c.suit === 'wands'; }) },
      { name: '圣杯', cards: TAROT.cards.filter(function (c) { return c.suit === 'cups'; }) },
      { name: '宝剑', cards: TAROT.cards.filter(function (c) { return c.suit === 'swords'; }) },
      { name: '星币', cards: TAROT.cards.filter(function (c) { return c.suit === 'pentacles'; }) }
    ].map(function (g) { return Object.assign({}, g, groupProgress(g.cards, prog)); });
    const litAll = groups.reduce(function (n, g) { return n + g.lit; }, 0);
    const distTotal = Math.max(1, s.okSum + s.lapsSum + s.failSum);

    el().innerHTML =
      '<div class="almanac-page">' +
        '<div class="deck-head">' +
          '<div class="table-eyebrow">ALMANAC · 本机记录</div>' +
          '<h1>星历</h1>' +
          '<p class="deck-lead">真实的复习记录，点亮真实的牌面。没有抽卡概率，也没有付费。</p>' +
        '</div>' +

        '<div class="stat-big">' +
          '<div class="stat-cell frame"><b>' + s.mastered + '<i>/' + s.total + '</i></b><span>已掌握词汇</span></div>' +
          '<div class="stat-cell frame"><b>' + litAll + '<i>/78</i></b><span>已点亮牌面</span></div>' +
          '<div class="stat-cell frame"><b>' + s.learning + '</b><span>学习中</span></div>' +
          '<div class="stat-cell frame"><b>' + streak + '</b><span>连续学习天</span></div>' +
        '</div>' +

        '<div class="almanac-cols">' +
          '<div class="panel">' +
            '<div class="panel-title">' + UI.icon('tarot') + '牌面进度 <span class="panel-sub">全部词达到 L5 即点亮</span></div>' +
            groups.map(function (g) {
              const pct = g.total ? Math.round(g.mastered / g.total * 100) : 0;
              return '<div class="group-row">' +
                '<div class="gr-head"><b>' + g.name + '</b><span>' + g.lit + ' / ' + g.cards + ' 张点亮 · ' + g.mastered + ' / ' + g.total + ' 词</span></div>' +
                '<div class="gr-bar"><i style="width:' + pct + '%"></i></div>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div class="panel">' +
            '<div class="panel-title">' + UI.icon('flame') + '最近 30 天</div>' +
            '<div class="heat-row">' + heat + '</div>' +
            '<div class="almanac-mini">' +
              '<span><i class="mini-dot ok"></i>认识 ' + s.okSum + '</span>' +
              '<span><i class="mini-dot fuzzy"></i>模糊 ' + s.lapsSum + '</span>' +
              '<span><i class="mini-dot fail"></i>不认识 ' + s.failSum + '</span>' +
            '</div>' +
            '<div class="almanac-dist">' +
              '<div class="dist-row ok"><span class="dr-label">认识</span><div class="dr-bar"><i style="width:' + (s.okSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.okSum + '</span></div>' +
              '<div class="dist-row fuzzy"><span class="dr-label">模糊</span><div class="dr-bar"><i style="width:' + (s.lapsSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.lapsSum + '</span></div>' +
              '<div class="dist-row fail"><span class="dr-label">不认识</span><div class="dr-bar"><i style="width:' + (s.failSum / distTotal * 100) + '%"></i></div><span class="dr-num">' + s.failSum + '</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="panel journal-panel">' +
          '<div class="panel-title">' + UI.icon('layers') + '牌阵记录 <span class="panel-sub">只保存在这台设备，随备份导出</span></div>' +
          journalHTML() +
        '</div>' +
      '</div>';
  }

  window.VIEWS.almanac = { render: render };
})();
