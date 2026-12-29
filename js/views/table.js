/* ============================================================
 * 单词神殿 · 牌桌(首页)
 * 每天固定抽满「每日运势 · 五牌阵」:
 * 洗牌 → 切牌 → 扇面选 5 张 → 落牌 → 逐张翻开 → 解读推导图 → 修习
 * 抽牌由 js/tarot.js 计算;这里只负责流程、动画、推导展示与显示。
 * ============================================================ */
(function () {
  'use strict';
  window.VIEWS = window.VIEWS || {};

  function el() { return document.getElementById('view-table'); }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function wait(ms, fn) { return setTimeout(fn, reduced() ? 20 : ms); }
  function activeToday() {
    const a = Store.getActiveDraw();
    if (!a) return null;
    if (a.day !== Store.today() || !TAROT.spreadById[a.spreadId]) {
      Store.clearActiveDraw();
      return null;
    }
    return a;
  }

  function deckStack(cls) {
    let s = '<div class="deck-stack ' + (cls || '') + '" id="ritual-deck" aria-hidden="true">';
    for (let i = 0; i < 5; i++) s += '<div class="deck-card" style="--d:' + i + '">' + CardUI.back() + '</div>';
    return s + '</div>';
  }

  function startSpread(spreadId) {
    if (activeToday()) return;
    const now = Date.now();
    const ritual = {
      v: 1, phase: 'shuffle', day: Tarot.dayNum(now), date: Tarot.dateStr(now), at: now,
      spreadId: spreadId, pile: Tarot.newPile(), cut: 0, fan: [], picked: [],
      cards: [], resolved: null, id: null, ai: null
    };
    Store.saveActiveDraw(ritual);
    Store.setDaily({ day: ritual.day, spreadId: spreadId, drawId: null });
    render();
  }

  /* ---------------- 空闲牌桌 ---------------- */
  function renderIdle() {
    const due = Store.dueCount();
    const remain = Store.newRemaining();
    const streak = Store.meta.streak.count || 0;
    let lit = 0;
    TAROT.cards.forEach(function (c) {
      if (Tarot.cardProgress(c.id, Store.allProg(), Store.today()).status === 'lit') lit++;
    });
    const date = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });

    el().innerHTML =
      '<div class="table-page">' +
        '<div class="table-head">' +
          '<div class="table-eyebrow">DAILY FORTUNE · ' + UI.esc(date) + '</div>' +
          '<h1 class="table-title">今日运势</h1>' +
          '<p class="table-lead">每天抽满五张牌：主题、顺风、暗流、行动、回响。<br>牌决定今天从哪五张牌读起；具体学哪些词，仍由你的复习记录决定。</p>' +
        '</div>' +
        '<div class="table-felt idle">' +
          '<div class="felt-orbit"></div>' +
          '<div class="idle-deck">' +
            '<div class="deck-count"><b>78</b><span>张牌</span></div>' +
            deckStack('') +
            '<div class="deck-caption">五张牌从 78 张里真实抽出<br>洗牌、切牌、正逆位都由随机决定</div>' +
          '</div>' +
          '<div class="daily-box">' +
            '<div class="table-eyebrow">DAILY SPREAD · 五牌阵</div>' +
            '<h2>五张牌，一条今日运势</h2>' +
            '<div class="spread-map" aria-hidden="true">' +
              '<span class="sm-slot sm-top">回响</span>' +
              '<span class="sm-slot sm-left">顺风</span>' +
              '<span class="sm-slot sm-center">今日主题</span>' +
              '<span class="sm-slot sm-right">暗流</span>' +
              '<span class="sm-slot sm-bottom">行动</span>' +
            '</div>' +
            '<p class="daily-desc">每天固定抽满五张，全部翻开后才给出解读。五张牌会一步步落成牌义、词根和今天的词；每张牌都会展开整牌词集，再圈出今日要修习的词。</p>' +
            '<button class="btn primary big" id="daily-start">' + UI.icon('tarot') + ' 抽取今日运势</button>' +
            '<p class="table-hint">一天一场五牌阵；翻开后不重抽。修习随时可做，不被抽牌限制。</p>' +
          '</div>' +
        '</div>' +
        '<div class="table-meters">' +
          '<a class="meter" data-nav="#/practice"><b>' + due + '</b><span>今日到期</span></a>' +
          '<a class="meter" data-nav="#/practice"><b>' + remain + '</b><span>可学新词</span></a>' +
          '<a class="meter" data-nav="#/almanac"><b>' + lit + '<i>/78</i></b><span>已点亮牌</span></a>' +
          '<a class="meter" data-nav="#/almanac"><b>' + streak + '</b><span>连续学习天</span></a>' +
        '</div>' +
        '<p class="table-disclaimer">' + UI.icon('info') +
          '塔罗在这里是记忆与反思的仪式，不预测成绩；学什么由你的复习记录决定，抽牌与修习全部免费。' +
        '</p>' +
      '</div>';

    const btn = el().querySelector('#daily-start');
    if (btn) btn.onclick = function () { startSpread('daily'); };
  }

  /* ---------------- 洗牌 / 切牌 / 选牌 ---------------- */
  function steps(phase) {
    const order = ['shuffle', 'cut', 'pick', 'dealt'];
    const idx = phase === 'revealed' ? 4 : order.indexOf(phase);
    const labels = ['洗牌', '切牌', '抽牌', '翻开'];
    return '<div class="ritual-steps">' + labels.map(function (t, i) {
      return '<span class="rs-step' + (i < idx ? ' done' : (i === idx ? ' now' : '')) + '">' +
        '<i>' + (i < idx ? UI.icon('check') : (i + 1)) + '</i>' + t + '</span>';
    }).join('<em></em>') + '</div>';
  }

  function renderRitual(a) {
    const sp = TAROT.spreadById[a.spreadId];
    let sub = '', stage = '', action = '';
    if (a.phase === 'shuffle') {
      sub = '先洗牌。按钮按下之后，这 78 张牌会被真正重新排列。';
      stage = '<div class="ritual-stage">' + deckStack('') + '</div>';
      action = '<button class="btn primary big" id="r-shuffle">' + UI.icon('shuffle') + ' 洗牌</button>';
    } else if (a.phase === 'cut') {
      sub = '牌序已经定下。现在切牌——切点由随机数决定。';
      stage = '<div class="ritual-stage">' + deckStack('') + '</div>';
      action = '<button class="btn primary big" id="r-cut">' + UI.icon('cut') + ' 切牌</button>';
    } else {
      sub = '从扇面点选 ' + sp.count + ' 张牌，选中的牌会浮起来；点已选的可以取消，选够后落牌。';
      const fan = a.fan.map(function (id, i) {
        const on = a.picked.indexOf(i) >= 0;
        const factor = window.innerWidth <= 640 ? 1.05 : 2.2;
        const deg = ((i - (a.fan.length - 1) / 2) * factor).toFixed(2) + 'deg';
        return '<button type="button" class="fan-card' + (on ? ' picked' : '') + '" data-fan="' + i + '" ' +
          'style="--r:' + deg + '" aria-pressed="' + (on ? 'true' : 'false') + '" ' +
          'aria-label="第 ' + (i + 1) + ' 张牌，背面' + (on ? '，已选中' : '') + '">' + CardUI.back() + '</button>';
      }).join('');
      stage = '<div class="ritual-stage fan-stage"><div class="fan">' + fan + '</div></div>';
      action = '<div class="ritual-pickbar"><span class="pick-count" id="r-count">已选 <b>' + a.picked.length + '</b> / ' + sp.count + '</span>' +
        '<button class="btn primary big" id="r-deal"' + (a.picked.length === sp.count ? '' : ' disabled') + '>' +
        UI.icon('layers') + ' 落牌</button></div>';
    }

    el().innerHTML =
      '<div class="ritual-page">' +
        '<div class="ritual-top">' +
          '<button class="btn ghost r-leave">' + UI.icon('arrow-left') + '</button>' +
          '<div><div class="table-eyebrow">' + UI.esc(a.date) + '</div><h2>' + UI.esc(sp.name) + '</h2></div>' +
        '</div>' +
        steps(a.phase) +
        '<div class="table-felt ritual">' +
          '<p class="ritual-sub" aria-live="polite">' + UI.esc(sub) + '</p>' +
          stage +
          '<div class="ritual-actions">' + action + '</div>' +
          '<p class="table-hint">洗牌、切牌和选牌的状态会保存；刷新不会重来。</p>' +
        '</div>' +
      '</div>';

    bindRitual(a, sp);
  }

  function bindRitual(a, sp) {
    const root = el();
    const sh = root.querySelector('#r-shuffle');
    if (sh) sh.onclick = function () {
      sh.disabled = true;
      a.pile = Tarot.shuffle(a.pile);
      a.phase = 'cut';
      Store.saveActiveDraw(a);
      const deck = root.querySelector('#ritual-deck');
      if (deck) deck.classList.add('is-shuffling');
      wait(700, render);
    };
    const cu = root.querySelector('#r-cut');
    if (cu) cu.onclick = function () {
      cu.disabled = true;
      const r = Tarot.cutPile(a.pile);
      a.pile = r.pile; a.cut = r.cut;
      a.phase = 'pick';
      a.fan = Tarot.fan(a.pile, a.spreadId);
      a.picked = [];
      Store.saveActiveDraw(a);
      const deck = root.querySelector('#ritual-deck');
      if (deck) deck.classList.add('is-cutting');
      wait(650, render);
    };
    root.querySelectorAll('.fan-card').forEach(function (b) {
      b.onclick = function () {
        const i = +b.dataset.fan;
        const at = a.picked.indexOf(i);
        if (at >= 0) a.picked.splice(at, 1);
        else if (a.picked.length >= sp.count) return;
        else a.picked.push(i);
        Store.saveActiveDraw(a);
        b.classList.toggle('picked', at < 0);
        b.setAttribute('aria-pressed', at < 0 ? 'true' : 'false');
        b.setAttribute('aria-label', '第 ' + (i + 1) + ' 张牌，背面' + (at < 0 ? '，已选中' : ''));
        const cnt = root.querySelector('#r-count');
        if (cnt) cnt.innerHTML = '已选 <b>' + a.picked.length + '</b> / ' + sp.count;
        const deal = root.querySelector('#r-deal');
        if (deal) deal.disabled = a.picked.length !== sp.count;
      };
    });
    const deal = root.querySelector('#r-deal');
    if (deal) deal.onclick = function () {
      if (a.picked.length !== sp.count) return;
      deal.disabled = true;
      const draw = Tarot.createDraw({
        spreadId: a.spreadId, pile: a.pile, cut: a.cut, fan: a.fan, pickedIndices: a.picked
      });
      draw.phase = 'dealt';
      draw.resolved = Tarot.resolveDraw(draw, Tarot.srsCtx(Store));
      Store.saveActiveDraw(draw);
      Store.setDaily({ day: draw.day, spreadId: draw.spreadId, drawId: draw.id });
      render();
    };
    const leave = root.querySelector('.r-leave');
    if (leave) leave.onclick = function () {
      UI.confirmModal('暂时离开牌桌？', '这一场每日运势已经开始了。回来后可以接着洗牌/切牌/选牌，但今天不会再换一场。', function () {
        Router.go('#/table');
      });
    };
  }

  /* ---------------- 已落牌 / 已翻开 ---------------- */
  function allFlipped(a) {
    return !!(a.cards && a.cards.length && a.cards.every(function (c) { return c.flipped; }));
  }

  function ensureRevealed(a) {
    if (!allFlipped(a)) return false;
    if (a.phase === 'revealed') return false;
    a.phase = 'revealed';
    a.status = 'revealed';
    a.revealedAt = Date.now();
    Store.saveActiveDraw(a);
    Store.addJournalEntry(JSON.parse(JSON.stringify(a)));
    return true;
  }

  function cardTile(a, i) {
    const c = a.cards[i];
    const card = TAROT.cardById[c.cardId];
    const flipped = !!c.flipped;
    const label = flipped
      ? '第 ' + (i + 1) + ' 张，' + c.label + '：' + card.name + '，' + CardUI.orientLabel(c.reversed)
      : '第 ' + (i + 1) + ' 张，' + c.label + '：背面，点击翻开';
    return '<div class="draw-slot slot-' + UI.esc(c.slot || '') + (flipped ? ' is-flipped' : '') + '">' +
      '<span class="slot-label"><b>' + UI.esc(c.label) + '</b>' + UI.esc(c.prompt) + '</span>' +
      '<button type="button" class="draw-card' + (flipped ? ' flipped' : '') + '" data-idx="' + i + '" aria-label="' + UI.esc(label) + '">' +
        '<span class="draw-card-inner">' +
          '<span class="dc-face dc-back">' + CardUI.back() + '</span>' +
          '<span class="dc-face dc-front">' + CardUI.face(card, { reversed: c.reversed, eager: true }) + '</span>' +
        '</span>' +
      '</button>' +
      '<span class="slot-pos">' + (flipped ? UI.esc(c.reversed ? '逆位' : '正位') : '待翻开') + '</span>' +
      '</div>';
  }

  function eligiblePlan(a) {
    const out = { ids: [], isNew: {} };
    const res = a.resolved;
    if (!res) return out;
    let quota = Store.newRemaining();
    const today = Store.today();
    res.sessionIds.forEach(function (id) {
      const p = Store.prog(id);
      if (!p) {
        if (quota > 0) { out.ids.push(id); out.isNew[id] = true; quota--; }
      } else if (p.due <= today) {
        out.ids.push(id);
      }
    });
    return out;
  }

  function synthesis(a) {
    const res = a.resolved || { sessionIds: [], newIds: [] };
    const bits = a.cards.map(function (c) {
      const card = TAROT.cardById[c.cardId];
      const side = CardUI.reading(card, c.reversed);
      const kw = (side.keywords || []).slice(0, 2).join(' · ');
      return '「' + c.label + '」' + card.name + CardUI.orientLabel(c.reversed) + (kw ? '（' + kw + '）' : '');
    });
    const n = res.sessionIds.length, nw = res.newIds.length;
    const tail = n
      ? '五张牌一共落到 ' + n + ' 个词上' + (nw ? '，其中 ' + nw + ' 个新词' : '') + '；下面是五张牌的牌面图注——牌义原文里的单词都嵌在句子里，高亮的是今天圈出的词。'
      : '这一场没有可进入本轮修习的词；仍可以读五张牌的图注，或去修习页处理到期的词。';
    return '今天的五张牌依次是：' + bits.join('；') + '。' + tail;
  }

  const PIN_POS = [[50, 18], [22, 40], [78, 40], [30, 70], [72, 72], [50, 54]];

  function splitSentences(text) {
    return (String(text || '').match(/[^。]+。?/g) || [String(text || '')]).map(function (s) {
      return s.trim();
    }).filter(Boolean);
  }

  /* 把图注句子里的 [[word]] 渲染成嵌在句子里的可点单词:
     金色 = 本牌词;金底 = 今日圈选;绿底 = 今日圈选的新词。 */
  function annotateSentence(sentence, chosenIds, newIds) {
    let html = UI.esc(sentence);
    return html.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]*))?\]\]/g, function (m, id, disp) {
      const w = VOCAB.words[id];
      if (!w) return UI.esc(disp || id);
      const chosen = chosenIds.indexOf(id) >= 0;
      const isNew = chosen && newIds.indexOf(id) >= 0;
      return '<button class="ann-word word-link' + (chosen ? ' chosen' : '') + (isNew ? ' is-new' : '') +
        '" data-word="' + id + '" title="' + (chosen ? '今日圈选' : '本牌词') + '">' +
        UI.esc(disp || w.w) + '</button>';
    });
  }

  function plateRow(a, i) {
    const c = a.cards[i];
    const card = TAROT.cardById[c.cardId];
    const p = (a.resolved && a.resolved.positions[i]) || { wordIds: [], isNewIds: [], note: '' };
    const side = CardUI.reading(card, c.reversed);
    const sentences = splitSentences(card.reading);
    const notes = sentences.map(function (s, idx) {
      const pos = PIN_POS[idx] || PIN_POS[PIN_POS.length - 1];
      return '<div class="plate-note">' +
        '<span class="note-num" style="--pin-x:' + pos[0] + ';--pin-y:' + pos[1] + '">' + (idx + 1) + '</span>' +
        '<p>' + annotateSentence(s, p.wordIds, p.isNewIds) + '</p></div>';
    }).join('');
    const pins = sentences.map(function (s, idx) {
      const pos = PIN_POS[idx] || PIN_POS[PIN_POS.length - 1];
      return '<span class="pin" aria-hidden="true" style="left:' + pos[0] + '%;top:' + pos[1] + '%">' + (idx + 1) + '</span>';
    }).join('');
    const tally = p.wordIds.length
      ? '今日圈出 <b>' + p.wordIds.length + '</b> 词' + (p.isNewIds.length ? ' · 新词 ' + p.isNewIds.length : '')
      : UI.esc(p.note || '这一位今天没有圈出词');

    return '<article class="plate-row" data-pos="' + i + '">' +
      '<div class="plate-pos">' +
        '<span class="dp-index">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<b>' + UI.esc(c.label) + '</b><span>' + UI.esc(c.prompt) + '</span>' +
      '</div>' +
      '<div class="plate">' +
        '<div class="plate-art">' +
          '<div class="plate-frame">' + CardUI.face(card, { reversed: c.reversed, eager: true }) + pins + '</div>' +
          '<span class="plate-orient">' + CardUI.orientLabel(c.reversed) + '</span>' +
        '</div>' +
        '<div class="plate-notes">' +
          '<div class="plate-notes-head">' +
            '<div class="pnh-title"><b>' + UI.esc(card.name) + '</b>' +
              '<span class="ori ' + (c.reversed ? 'rev' : 'up') + '">' + CardUI.orientLabel(c.reversed) + '</span>' +
              '<small>' + UI.esc(card.nameEn) + '</small></div>' +
            '<span class="pnh-tally' + (p.wordIds.length ? '' : ' empty') + '">' + tally + '</span>' +
          '</div>' +
          '<div class="kw-row">' + (side.keywords || []).map(function (k) { return '<span class="kw">' + UI.esc(k) + '</span>'; }).join('') + '</div>' +
          '<div class="note-list">' + notes + '</div>' +
          '<p class="plate-foot">本牌 ' + card.wordIds.length + ' 个词都在这段图注里：嵌在句中的金色词可点；金底 / 绿底是今天圈进本轮修习的词。</p>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function readingPanel(a) {
    const res = a.resolved;
    if (!res) return '';
    const plan = eligiblePlan(a);
    const cta = plan.ids.length
      ? '<button class="btn primary big" id="r-study">' + UI.icon('bolt') + ' 开始修习 · ' + plan.ids.length + ' 词</button>'
      : '<div class="reading-done">' + UI.icon('check') + ' 这一轮的词已经修习过，或今日新词额度已用完。</div>';

    return '<section class="reading-panel">' +
      '<div class="reading-head"><div><div class="table-eyebrow">FROM CARD TO WORD</div><h2>今日运势解读</h2></div>' +
      '<span class="reading-date">' + UI.esc(a.date) + '</span></div>' +
      '<p class="synthesis">' + UI.esc(synthesis(a)) + '</p>' +
      '<div class="derive-process" aria-label="解读推导过程">' +
        '<span>抽牌</span><em></em><span>定正逆位</span><em></em><span>看牌面</span><em></em><span>读图注</span><em></em><span>点亮今日词</span>' +
      '</div>' +
      '<div class="plates">' + a.cards.map(function (c, i) { return plateRow(a, i); }).join('') + '</div>' +
      '<div class="reading-cta">' + cta +
      '<button class="btn ghost" data-nav="#/deck">' + UI.icon('deck') + ' 去牌库看这些牌</button></div>' +
      '<p class="reading-tail">今日运势已完成。明天会开启新一场五牌阵；修习页随时可以做到期复习和自由练习。</p>' +
      '</section>';
  }

  function bindSpread(a) {
    const root = el();
    const all = root.querySelector('#r-flipall');
    if (all) all.onclick = function () {
      const todo = [];
      a.cards.forEach(function (c, i) { if (!c.flipped) { c.flipped = true; todo.push(i); } });
      Store.saveActiveDraw(a);
      todo.forEach(function (i, k) {
        setTimeout(function () {
          const tile = root.querySelector('.draw-card[data-idx="' + i + '"]');
          if (tile) {
            tile.classList.add('flipped');
            const slot = tile.closest('.draw-slot');
            if (slot) {
              slot.classList.add('is-flipped');
              const pos = slot.querySelector('.slot-pos');
              if (pos) pos.textContent = a.cards[i].reversed ? '逆位' : '正位';
            }
          }
        }, reduced() ? 0 : k * 130);
      });
      wait(todo.length * 130 + 500, function () {
        ensureRevealed(a);
        render();
      });
    };
    root.querySelectorAll('.draw-card').forEach(function (b) {
      b.onclick = function () {
        const i = +b.dataset.idx;
        if (a.cards[i].flipped) return;
        a.cards[i].flipped = true;
        Store.saveActiveDraw(a);
        b.classList.add('flipped');
        const c = a.cards[i], card = TAROT.cardById[c.cardId];
        b.setAttribute('aria-label', '第 ' + (i + 1) + ' 张，' + c.label + '：' + card.name + '，' + CardUI.orientLabel(c.reversed));
        const slot = b.closest('.draw-slot');
        if (slot) {
          slot.classList.add('is-flipped');
          const pos = slot.querySelector('.slot-pos');
          if (pos) pos.textContent = c.reversed ? '逆位' : '正位';
        }
        if (allFlipped(a)) wait(600, function () { ensureRevealed(a); render(); });
      };
    });
    const study = root.querySelector('#r-study');
    if (study) study.onclick = function () {
      const plan = eligiblePlan(a);
      if (!plan.ids.length) return UI.toast('现在没有可修习的词');
      const sp = TAROT.spreadById[a.spreadId];
      Session.run({
        mode: 'mixed', ids: plan.ids, isNew: plan.isNew,
        title: '运势修习 · ' + sp.name, retHash: '#/table'
      });
    };
  }

  function renderSpread(a) {
    if (!a.resolved) {
      a.resolved = Tarot.resolveDraw(a, Tarot.srsCtx(Store));
      Store.saveActiveDraw(a);
    }
    const sp = TAROT.spreadById[a.spreadId];
    const revealed = a.phase === 'revealed' || allFlipped(a);
    const n = a.cards.length;
    el().innerHTML =
      '<div class="spread-page">' +
        '<div class="spread-top">' +
          '<div><div class="table-eyebrow">' + UI.esc(a.date) + '</div><h2>' + UI.esc(sp.name) + '</h2></div>' +
          '<span class="spread-tag">' + (revealed ? '已翻开 · 不重抽' : '牌已落位 · 点击翻开') + '</span>' +
        '</div>' +
        '<div class="table-felt spread' + (revealed ? ' revealed' : '') + '">' +
          '<div class="spread-board n-' + n + '">' + a.cards.map(function (c, i) { return cardTile(a, i); }).join('') + '</div>' +
          (revealed ? '' : '<div class="spread-actions"><button class="btn primary big" id="r-flipall">' + UI.icon('flip') +
            ' 翻开全部 ' + n + ' 张</button><span class="table-hint">或者逐张点开，一张一张看</span></div>') +
        '</div>' +
        (revealed ? readingPanel(a) : '') +
        (revealed ? '' : '<p class="table-disclaimer">' + UI.icon('info') + '五张全部翻开后才会给出解读；翻开后不会重抽，刷新会恢复这一局。</p>') +
      '</div>';
    bindSpread(a);
  }

  function render() {
    let a = activeToday();
    if (!a) return renderIdle();
    if (a.phase === 'shuffle' || a.phase === 'cut' || a.phase === 'pick') return renderRitual(a);
    if (a.phase !== 'dealt' && a.phase !== 'revealed') return renderIdle();
    ensureRevealed(a);
    renderSpread(a);
  }

  window.VIEWS.table = { render: function () { render(); } };
})();
