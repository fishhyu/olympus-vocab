/* ============================================================
 * 单词神殿 · 状态与 SRS 算法(唯一写入 localStorage 的模块)
 * 所有 key 带 oly. 前缀:file:// 下所有本地页面共享同一 origin
 * ============================================================ */
window.Store = (function () {
  'use strict';
  const K = {
    words: 'oly.words', meta: 'oly.meta', settings: 'oly.settings', session: 'oly.session',
    device: 'oly.device', tarotActive: 'oly.tarot.active', tarotJournal: 'oly.tarot.journal', tarotDaily: 'oly.tarot.daily'
  };
  const LEVELS = [0, 1, 2, 4, 7, 15, 30]; // 等级 L=0..6 对应的间隔天数

  let wordsP = {};   // 词进度 {id: {L, due, seen, ok, laps, first}}
  let meta = null;   // {streak, daily, history, read}
  let settings = null;

  const DEFAULT_SETTINGS = { newPerDay: 10, autoSpeak: true, rate: 0.9, voiceURI: '', quizDir: 'en2zh' };

  function load(key, def) {
    try { const v = localStorage.getItem(key); return v === null ? def : JSON.parse(v); }
    catch (e) { console.warn('[Store] 读取失败, 使用默认值:', key); return def; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { console.warn('[Store] 写入失败:', key, e); }
  }

  /* 当地时区的"天数序号",到期比较只需整数减法 */
  function today() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000); }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function init() {
    wordsP = load(K.words, {});
    meta = load(K.meta, { streak: { count: 0, lastDay: 0 }, daily: { day: 0, newCount: 0, reviewCount: 0 }, history: {}, read: {} });
    settings = Object.assign({}, DEFAULT_SETTINGS, load(K.settings, {}));
    if (!meta.streak) meta.streak = { count: 0, lastDay: 0 };
    if (!meta.history) meta.history = {};
    if (!meta.read) meta.read = {};
    if (meta.daily.day !== today()) meta.daily = { day: today(), newCount: 0, reviewCount: 0 };
    persistMeta();
  }
  function persistWords() { save(K.words, wordsP); }
  function persistMeta() { save(K.meta, meta); }
  function persistSettings() { save(K.settings, settings); }

  /* ---------- SRS 核心 ---------- */
  function rollStreak() {
    const t = today();
    if (meta.streak.lastDay === t) return;
    meta.streak.count = (meta.streak.lastDay === t - 1) ? meta.streak.count + 1 : 1;
    meta.streak.lastDay = t;
  }

  /* grade: 'ok'(认识) | 'fuzzy'(模糊) | 'fail'(不认识);isNew: 今日首次学习的新词 */
  function rate(id, grade, isNew) {
    const t = today();
    let p = wordsP[id];
    if (!p) p = wordsP[id] = { L: 0, due: t, seen: 0, ok: 0, laps: 0, first: t };
    p.seen++;
    if (grade === 'ok') { p.L = Math.min(p.L + 1, 6); p.due = t + LEVELS[p.L]; p.ok++; }
    else if (grade === 'fuzzy') { p.due = t + 1; p.laps++; }
    else { p.L = 0; p.due = t; }
    p.t = Date.now(); // 云同步用的"最后修改时间"
    if (isNew) meta.daily.newCount++; else meta.daily.reviewCount++;
    const hh = meta.history[todayStr()] || (meta.history[todayStr()] = { new: 0, rev: 0, ok: 0, total: 0 });
    if (isNew) hh.new++; else hh.rev++;
    hh.total++;
    if (grade === 'ok') hh.ok++;
    rollStreak();
    persistWords();
    persistMeta();
    notifyCloud();
  }

  /* 新词加入学习队列(任意词卡弹窗"加入学习") */
  function enroll(id) {
    if (wordsP[id] || !VOCAB.words[id]) return false;
    wordsP[id] = { L: 0, due: today(), seen: 0, ok: 0, laps: 0, first: today(), t: Date.now() };
    persistWords();
    notifyCloud();
    return true;
  }

  function prog(id) { return wordsP[id]; }
  function allProg() { return wordsP; }

  function dueList() {
    const t = today();
    return Object.keys(wordsP)
      .filter(function (id) { return wordsP[id].due <= t && VOCAB.words[id]; })
      .sort(function (a, b) { return wordsP[a].due - wordsP[b].due || wordsP[a].L - wordsP[b].L; });
  }
  function dueCount() { return dueList().length; }
  function newRemaining() { return Math.max(0, (settings.newPerDay || 0) - (meta.daily.newCount || 0)); }

  /* 新词按牌库顺序取(愚者→世界,再到四花色) */
  function pickNew(n) {
    const out = [];
    for (let i = 0; i < TAROT.cards.length && out.length < n; i++) {
      const ids = TAROT.cards[i].wordIds;
      for (let j = 0; j < ids.length && out.length < n; j++) {
        if (!wordsP[ids[j]]) out.push(ids[j]);
      }
    }
    return out;
  }

  /* 复习分流:L0-1 卡片重学 / L2-3 选择题 / L>=4 拼写 */
  function bands() {
    const b = [[], [], []];
    dueList().forEach(function (id) {
      const L = wordsP[id].L;
      if (L <= 1) b[0].push(id);
      else if (L <= 3) b[1].push(id);
      else b[2].push(id);
    });
    return b;
  }

  function statusOf(id) {
    const p = wordsP[id];
    if (!p) return 'new';
    return p.L >= 5 ? 'mastered' : 'learning';
  }

  function markRead(id) { meta.read[id] = today(); persistMeta(); notifyCloud(); }
  function isRead(id) { return !!meta.read[id]; }

  function setSetting(k, v) { settings[k] = v; persistSettings(); }

  function stats() {
    let mastered = 0, learning = 0, okSum = 0, lapsSum = 0, failSum = 0;
    Object.keys(wordsP).forEach(function (id) {
      const p = wordsP[id];
      if (p.L >= 5) mastered++; else learning++;
      okSum += p.ok; lapsSum += p.laps; failSum += Math.max(0, p.seen - p.ok - p.laps);
    });
    return {
      total: Object.keys(VOCAB.words).length, enrolled: Object.keys(wordsP).length,
      mastered: mastered, learning: learning,
      fresh: Object.keys(VOCAB.words).length - Object.keys(wordsP).length,
      okSum: okSum, lapsSum: lapsSum, failSum: failSum
    };
  }

  /* ---------- 备份 ---------- */
  function exportAll() {
    return JSON.stringify({
      app: 'olympus-vocab', v: 2, ts: Date.now(), words: wordsP, meta: meta, settings: settings,
      tarot: {
        device: getDeviceId(), active: getActiveDraw(), journal: getJournal(), daily: getDaily()
      }
    }, null, 2);
  }
  function importAll(obj) {
    if (!obj || obj.app !== 'olympus-vocab' || !obj.words || !obj.meta) return false;
    wordsP = obj.words;
    meta = obj.meta;
    settings = Object.assign({}, DEFAULT_SETTINGS, obj.settings || {});
    persistWords(); persistMeta(); persistSettings();
    if (obj.tarot && typeof obj.tarot === 'object') {
      if (obj.tarot.active) save(K.tarotActive, obj.tarot.active);
      if (Array.isArray(obj.tarot.journal)) save(K.tarotJournal, obj.tarot.journal.slice(0, 60));
      if (obj.tarot.daily) save(K.tarotDaily, obj.tarot.daily);
      if (obj.tarot.device) save(K.device, obj.tarot.device);
    }
    notifyCloud();
    return true;
  }
  function resetAll() {
    Object.keys(K).forEach(function (k) { try { localStorage.removeItem(K[k]); } catch (e) {} });
    init();
    notifyCloud();
  }

  /* ---------- 塔罗牌阵记录(本机,不进云同步) ---------- */
  function randId() {
    try {
      const a = new Uint8Array(8);
      crypto.getRandomValues(a);
      return 'dev-' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    } catch (e) {
      return 'dev-' + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
    }
  }
  function getDeviceId() {
    let id = load(K.device, '');
    if (!id) { id = randId(); save(K.device, id); }
    return id;
  }
  function getActiveDraw() { const d = load(K.tarotActive, null); return d && typeof d === 'object' ? d : null; }
  function saveActiveDraw(d) { save(K.tarotActive, d); }
  function clearActiveDraw() { save(K.tarotActive, null); }
  function getJournal() {
    const j = load(K.tarotJournal, []);
    return Array.isArray(j) ? j : [];
  }
  function addJournalEntry(entry) {
    const j = getJournal();
    if (entry && entry.id && j.some(function (e) { return e.id === entry.id; })) return j;
    j.unshift(entry);
    if (j.length > 60) j.length = 60;
    save(K.tarotJournal, j);
    return j;
  }
  function getDaily() { const d = load(K.tarotDaily, null); return d && typeof d === 'object' ? d : null; }
  function setDaily(d) { save(K.tarotDaily, d); }

  /* ---------- 云同步:快照与合并 ---------- */
  function notifyCloud() {
    if (window.Cloud && window.Cloud.schedulePush) window.Cloud.schedulePush();
  }
  function getSyncPayload() {
    return { v: 1, words: JSON.parse(JSON.stringify(wordsP)), meta: JSON.parse(JSON.stringify(meta)) };
  }
  function sameRec(a, b) {
    return a.L === b.L && a.due === b.due && a.seen === b.seen && a.ok === b.ok &&
      a.laps === b.laps && a.first === b.first && (a.t || 0) === (b.t || 0);
  }
  function recNewer(r, l) {
    const rt = r.t || 0, lt = l.t || 0;
    if (rt !== lt) return rt > lt;
    if ((r.seen || 0) !== (l.seen || 0)) return (r.seen || 0) > (l.seen || 0);
    return (r.L || 0) > (l.L || 0);
  }

  /* 把远端快照合并进本地。返回 { changed: 本地被修改, dirty: 本地有远端没有/更新的内容(需回推) } */
  function mergeRemote(remote) {
    if (!remote || typeof remote !== 'object') return { changed: false, dirty: false };
    let changed = false, dirty = false;
    const rw = (remote.words && typeof remote.words === 'object') ? remote.words : {};
    const rm = (remote.meta && typeof remote.meta === 'object') ? remote.meta : {};

    /* 单词进度:按最后修改时间 t 晚者胜 */
    Object.keys(rw).forEach(function (id) {
      if (!VOCAB.words[id] || !rw[id]) return;
      const r = rw[id], l = wordsP[id];
      if (!l) { wordsP[id] = Object.assign({}, r); changed = true; return; }
      if (sameRec(r, l)) return;
      if (recNewer(r, l)) { wordsP[id] = Object.assign({}, r); changed = true; }
      else dirty = true;
    });
    Object.keys(wordsP).forEach(function (id) { if (!rw[id]) dirty = true; });

    /* meta.read:并集,取较大的(较新的)天数 */
    if (!meta.read) meta.read = {};
    if (rm.read && typeof rm.read === 'object') {
      Object.keys(rm.read).forEach(function (k) {
        const rv = rm.read[k], lv = meta.read[k];
        if (lv === undefined || rv > lv) { meta.read[k] = rv; changed = true; }
        else if (rv < lv) dirty = true;
      });
      Object.keys(meta.read).forEach(function (k) { if (!(k in rm.read)) dirty = true; });
    } else if (Object.keys(meta.read).length) dirty = true;

    /* meta.history:同一天取 total 大的 */
    if (!meta.history) meta.history = {};
    if (rm.history && typeof rm.history === 'object') {
      Object.keys(rm.history).forEach(function (d) {
        const rh = rm.history[d] || {}, lh = meta.history[d];
        if (!lh) { meta.history[d] = Object.assign({}, rh); changed = true; return; }
        const rt = rh.total || 0, lt = lh.total || 0;
        if (rt > lt) { meta.history[d] = Object.assign({}, rh); changed = true; }
        else if (rt < lt) dirty = true;
        else if ((rh.new || 0) !== (lh.new || 0) || (rh.rev || 0) !== (lh.rev || 0) || (rh.ok || 0) !== (lh.ok || 0)) dirty = true;
      });
      Object.keys(meta.history).forEach(function (d) { if (!(d in rm.history)) dirty = true; });
    } else if (Object.keys(meta.history).length) dirty = true;

    /* meta.streak:取 lastDay 晚的;同一天取 count 大 */
    const rs = rm.streak, ls = meta.streak;
    if (rs && typeof rs === 'object') {
      const rd = rs.lastDay || 0, ld = ls.lastDay || 0;
      if (rd > ld) { meta.streak = { count: rs.count || 0, lastDay: rd }; changed = true; }
      else if (rd < ld) dirty = true;
      else if ((rs.count || 0) > (ls.count || 0)) { ls.count = rs.count; changed = true; }
      else if ((rs.count || 0) < (ls.count || 0)) dirty = true;
    } else if ((ls.lastDay || 0) > 0) dirty = true;

    /* meta.daily:同一天取较大计数;否则取较新一天 */
    const rdl = rm.daily, ldl = meta.daily;
    if (rdl && typeof rdl === 'object') {
      const rd = rdl.day || 0, ld = ldl.day || 0;
      if (rd > ld) { meta.daily = { day: rd, newCount: rdl.newCount || 0, reviewCount: rdl.reviewCount || 0 }; changed = true; }
      else if (rd < ld) dirty = true;
      else {
        if ((rdl.newCount || 0) > (ldl.newCount || 0)) { ldl.newCount = rdl.newCount; changed = true; }
        else if ((rdl.newCount || 0) < (ldl.newCount || 0)) dirty = true;
        if ((rdl.reviewCount || 0) > (ldl.reviewCount || 0)) { ldl.reviewCount = rdl.reviewCount; changed = true; }
        else if ((rdl.reviewCount || 0) < (ldl.reviewCount || 0)) dirty = true;
      }
    } else if (ldl.day && (ldl.newCount || ldl.reviewCount)) dirty = true;

    if (changed) { persistWords(); persistMeta(); }
    return { changed: changed, dirty: dirty };
  }

  return {
    K: K, LEVELS: LEVELS, init: init, load: load, save: save,
    today: today, todayStr: todayStr,
    rate: rate, enroll: enroll, prog: prog, allProg: allProg,
    dueList: dueList, dueCount: dueCount, newRemaining: newRemaining, pickNew: pickNew,
    bands: bands, statusOf: statusOf,
    markRead: markRead, isRead: isRead,
    get settings() { return settings; }, setSetting: setSetting,
    get meta() { return meta; },
    stats: stats, exportAll: exportAll, importAll: importAll, resetAll: resetAll,
    getDeviceId: getDeviceId, getActiveDraw: getActiveDraw, saveActiveDraw: saveActiveDraw,
    clearActiveDraw: clearActiveDraw, getJournal: getJournal, addJournalEntry: addJournalEntry,
    getDaily: getDaily, setDaily: setDaily,
    getSyncPayload: getSyncPayload, mergeRemote: mergeRemote
  };
})();
