/* ============================================================
 * 单词神殿 · 学习会话引擎
 * 三种题型:cards(翻转卡片)/ quiz(四选一)/ spell(拼写听写)
 * 复习混合模式:按词的等级自动分配题型;fail 的词当天队尾重现
 * ============================================================ */
window.Session = (function () {
  'use strict';
  let st = null; // {title, retHash, items, idx, counts, isNew, active}

  const $body = function () { return document.getElementById('view-session'); };

  /* ---------- 生命周期 ---------- */
  function run(opts) {
    st = {
      title: opts.title || '学习',
      retHash: opts.retHash || (document.body.classList.contains('in-session') ? '#/home' : location.hash) || '#/home',
      items: opts.ids.map(function (id) {
        return { id: id, mode: opts.mode === 'mixed' ? modeForWord(id) : opts.mode };
      }),
      counts: { ok: 0, fuzzy: 0, fail: 0 },
      isNew: opts.isNew || {},
      idx: 0,
      active: null,
      srcOpts: { mode: opts.mode, ids: opts.ids.slice(), title: opts.title, isNew: opts.isNew }
    };
    if (!st.items.length) { UI.toast('没有可学习的词'); return; }
    show();
  }

  function modeForWord(id) {
    const p = Store.prog(id);
    const L = p ? p.L : 0;
    return L <= 1 ? 'cards' : (L <= 3 ? 'quiz' : 'spell');
  }

  function show() {
    document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
    $body().classList.add('active');
    document.body.classList.add('in-session');
    renderShell();
    renderItem();
  }

  function renderShell() {
    const total = st.items.length;
    const done = st.idx;
    $body().innerHTML =
      '<div class="session-head">' +
      '<button class="btn ghost s-exit">' + UI.icon('arrow-left') + '</button>' +
      '<span class="session-title">' + UI.esc(st.title) + '</span>' +
      '<span class="session-count"><b>' + Math.min(done + 1, total) + '</b> / ' + total + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' +
      (total ? (done / total * 100) : 0) + '%"></div></div>' +
      '<div class="session-body" id="session-item"></div>';
    $body().querySelector('.s-exit').onclick = function () { askExit(); };
  }

  function updateProgress() {
    const fill = $body().querySelector('.progress-fill');
    if (fill) fill.style.width = (st.idx / st.items.length * 100) + '%';
    const cnt = $body().querySelector('.session-count');
    if (cnt) cnt.innerHTML = '<b>' + Math.min(st.idx + 1, st.items.length) + '</b> / ' + st.items.length;
  }

  /* ---------- 快照(刷新可恢复) ---------- */
  function saveSnapshot() {
    Store.save(Store.K.session, {
      title: st.title, retHash: st.retHash, isNew: st.isNew, idx: st.idx, counts: st.counts,
      items: st.items.map(function (i) { return { id: i.id, mode: i.mode, requeued: i.requeued || 0 }; })
    });
  }
  function resume(snap) {
    st = {
      title: snap.title, retHash: snap.retHash || '#/home', isNew: snap.isNew || {},
      idx: snap.idx, counts: snap.counts || { ok: 0, fuzzy: 0, fail: 0 },
      items: snap.items, active: null,
      srcOpts: { mode: 'mixed', ids: snap.items.map(function (i) { return i.id; }), title: snap.title, isNew: snap.isNew || {} }
    };
    show();
    UI.toast('已恢复上次学习进度');
  }
  function clearSnapshot() { Store.save(Store.K.session, null); }

  /* ---------- 评分与推进 ---------- */
  function grade(g) {
    const item = st.items[st.idx];
    st.counts[g]++;
    Store.rate(item.id, g, !!st.isNew[item.id]);
    // 不认识的词:插入队尾稍后重现,当天答对一次才放走(最多重排 2 次)
    if (g === 'fail' && (item.requeued || 0) < 2 && !st.items.some(function (it, i) { return i > st.idx && it.id === item.id; })) {
      const clone = { id: item.id, mode: item.mode, requeued: (item.requeued || 0) + 1 };
      st.items.splice(Math.min(st.idx + 5, st.items.length), 0, clone);
    }
    next();
  }

  function next() {
    st.idx++;
    if (st.idx >= st.items.length) return finish();
    saveSnapshot();
    updateProgress();
    renderItem();
  }

  function askExit() {
    UI.confirmModal('退出学习?', '已评分的词会正常保存进度,未完成的部分下次可以从首页继续。', function () {
      clearSnapshot();
      exitSession();
    });
  }
  function exitSession() {
    document.body.classList.remove('in-session');
    Router.go(st.retHash);
  }

  /* ---------- 结算页 ---------- */
  function finish() {
    clearSnapshot();
    const c = st.counts;
    const total = c.ok + c.fuzzy + c.fail;
    const acc = total ? Math.round(c.ok / total * 100) : 0;
    const box = document.getElementById('session-item');
    box.innerHTML =
      '<div class="summary">' +
      '<div class="laurel-row">' + UI.icon('laurel') + '<span class="summary-trophy">' + UI.icon('trophy') + '</span>' + UI.icon('laurel') + '</div>' +
      '<h2>本组完成</h2>' +
      '<div class="summary-sub">' + UI.esc(st.title) + ' · 正确率 ' + acc + '% · 共作答 ' + total + ' 次</div>' +
      '<div class="summary-stats">' +
      '<div class="sum-tile ok"><b>' + c.ok + '</b><span>认识</span></div>' +
      '<div class="sum-tile fuzzy"><b>' + c.fuzzy + '</b><span>模糊</span></div>' +
      '<div class="sum-tile fail"><b>' + c.fail + '</b><span>不认识</span></div>' +
      '</div>' +
      '<div class="summary-actions">' +
      '<button class="btn primary big s-again">' + UI.icon('replay') + ' 再来一组</button>' +
      '<button class="btn big s-home">' + UI.icon('home') + ' 返回</button>' +
      '</div></div>';
    box.querySelector('.s-home').onclick = exitSession;
    box.querySelector('.s-again').onclick = function () {
      const src = st.srcOpts;
      exitSession();
      setTimeout(function () {
        if (src.title === '今日新词') {
          const ids = Store.pickNew(Store.newRemaining());
          if (ids.length) {
            const isNew = {};
            ids.forEach(function (id) { isNew[id] = true; });
            run({ mode: 'cards', ids: ids, title: '今日新词', isNew: isNew });
          } else UI.toast('今日新词已完成,明天再来');
        } else {
          run({ mode: src.mode, ids: src.ids, title: src.title, isNew: src.isNew });
        }
      }, 60);
    };
  }

  /* ---------- 按题型分派渲染 ---------- */
  function renderItem() {
    const item = st.items[st.idx];
    if (!item) return;
    st.quizNext = null;
    st.quizPick = null;
    st.cardFlip = null;
    st.spellEnter = null;
    if (item.mode === 'cards') renderCard(item);
    else if (item.mode === 'quiz') renderQuiz(item);
    else renderSpell(item);
  }

  /* ---------- 题型一:翻转卡片 ---------- */
  function renderCard(item) {
    const w = VOCAB.words[item.id];
    const box = document.getElementById('session-item');
    st.active = 'card';
    box.innerHTML =
      '<div class="flip-scene"><div class="flip-card" id="flip">' +
      '<div class="flip-face front">' +
      '<div class="card-word en">' + UI.esc(w.w) + '</div>' +
      (w.ipa ? '<div class="card-ipa">' + UI.esc(w.ipa) + '</div>' : '') +
      '<button class="btn ghost say-btn">' + UI.icon('volume') + ' 发音</button>' +
      '<div class="card-hint">' + UI.icon('cards') + ' 点击卡片或按 空格键 翻面</div>' +
      '</div>' +
      '<div class="flip-face back">' +
      '<div class="card-pos">' + UI.esc(w.pos || '') + '</div>' +
      '<div class="card-mean">' + UI.esc(w.mean) + '</div>' +
      (w.etym ? '<div class="card-etym">' + UI.esc(w.etym) + '</div>' : '') +
      (w.root ? '<div><span class="root-tag">' + UI.icon('info') + ' <b>' + UI.esc(w.root) + '</b></span></div>' : '') +
      (w.ex ? '<div class="card-ex"><span class="en">' + UI.esc(w.ex) + '</span><br>' + UI.esc(w.exZh || '') + '</div>' : '') +
      '<button class="story-link" data-goto-story="' + UI.esc(w.storyId) + '">' + UI.icon('book') + ' 回看本族故事</button>' +
      '</div>' +
      '</div></div>' +
      '<div class="grade-row" id="grade-row" style="visibility:hidden">' +
      '<button class="grade-btn fail" data-g="fail">' + UI.icon('cross') + '<b>不认识</b><small>按 1</small></button>' +
      '<button class="grade-btn fuzzy" data-g="fuzzy">' + UI.icon('refresh') + '<b>模糊</b><small>按 2</small></button>' +
      '<button class="grade-btn ok" data-g="ok">' + UI.icon('check') + '<b>认识</b><small>按 3</small></button>' +
      '</div>';

    let flipped = false;
    const card = document.getElementById('flip');
    const gr = document.getElementById('grade-row');
    const flip = function () {
      flipped = !flipped;
      card.classList.toggle('flipped', flipped);
      gr.style.visibility = flipped ? 'visible' : 'hidden';
    };
    card.onclick = flip;
    box.querySelector('.say-btn').onclick = function (e) { e.stopPropagation(); Speech.speak(w.w); };
    box.querySelector('.story-link').onclick = function () {
      UI.confirmModal('跳去故事页?', '当前学习进度已保存,看完故事可以重新开始。', function () {
        clearSnapshot();
        document.body.classList.remove('in-session');
        Router.go('#/story/' + w.storyId);
      });
    };
    gr.querySelectorAll('.grade-btn').forEach(function (b) {
      b.onclick = function () { grade(b.dataset.g); };
    });
    st.cardFlip = flip;
    if (Store.settings.autoSpeak) Speech.speak(w.w);
  }

  /* ---------- 题型二:四选一 ---------- */
  function buildOptions(answer) {
    const pool = Object.keys(VOCAB.words).map(function (id) { return VOCAB.words[id]; });
    const fam = UI.shuffle(pool.filter(function (x) { return x.storyId === answer.storyId && x.id !== answer.id; }));
    let ds = fam.slice(0, 3);
    if (ds.length < 3) {
      const rest = UI.shuffle(pool.filter(function (x) { return x.id !== answer.id && ds.indexOf(x) < 0; }));
      ds = ds.concat(rest.slice(0, 3 - ds.length));
    }
    return UI.shuffle([answer].concat(ds));
  }

  function renderQuiz(item) {
    const w = VOCAB.words[item.id];
    const box = document.getElementById('session-item');
    st.active = 'quiz';
    const en2zh = Store.settings.quizDir !== 'zh2en';
    const opts = buildOptions(w);
    const qText = en2zh ? w.w : w.mean;
    const optHtml = en2zh
      ? function (x) { return UI.esc(x.pos || '') + ' ' + UI.esc(x.mean); }
      : function (x) { return '<span class="en">' + UI.esc(x.w) + '</span>'; };

    box.innerHTML =
      '<div class="quiz-word"><div class="card-word en">' + UI.esc(qText) + '</div>' +
      (en2zh && w.ipa ? '<div class="card-ipa">' + UI.esc(w.ipa) + '</div>' : '') +
      '<button class="btn ghost say-btn">' + UI.icon('volume') + ' 发音</button></div>' +
      '<div class="quiz-q">选择正确的' + (en2zh ? '中文释义' : '英文单词') + '(可按 1-4)</div>' +
      '<div class="opt-list">' +
      opts.map(function (x, i) {
        return '<button class="opt" data-id="' + UI.esc(x.id) + '"><span class="opt-key">' + (i + 1) + '</span><span>' + optHtml(x) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="quiz-feedback" id="quiz-fb"></div>';

    let judged = false;
    box.querySelector('.say-btn').onclick = function () { Speech.speak(w.w); };
    const judge = function (pickId, btn) {
      if (judged) return;
      judged = true;
      const fb = document.getElementById('quiz-fb');
      box.querySelectorAll('.opt').forEach(function (o) { o.disabled = true; });
      if (pickId === w.id) {
        if (btn) btn.classList.add('correct');
        fb.innerHTML = '';
        setTimeout(function () { grade('ok'); }, 550);
      } else {
        if (btn) btn.classList.add('wrong');
        const right = box.querySelector('.opt[data-id="' + w.id + '"]');
        if (right) right.classList.add('correct');
        const story = VOCAB.storyById[w.storyId];
        fb.innerHTML =
          '<div class="corr">' +
          '<div class="corr-head">' + UI.icon('cross') + ' 正确答案:<b>' + (en2zh ? UI.esc(w.mean) : UI.esc(w.w)) + '</b></div>' +
          (w.etym ? '<div class="card-etym">' + UI.esc(w.etym) + '</div>' : '') +
          '<div style="margin-top:10px"><button class="story-link fb-story">' + UI.icon('book') + ' 回看《' + UI.esc(story ? story.title : '') + '》</button></div>' +
          '<div class="modal-actions" style="justify-content:flex-start"><button class="btn primary fb-next">下一题 (Enter)</button></div>' +
          '</div>';
        fb.querySelector('.fb-story').onclick = function () {
          UI.confirmModal('跳去故事页?', '本题已记为不认识,进度已保存。', function () {
            clearSnapshot();
            document.body.classList.remove('in-session');
            Router.go('#/story/' + w.storyId);
          });
        };
        fb.querySelector('.fb-next').onclick = function () { grade('fail'); };
        st.quizNext = function () { grade('fail'); };
      }
    };
    box.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () { judge(b.dataset.id, b); };
    });
    st.quizPick = function (n) {
      const btn = box.querySelectorAll('.opt')[n];
      if (btn && !judged) judge(btn.dataset.id, btn);
    };
    if (en2zh && Store.settings.autoSpeak) Speech.speak(w.w);
  }

  /* ---------- 题型三:拼写听写 ---------- */
  function norm(s) { return String(s || '').trim().toLowerCase().replace(/[-\s'']/g, ''); }

  function checkSpell(input, w) {
    const n = norm(input);
    if (!n) return false;
    if (n === norm(w.w)) return true;
    if (w.variants && w.variants.some(function (v) { return norm(v) === n; })) return true;
    return false;
  }

  function charDiff(input, target) {
    let pre = 0;
    while (pre < target.length && pre < input.length && input[pre] === target[pre]) pre++;
    let suf = 0;
    while (suf < target.length - pre && suf < input.length - pre &&
      input[input.length - 1 - suf] === target[target.length - 1 - suf]) suf++;
    let html = '';
    for (let i = 0; i < target.length; i++) {
      const ch = UI.esc(target[i]);
      if (i < pre || i >= target.length - suf) html += '<span class="diff-ok">' + ch + '</span>';
      else html += '<span class="diff-miss">' + ch + '</span>';
    }
    const bad = input.slice(pre, input.length - suf);
    if (bad.length) html += ' <span class="diff-bad">(' + UI.esc(bad) + ')</span>';
    return html;
  }

  function renderSpell(item) {
    const w = VOCAB.words[item.id];
    const box = document.getElementById('session-item');
    st.active = 'spell';
    box.innerHTML =
      '<div class="spell-zone">' +
      '<div class="quiz-q">' + UI.icon('ear') + ' 听写:根据发音和释义,拼出这个单词</div>' +
      '<button class="btn spell-say">' + UI.icon('volume') + ' 再听一次</button>' +
      '<div class="spell-clue panel"><div class="card-pos">' + UI.esc(w.pos || '') + '</div>' +
      '<div class="card-mean" style="font-size:17px">' + UI.esc(w.mean) + '</div>' +
      (w.root ? '<div style="margin-top:6px"><span class="root-tag"><b>' + UI.esc(w.root) + '</b></span></div>' : '') +
      '</div>' +
      '<div class="spell-input-row"><input id="spell-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="输入英文并回车"></div>' +
      '<div id="spell-fb"></div>' +
      '</div>';

    const input = document.getElementById('spell-input');
    const fb = document.getElementById('spell-fb');
    let wrongOnce = false;
    let done = false;
    let advanced = false;

    function advance(g) {
      if (advanced) return;
      advanced = true;
      grade(g);
    }

    box.querySelector('.spell-say').onclick = function () { Speech.speak(w.w); };
    setTimeout(function () { input.focus(); }, 50);
    Speech.speak(w.w);

    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return; // 中文输入法组合中不提交
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (done || advanced) return;
      const val = input.value;
      if (checkSpell(val, w)) {
        done = true;
        input.disabled = true;
        const g = wrongOnce ? 'fuzzy' : 'ok';
        fb.innerHTML =
          '<div class="spell-verdict good">' + UI.icon('check') + ' 正确!' +
          (wrongOnce ? '(重试后答对,记为模糊)' : '') + '</div>' +
          '<div class="diff-line"><span class="diff-ok">' + UI.esc(w.w) + '</span></div>' +
          '<button class="btn primary sp-next">下一题 (Enter)</button>';
        fb.querySelector('.sp-next').onclick = function () { advance(g); };
        setTimeout(function () { advance(g); }, 850); // 留出时间看到反馈
        return;
      }
      if (!wrongOnce) {
        wrongOnce = true;
        input.classList.add('shake');
        setTimeout(function () { input.classList.remove('shake'); }, 400);
        fb.innerHTML =
          '<div class="spell-verdict bad">' + UI.icon('cross') + ' 再试一次,或选择:</div>' +
          '<div class="grade-row" style="max-width:320px;margin:10px auto">' +
          '<button class="grade-btn fail sp-reveal">' + UI.icon('eye') + '<b>看答案</b><small>记为不认识</small></button>' +
          '</div>';
        fb.querySelector('.sp-reveal').onclick = reveal;
        input.select();
      } else {
        reveal();
      }
    });

    function reveal() {
      if (done || advanced) return;
      done = true;
      input.disabled = true;
      Speech.speak(w.w);
      fb.innerHTML =
        '<div class="spell-verdict bad">' + UI.icon('cross') + ' 正确拼写:</div>' +
        '<div class="diff-line">' + charDiff(input.value, w.w) + '</div>' +
        '<button class="btn primary sp-next">下一题 (Enter)</button>';
      fb.querySelector('.sp-next').onclick = function () { advance('fail'); };
    }
    st.spellEnter = function () {
      const b = fb.querySelector('.sp-next');
      if (b) b.onclick();
      else input && input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    };
  }

  /* ---------- 全局键盘 ---------- */
  document.addEventListener('keydown', function (e) {
    if (!document.body.classList.contains('in-session') || !st) return;
    const tag = (e.target.tagName || '').toUpperCase();
    if (e.key === 'Escape') { askExit(); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (st.active === 'card') {
      if (e.code === 'Space') { e.preventDefault(); st.cardFlip && st.cardFlip(); }
      else if (e.key === '1') grade('fail');
      else if (e.key === '2') grade('fuzzy');
      else if (e.key === '3') grade('ok');
    } else if (st.active === 'quiz') {
      if (e.key >= '1' && e.key <= '4') st.quizPick && st.quizPick(+e.key - 1);
      else if (e.key === 'Enter') st.quizNext && st.quizNext();
    } else if (st.active === 'spell') {
      if (e.key === 'Enter') st.spellEnter && st.spellEnter();
    }
  });

  return { run: run, resume: resume, grade: grade };
})();
