/* ============================================================
 * 单词神殿 · 云同步(Supabase REST)
 * 两台设备填同一个「同步码」→ 学习进度自动双向合并同步。
 * 配置存在 localStorage 的 oly.cloud;不依赖 UI 模块。
 * 接口:GET  /rest/v1/progress?code=eq.<码>&select=data,updated_at
 *       POST /rest/v1/progress?on_conflict=code  (upsert)
 * ============================================================ */
window.Cloud = (function () {
  'use strict';
  const CK = 'oly.cloud';
  let cfg = { url: '', key: '', code: '', enabled: false, lastSync: 0 };
  let state = 'off';            // off | idle | syncing | synced | error
  let lastError = '';
  let pushTimer = null, pushBusy = false, pushAgain = false, pulling = false;
  let lastPull = 0;
  let inited = false;

  /* ---------- 配置 ---------- */
  function loadCfg() {
    const c = Store.load(CK, {}) || {};
    cfg = Object.assign({ url: '', key: '', code: '', enabled: false, lastSync: 0 }, c);
  }
  function saveCfg() { Store.save(CK, cfg); }
  function normUrl(u) {
    u = String(u || '').trim().replace(/\/+$/, '');
    return u.replace(/\/rest\/v1$/i, '');
  }
  function configured() { return !!(cfg.url && cfg.key && cfg.code); }
  function enabled() { return !!(cfg.enabled && configured()); }

  function headers(extra) {
    const h = {
      'apikey': cfg.key,
      'Authorization': 'Bearer ' + cfg.key,
      'Content-Type': 'application/json'
    };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }
  function base() { return normUrl(cfg.url); }

  function fire() {
    try {
      const cb = window.Cloud && window.Cloud.onStatus;
      if (typeof cb === 'function') cb();
    } catch (e) {}
  }
  function setState(s, err) {
    state = s;
    if (err !== undefined) lastError = err;
    fire();
  }

  function refreshView() {
    try {
      if (document.body.classList.contains('in-session')) return;
      const h = location.hash || '#/home';
      if (h.indexOf('#/settings') === 0 || h.indexOf('#/table') === 0 || h.indexOf('#/deck/') === 0) return;
      if (window.handleRoute) window.handleRoute();
    } catch (e) {}
  }

  /* ---------- 拉取:取远端 → 合并 → 本地更新则重绘,本地有更新则回推 ---------- */
  function pull(opts) {
    if (!enabled()) return Promise.resolve(false);
    if (pulling) return Promise.resolve(false);
    pulling = true;
    lastPull = Date.now();
    setState('syncing');
    const url = base() + '/rest/v1/progress?code=eq.' + encodeURIComponent(cfg.code) + '&select=data,updated_at';
    return fetch(url, { headers: headers() })
      .then(function (res) {
        if (!res.ok) return res.text().then(function (t) { throw new Error('HTTP ' + res.status + ' ' + String(t).slice(0, 100)); });
        return res.json();
      })
      .then(function (rows) {
        const row = rows && rows[0];
        let result = { changed: false, dirty: true };
        if (row && row.data) result = Store.mergeRemote(row.data);
        cfg.lastSync = Date.now();
        saveCfg();
        setState('synced', '');
        if (result.changed) refreshView();
        if (result.dirty) push();
        return true;
      })
      .catch(function (e) {
        setState('error', String((e && e.message) || e));
        return false;
      })
      .then(function (r) { pulling = false; return r; });
  }

  /* ---------- 推送:把本地快照 upsert 到云端(串行,避免乱序覆盖) ---------- */
  function push(keepalive) {
    if (!enabled()) return Promise.resolve(false);
    if (pushBusy) { pushAgain = true; return Promise.resolve(false); }
    pushBusy = true;
    const payload = [{ code: cfg.code, data: Store.getSyncPayload(), updated_at: new Date().toISOString() }];
    const url = base() + '/rest/v1/progress?on_conflict=code';
    const opt = {
      method: 'POST',
      headers: headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(payload)
    };
    if (keepalive) opt.keepalive = true;
    if (!keepalive) setState('syncing');
    return fetch(url, opt)
      .then(function (res) {
        if (!res.ok) return res.text().then(function (t) { throw new Error('HTTP ' + res.status + ' ' + String(t).slice(0, 100)); });
        cfg.lastSync = Date.now();
        saveCfg();
        setState('synced', '');
        return true;
      })
      .catch(function (e) {
        setState('error', String((e && e.message) || e));
        return false;
      })
      .then(function (r) {
        pushBusy = false;
        if (pushAgain) { pushAgain = false; push(); }
        return r;
      });
  }

  /* 评分后调用:防抖 2 秒再推 */
  function schedulePush() {
    if (!enabled()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushTimer = null; push(); }, 2000);
  }
  /* 页面隐藏/关闭前立即推 */
  function flushPush() {
    if (!enabled()) return;
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    push(true);
  }

  /* ---------- 同步码 / 配置串 ---------- */
  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 去掉易混的 I O 0 1
    let rand;
    if (window.crypto && crypto.getRandomValues) { rand = new Uint32Array(12); crypto.getRandomValues(rand); }
    else { rand = []; for (let i = 0; i < 12; i++) rand.push(Math.floor(Math.random() * 1e9)); }
    let s = '';
    for (let i = 0; i < 12; i++) {
      s += chars[rand[i] % chars.length];
      if (i === 3 || i === 7) s += '-';
    }
    return 'OLY-' + s;
  }
  /* 把 URL / Key / 同步码 打包成一串,方便"复制 → 发给手机 → 粘贴" */
  function encodeConfig() { return [cfg.url, cfg.key, cfg.code].join('|'); }
  function decodeConfig(str) {
    const parts = String(str || '').trim().split('|').map(function (x) { return x.trim(); });
    if (parts.length !== 3) return false;
    if (!/^https?:\/\//i.test(parts[0]) || !parts[1] || !parts[2]) return false;
    update({ url: normUrl(parts[0]), key: parts[1], code: parts[2] });
    return true;
  }

  /* ---------- 连接测试 ---------- */
  function test() {
    if (!configured()) return Promise.resolve({ ok: false, msg: '请先填写 Supabase URL、Key 和同步码' });
    const url = base() + '/rest/v1/progress?code=eq.' + encodeURIComponent(cfg.code) + '&select=code';
    return fetch(url, { headers: headers() })
      .then(function (res) {
        if (res.ok) return { ok: true, msg: '连接成功' };
        return res.text().then(function (t) {
          let msg = '连接失败 (HTTP ' + res.status + ')';
          if (res.status === 401) msg = 'API Key 不正确 (HTTP 401)';
          else if (res.status === 404 || /does not exist/i.test(t) || /PGRST205/.test(t)) msg = '数据表不存在:请先在 Supabase 的 SQL Editor 运行建表 SQL';
          return { ok: false, msg: msg };
        });
      })
      .catch(function (e) { return { ok: false, msg: '网络不通: ' + ((e && e.message) || e) }; });
  }

  /* ---------- 对外:更新配置 / 开关 ---------- */
  function update(partial) {
    Object.keys(partial || {}).forEach(function (k) { cfg[k] = partial[k]; });
    saveCfg();
    if (enabled()) { lastPull = 0; pull(); }
    else setState(configured() ? 'idle' : 'off', '');
    return status();
  }
  function setEnabled(on) { return update({ enabled: !!on }); }
  function getConfig() {
    return { url: cfg.url, key: cfg.key, code: cfg.code, enabled: cfg.enabled, lastSync: cfg.lastSync };
  }
  function status() {
    return {
      state: state, lastSync: cfg.lastSync, error: lastError,
      configured: configured(), enabled: enabled()
    };
  }

  /* ---------- 初始化:绑定事件 + 首次拉取 ---------- */
  function init() {
    loadCfg();
    if (inited) return;
    inited = true;
    setState(enabled() ? 'synced' : (configured() ? 'idle' : 'off'), '');
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPush();
      else if (enabled() && Date.now() - lastPull > 30000) pull();
    });
    window.addEventListener('pagehide', flushPush);
    window.addEventListener('online', function () { if (enabled()) pull(); });
    window.addEventListener('focus', function () {
      if (enabled() && Date.now() - lastPull > 60000) pull();
    });
    if (enabled()) pull();
  }

  return {
    init: init, pull: pull, push: push, schedulePush: schedulePush, flushPush: flushPush,
    genCode: genCode, encodeConfig: encodeConfig, decodeConfig: decodeConfig, test: test,
    update: update, setEnabled: setEnabled, getConfig: getConfig, status: status,
    onStatus: null
  };
})();
