/* ============================================================
 * 单词神殿 · 塔罗牌阵引擎
 * 纯逻辑:随机、洗牌、切牌、抽牌、阵位解析、按 SRS 选词、牌面进度。
 * 不碰 DOM,不读写 localStorage;UI 与 Store 在外面接线。
 * 真随机:crypto.getRandomValues + 拒绝采样 + Fisher–Yates,不用 Math.random。
 * ============================================================ */
window.Tarot = (function () {
  'use strict';

  const PER_POSITION = 3;
  const NEW_PER_POSITION = 2;
  const FAN_SIZE = { daily: 12 };

  /* ---------- 真随机 ---------- */
  function cryptoObj() {
    if (typeof crypto !== 'undefined' && crypto && crypto.getRandomValues) return crypto;
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) return window.crypto;
    return null;
  }

  /* 无偏整数 [0,n):拒绝落在最后一个不完整区间里的 32 位值 */
  function randomInt(n) {
    n = Math.floor(n);
    if (!(n > 1)) return 0;
    const c = cryptoObj();
    if (!c) {
      console.warn('[Tarot] crypto.getRandomValues 不可用,退回 Math.random');
      return Math.floor(Math.random() * n);
    }
    const limit = Math.floor(4294967296 / n) * n;
    const buf = new Uint32Array(1);
    let x;
    do { c.getRandomValues(buf); x = buf[0]; } while (x >= limit);
    return x % n;
  }
  function randomBit() { return randomInt(2) === 1; }

  /* ---------- 时间 ---------- */
  function dayNum(ts) {
    return Math.floor(((ts || Date.now()) - new Date(ts || Date.now()).getTimezoneOffset() * 60000) / 86400000);
  }
  function dateStr(ts) {
    const d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function newId(ts) {
    ts = ts || Date.now();
    return 'd' + ts.toString(36) + '-' + randomInt(0x7fffffff).toString(36);
  }

  /* ---------- 牌堆 ---------- */
  function newPile() {
    const out = [];
    for (let i = 0; i < TAROT.cards.length; i++) out.push(TAROT.cards[i].id);
    return out;
  }

  /* Fisher–Yates,从后往前;randInt 可注入供测试 */
  function shuffle(pile, rand) {
    rand = rand || randomInt;
    const a = pile.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* 切牌:把顶部 k 张移到牌堆底部;不传 k 则用真随机切点 */
  function cutPile(pile, k, rand) {
    const n = pile.length;
    if (n < 2) return { pile: pile.slice(), cut: 0 };
    if (k === undefined) k = 1 + (rand || randomInt)(n - 1);
    k = Math.max(1, Math.min(n - 1, k | 0));
    return { pile: pile.slice(k).concat(pile.slice(0, k)), cut: k };
  }

  function fan(pile, spreadId) {
    const size = FAN_SIZE[spreadId] || 12;
    return pile.slice(0, Math.min(size, pile.length));
  }

  /* ---------- 创建一次抽牌(状态先行) ---------- */
  function createDraw(opts) {
    const spread = TAROT.spreadById[opts.spreadId];
    if (!spread) throw new Error('未知牌阵 ' + opts.spreadId);
    const counts = spread.count;
    const picked = (opts.pickedIndices || []).slice();
    if (picked.length !== counts) throw new Error('抽牌数量不对');
    const seen = {};
    picked.forEach(function (i) {
      if (!(i >= 0) || i >= opts.fan.length) throw new Error('抽牌位置越界');
      if (seen[i]) throw new Error('同一张牌重复选取');
      seen[i] = 1;
    });
    const ts = opts.now || Date.now();
    const randBit = opts.randBit || randomBit;
    const randInt = opts.randInt || randomInt;
    const cards = picked.map(function (idx, posIdx) {
      const pos = spread.positions[posIdx];
      return {
        cardId: opts.fan[idx],
        reversed: !!randBit(),
        key: pos.key,
        label: pos.label,
        prompt: pos.prompt,
        slot: pos.slot || null,
        flipped: false
      };
    });
    return {
      v: 1,
      id: opts.id || newId(ts),
      day: dayNum(ts),
      date: dateStr(ts),
      at: ts,
      spreadId: spread.id,
      pile: opts.pile.slice(),
      cut: opts.cut || 0,
      fan: opts.fan.slice(),
      picked: picked,
      cards: cards,
      status: 'dealt', // dealt → revealed
      resolved: null,  // 发牌时按当时 SRS 固化,之后不重算
      ai: null
    };
  }

  /* ---------- 从当前 SRS 上下文解析牌阵 ---------- */
  /* ctx: { today: 天序号, newRemaining: 非负整数, prog(id) -> {L,due}|undefined } */
  function isNewWord(id, ctx) { return !ctx.prog(id); }

  function dueWords(ids, ctx) {
    return ids.filter(function (id) {
      const p = ctx.prog(id);
      return p && p.due <= ctx.today;
    }).sort(function (a, b) {
      const pa = ctx.prog(a), pb = ctx.prog(b);
      return (pa.due - pb.due) || ((pa.L || 0) - (pb.L || 0));
    });
  }

  function futureWords(ids, ctx) {
    return ids.filter(function (id) {
      const p = ctx.prog(id);
      return p && p.due > ctx.today;
    }).sort(function (a, b) {
      return ctx.prog(a).due - ctx.prog(b).due;
    });
  }

  function newWords(ids, ctx) {
    return ids.filter(function (id) { return !ctx.prog(id); });
  }

  /* 返回 {positions, sessionIds, newIds}。不修改 draw;
     每个位置都只取“已到期词 + 未学过的新词”，不碰未到期词。
     到期词优先；新词每个位置最多 NEW_PER_POSITION 个，并受今日剩余额度约束。
     positions[].mode: study(进本轮修习) / empty(无词可学) */
  function resolveDraw(draw, ctx) {
    let left = Math.max(0, ctx.newRemaining | 0);
    const used = {};
    const positions = [];
    draw.cards.forEach(function (c) {
      const all = TAROT.cardById[c.cardId] ? TAROT.cardById[c.cardId].wordIds : [];
      const due = dueWords(all, ctx).filter(function (id) { return !used[id]; }).slice(0, PER_POSITION);
      const nw = newWords(all, ctx).filter(function (id) {
        return !used[id] && due.indexOf(id) < 0;
      });
      const takeNew = nw.slice(0, Math.min(PER_POSITION - due.length, NEW_PER_POSITION, left));
      left -= takeNew.length;
      const study = due.concat(takeNew);
      const isNewIds = takeNew.slice();
      study.forEach(function (id) { used[id] = 1; });
      positions.push({
        key: c.key, label: c.label, prompt: c.prompt,
        cardId: c.cardId, reversed: c.reversed,
        mode: study.length ? 'study' : 'empty',
        wordIds: study, isNewIds: isNewIds,
        note: study.length ? '' : (nw.length ? '今日新词额度已用完' : '这张牌今天没有到期词，也没有新词')
      });
    });

    const sessionIds = [], newIds = [];
    positions.forEach(function (p) {
      p.wordIds.forEach(function (id) {
        if (sessionIds.indexOf(id) < 0) {
          sessionIds.push(id);
          if (p.isNewIds.indexOf(id) >= 0) newIds.push(id);
        }
      });
    });
    return { positions: positions, sessionIds: sessionIds, newIds: newIds, newLeft: left };
  }

  function srsCtx(store) {
    return {
      today: store.today(),
      newRemaining: store.newRemaining(),
      prog: function (id) { return store.prog(id); }
    };
  }

  /* 牌库单牌页的“修习这张牌”:到期优先,再新词,最多 3 个 */
  function selectCardWords(cardId, ctx) {
    const card = TAROT.cardById[cardId];
    if (!card) return { wordIds: [], isNewIds: [], note: '没有这张牌' };
    const due = dueWords(card.wordIds, ctx).slice(0, PER_POSITION);
    const left = Math.max(0, ctx.newRemaining | 0);
    const nw = newWords(card.wordIds, ctx).slice(0, Math.min(PER_POSITION - due.length, left));
    const ids = due.concat(nw);
    const isNewIds = nw.slice();
    let note = '';
    if (!ids.length) {
      note = nw.length ? '今日新词额度已用完' : '这张牌的词都已学过，今天没有到期词';
    }
    return { wordIds: ids, isNewIds: isNewIds, note: note };
  }

  /* 从牌面进度推导收集状态:全部 L>=5 即点亮 */
  function cardProgress(cardId, progMap, today) {
    const card = TAROT.cardById[cardId];
    const ids = card ? card.wordIds : [];
    let seen = 0, mastered = 0, due = 0;
    ids.forEach(function (id) {
      const p = progMap[id];
      if (!p) return;
      seen++;
      if (p.L >= 5) mastered++;
      if (today !== undefined && p.due <= today) due++;
    });
    const total = ids.length;
    const status = !seen ? 'new' : (mastered === total ? 'lit' : 'learning');
    return {
      total: total, seen: seen, mastered: mastered, fresh: total - seen, due: due,
      pct: total ? Math.round(mastered / total * 100) : 0, status: status
    };
  }

  return {
    PER_POSITION: PER_POSITION, FAN_SIZE: FAN_SIZE,
    randomInt: randomInt, randomBit: randomBit,
    dayNum: dayNum, dateStr: dateStr, newId: newId,
    newPile: newPile, shuffle: shuffle, cutPile: cutPile, fan: fan,
    createDraw: createDraw, resolveDraw: resolveDraw, srsCtx: srsCtx,
    selectCardWords: selectCardWords, cardProgress: cardProgress
  };
})();
