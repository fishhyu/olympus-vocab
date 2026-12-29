/* ============================================================
 * 单词神殿 · 通用 UI:图标、toast、弹词卡、词池选择、确认框
 * ============================================================ */
window.UI = (function () {
  'use strict';

  function icon(name, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '"><use href="#i-' + name + '"/></svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg, ms) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2200);
  }

  /* ---------- 学习状态 ---------- */
  function statusOf(id) { return Store.statusOf(id); }
  function linkClass(id) {
    const s = statusOf(id);
    return s === 'mastered' ? 'word-link mastered' : (s === 'learning' ? 'word-link known' : 'word-link');
  }

  /* 牌义正文渲染:转义 → [[id]] / [[id|显示]] 替换为生词按钮 */
  function renderCardText(text) {
    let html = esc(text);
    html = html.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]*))?\]\]/g, function (m, id, disp) {
      const w = VOCAB.words[id];
      if (!w) return esc(disp || id);
      return '<button class="' + linkClass(id) + '" data-word="' + id + '">' + esc(disp || w.w) + '</button>';
    });
    return html;
  }

  /* ---------- 弹词卡 ---------- */
  let popEl = null;
  function closeWordPop() {
    if (popEl) { popEl.remove(); popEl = null; }
  }

  function showWordPop(id, anchor) {
    closeWordPop();
    const w = VOCAB.words[id];
    if (!w) return;
    const known = statusOf(id) !== 'new';
    const st = Store.prog(id);
    const stTxt = !st ? '未学' : (st.L >= 5 ? '已掌握' : '学习中');
    popEl = document.createElement('div');
    popEl.className = 'word-pop';
    popEl.innerHTML =
      '<div class="wp-top"><span class="wp-word">' + esc(w.w) + '</span>' +
      '<span class="wp-ipa">' + esc(w.ipa || '') + '</span>' +
      '<button class="btn ghost wp-close">' + icon('cross') + '</button></div>' +
      '<div class="wp-mean"><b>' + esc(w.pos || '') + '</b>' + esc(w.mean) + '</div>' +
      (w.etym ? '<div class="wp-etym">' + esc(w.etym) + '</div>' : '') +
      (w.ex ? '<div class="wp-ex"><span class="en">' + esc(w.ex) + '</span><br>' + esc(w.exZh || '') + '</div>' : '') +
      '<div class="wp-actions">' +
      '<button class="btn wp-say">' + icon('volume') + '发音</button>' +
      '<button class="btn ghost wp-go">' + icon('cards') + '看牌</button>' +
      '<button class="btn primary wp-add">' + icon(known ? 'check' : 'star') + (known ? '学习中 · ' + stTxt : '加入学习') + '</button>' +
      '</div>';
    document.body.appendChild(popEl);
    // 定位:锚点下方,视口内钳制
    const r = anchor.getBoundingClientRect();
    const pw = popEl.offsetWidth, ph = popEl.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
    let y = r.bottom + 8;
    if (y + ph > window.innerHeight - 8) y = Math.max(8, r.top - ph - 8);
    popEl.style.left = x + 'px';
    popEl.style.top = y + 'px';

    popEl.querySelector('.wp-close').onclick = closeWordPop;
    popEl.querySelector('.wp-say').onclick = function () { Speech.speak(w.w); };
    popEl.querySelector('.wp-go').onclick = function () {
      closeWordPop(); Router.go('#/deck/' + w.cardId);
    };
    popEl.querySelector('.wp-add').onclick = function () {
      if (!Store.prog(id) && Store.enroll(id)) toast('已加入今日复习队列: ' + w.w);
      else toast(w.w + ' 已在队列中,明天 ' + dueHint(id));
      closeWordPop();
    };
  }
  function dueHint(id) {
    const p = Store.prog(id);
    if (!p) return '';
    const d = p.due - Store.today();
    return d <= 0 ? '今天该复习了' : d + ' 天后复习';
  }
  document.addEventListener('click', function (e) {
    if (popEl && !e.target.closest('.word-pop') && !e.target.closest('.word-link')) closeWordPop();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeWordPop();
  });

  /* ---------- 弹窗 ---------- */
  function modal(html) {
    closeModal();
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = '<div class="modal">' + html + '</div>';
    mask.addEventListener('click', function (e) { if (e.target === mask) closeModal(); });
    document.body.appendChild(mask);
    return mask;
  }
  function closeModal() {
    const m = document.querySelector('.modal-mask');
    if (m) m.remove();
  }
  function confirmModal(title, msg, onYes) {
    const m = modal(
      '<h3>' + esc(title) + '</h3><div class="modal-sub">' + esc(msg) + '</div>' +
      '<div class="modal-actions"><button class="btn ghost m-no">取消</button>' +
      '<button class="btn danger m-yes">确定</button></div>');
    m.querySelector('.m-no').onclick = closeModal;
    m.querySelector('.m-yes').onclick = function () { closeModal(); onYes(); };
  }

  /* ---------- 词池选择(自由练习入口) ---------- */
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pickPool(mode, label) {
    const allIds = Object.keys(VOCAB.words);
    const recent = Object.keys(Store.allProg())
      .sort(function (a, b) { return (Store.prog(b).first || 0) - (Store.prog(a).first || 0); })
      .slice(0, 20);
    const dueIds = Store.dueList().slice(0, 20);

    const cardBtn = function (c) {
      const mastered = c.wordIds.filter(function (id) { return statusOf(id) === 'mastered'; }).length;
      return '<button class="pool-item" data-card="' + c.id + '"><b>' + esc(c.name) + '</b>' +
        '<span>' + c.wordIds.length + ' 词 · 已掌握 ' + mastered + '</span></button>';
    };
    let grid = '<div class="pool-group-title">大阿卡纳</div><div class="pool-grid">' +
      TAROT.cards.filter(function (c) { return c.arcana === 'major'; }).map(cardBtn).join('') + '</div>';
    TAROT.suitOrder.forEach(function (suit) {
      grid += '<div class="pool-group-title">' + TAROT.suitName[suit] + '</div><div class="pool-grid">' +
        TAROT.cards.filter(function (c) { return c.suit === suit; }).map(cardBtn).join('') + '</div>';
    });

    const m = modal('<h3>选择一张牌</h3><div class="modal-sub">「' + esc(label) + '」模式 · 从哪张牌开始</div>' +
      '<div class="pool-quick">' +
      '<button class="btn pq-due">' + icon('refresh') + ' 到期词 (' + dueIds.length + ')</button>' +
      '<button class="btn pq-recent">' + icon('replay') + ' 最近学的 20 词</button>' +
      '<button class="btn pq-rand">' + icon('bolt') + ' 随机 20 词</button>' +
      '</div>' + grid);
    const launch = function (ids, title) {
      if (!ids.length) return toast('这里暂时没有可练的词');
      closeModal(); Session.run({ mode: mode, ids: ids, title: title });
    };
    m.querySelector('.pq-due').onclick = function () {
      if (!dueIds.length) return toast('当前没有到期词');
      launch(dueIds, '到期词 · ' + label);
    };
    m.querySelector('.pq-recent').onclick = function () {
      if (!recent.length) return toast('还没有学习记录');
      launch(recent, '最近学的 20 词 · ' + label);
    };
    m.querySelector('.pq-rand').onclick = function () {
      launch(shuffle(allIds.slice()).slice(0, 20), '随机 20 词 · ' + label);
    };
    m.querySelectorAll('.pool-item').forEach(function (b) {
      b.onclick = function () {
        const c = TAROT.cardById[b.dataset.card];
        if (!c) return;
        launch(c.wordIds.slice(), c.name + ' · ' + label);
      };
    });
  }

  return {
    icon: icon, esc: esc, toast: toast,
    renderCardText: renderCardText, renderStoryText: renderCardText,
    showWordPop: showWordPop, closeWordPop: closeWordPop,
    modal: modal, closeModal: closeModal, confirmModal: confirmModal,
    pickPool: pickPool, shuffle: shuffle
  };
})();
