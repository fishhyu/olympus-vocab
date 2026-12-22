/* ============================================================
 * 单词神殿 · 故事列表 + 故事阅读页
 * ============================================================ */
(function () {
  'use strict';
  const ORIGIN_ORDER = ['greek', 'roman', 'aesop', 'bible', 'norse'];
  const ORIGIN_ICON = { greek: 'column', roman: 'helmet', aesop: 'owl', bible: 'moon', norse: 'bolt' };

  window.VIEWS = window.VIEWS || {};
  window.VIEWS.stories = {
    render: function () {
      const el = document.getElementById('view-stories');
      let html = '<div class="hero"><h1 class="hero-title">' + UI.icon('book') + '词源故事馆</h1>' +
        '<div class="hero-sub">一个故事,串起一族单词</div></div>';
      ORIGIN_ORDER.forEach(function (origin) {
        const list = VOCAB.stories.filter(function (s) { return s.origin === origin; });
        if (!list.length) return;
        html += '<div class="origin-head">' + UI.icon(ORIGIN_ICON[origin]) +
          UI.esc(UI.ORIGIN_LABEL[origin]) + '<small>' + list.length + ' 个故事</small><span class="oh-line"></span></div>' +
          '<div class="story-grid">';
        list.forEach(function (s) {
          const mastered = s.wordIds.filter(function (id) { return Store.statusOf(id) === 'mastered'; }).length;
          const pct = s.wordIds.length ? Math.round(mastered / s.wordIds.length * 100) : 0;
          html += '<button class="story-card frame" data-story="' + s.id + '">' +
            '<span class="sc-top">' + UI.icon(s.icon || 'column', 'sc-icon') +
            '<span class="sc-title">' + UI.esc(s.title) + '</span>' +
            (Store.isRead(s.id) ? UI.icon('star', 'sc-read') : '') + '</span>' +
            '<span class="sc-summary">' + UI.esc(s.summary) + '</span>' +
            '<span class="sc-foot"><span class="sc-era">' + UI.esc(s.era) + '</span>' +
            '<span class="sc-bar"><i style="width:' + pct + '%"></i></span>' +
            '<span>' + mastered + '/' + s.wordIds.length + '</span></span>' +
            '</button>';
        });
        html += '</div>';
      });
      el.innerHTML = html;
      el.querySelectorAll('[data-story]').forEach(function (b) {
        b.onclick = function () { Router.go('#/story/' + b.dataset.story); };
      });
    }
  };

  window.VIEWS.story = {
    render: function (id) {
      const el = document.getElementById('view-story');
      const s = VOCAB.storyById[id];
      if (!s) { Router.home(); return; }
      Store.markRead(id);

      const mastered = s.wordIds.filter(function (x) { return Store.statusOf(x) === 'mastered'; }).length;
      const unmastered = s.wordIds.filter(function (x) { return Store.statusOf(x) !== 'mastered'; });
      const untouched = s.wordIds.filter(function (x) { return !Store.prog(x); });

      let html =
        '<div style="margin-bottom:10px"><button class="btn ghost" data-nav="#/stories">' + UI.icon('arrow-left') + ' 故事馆</button></div>' +
        '<div class="story-head">' +
        '<div class="sh-era">' + UI.esc(s.era === UI.ORIGIN_LABEL[s.origin] ? s.era : (UI.ORIGIN_LABEL[s.origin] || '') + ' · ' + s.era) + '</div>' +
        '<div class="sh-icon">' + UI.icon(s.icon || 'column') + '</div>' +
        '<h1>' + UI.esc(s.title) + '</h1>' +
        '</div>' +
        '<div class="frame"><div class="meander" style="border-radius:10px 10px 0 0"></div>' +
        '<div class="story-text">' + UI.renderStoryText(s.text) + '</div>' +
        (s.moral ? '<div class="story-moral">' + UI.icon('info') + ' 寓意:' + UI.esc(s.moral) + '</div>' : '') +
        '<div class="meander" style="border-radius:0 0 10px 10px"></div></div>' +
        '<div class="family-zone"><h4>本族单词(' + s.wordIds.length + ' 个 · 已掌握 ' + mastered + ')点击可查看详情</h4>' +
        '<div class="chip-row">' +
        s.wordIds.map(function (wid) {
          const st = Store.statusOf(wid);
          return '<button class="chip st-' + st + '" data-word="' + wid + '">' + UI.esc(VOCAB.words[wid].w) + '</button>';
        }).join('') +
        '</div>' +
        '<div class="story-cta">' +
        (unmastered.length
          ? '<button class="btn primary big" id="learn-family">' + UI.icon('bolt') +
            (untouched.length === s.wordIds.length ? '开始学习本族 ' : '继续学习本族 ') + unmastered.length + ' 词</button>'
          : '<button class="btn big" id="review-family">' + UI.icon('refresh') + ' 本族已掌握,复习一遍</button>') +
        '</div></div>';

      el.innerHTML = html;
      el.querySelectorAll('.chip').forEach(function (c) {
        c.onclick = function () { UI.showWordPop(c.dataset.word, c); };
      });
      const btn = el.querySelector('#learn-family') || el.querySelector('#review-family');
      if (btn) {
        btn.onclick = function () {
          if (unmastered.length) {
            const isNew = {};
            untouched.forEach(function (wid) { isNew[wid] = true; });
            Session.run({ mode: 'cards', ids: unmastered, title: s.title, isNew: isNew });
          } else {
            Session.run({ mode: 'quiz', ids: s.wordIds.slice(), title: s.title + ' · 复习' });
          }
        };
      }
    }
  };
})();
