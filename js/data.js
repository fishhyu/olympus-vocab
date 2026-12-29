/* ============================================================
 * 单词神殿 · 词库与塔罗牌注册表
 * 数据来自 data/deck-data.js(window.TAROT_SEED,由 tools/build-deck.js 生成)。
 * VOCAB 只管词与词根组;TAROT 管 78 张牌与牌阵。没有“故事”这层。
 * ============================================================ */
(function () {
  'use strict';
  const seed = window.TAROT_SEED || { cards: [], words: {}, rootGroups: [], spreads: [] };

  const words = seed.words || {};
  const cards = (seed.cards || []).slice().sort(function (a, b) { return a.order - b.order; });
  const rootGroups = seed.rootGroups || [];
  const spreads = seed.spreads || [];

  const cardById = {};
  const rootById = {};
  const spreadById = {};
  const wordsByCard = {};
  const wordsByRoot = {};

  cards.forEach(function (c) {
    cardById[c.id] = c;
    wordsByCard[c.id] = [];
  });
  rootGroups.forEach(function (g) {
    rootById[g.id] = g;
    wordsByRoot[g.id] = [];
  });

  Object.keys(words).forEach(function (id) {
    const w = words[id];
    if (wordsByCard[w.cardId]) wordsByCard[w.cardId].push(id);
    if (wordsByRoot[w.rootGroup]) wordsByRoot[w.rootGroup].push(id);
  });

  spreads.forEach(function (s) { spreadById[s.id] = s; });

  const SUIT_NAME = { wands: '权杖', cups: '圣杯', swords: '宝剑', pentacles: '星币' };
  const RANK_NAME = {
    ace: '首牌', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十',
    page: '侍从', knight: '骑士', queen: '王后', king: '国王'
  };
  const SUIT_ORDER = ['wands', 'cups', 'swords', 'pentacles'];

  let done = false;
  function finalize() {
    if (done) return;
    done = true;
    /* 以词条 cardId 为准;牌义文标记顺序决定展示顺序,缺失的再补到末尾。 */
    cards.forEach(function (c) {
      const fromSeed = (c.wordIds || []).filter(function (id) { return words[id] && words[id].cardId === c.id; });
      const extra = (wordsByCard[c.id] || []).filter(function (id) { return fromSeed.indexOf(id) < 0; });
      c.wordIds = fromSeed.concat(extra);
      if (!c.wordIds.length) console.warn('[DECK] 牌没有词:', c.id);
    });
    rootGroups.forEach(function (g) {
      g.wordIds = (wordsByRoot[g.id] || []).slice();
    });
    console.info('[DECK] 数据就绪: ' + cards.length + ' 张牌 / ' +
      Object.keys(words).length + ' 个词 / ' + rootGroups.length + ' 个词根组');
  }

  window.VOCAB = {
    words: words,
    rootGroups: rootGroups,
    rootById: rootById,
    finalize: finalize,
    wordsOfCard: function (cardId) { return (wordsByCard[cardId] || []).map(function (id) { return words[id]; }).filter(Boolean); },
    wordsOfRoot: function (rootId) { return (wordsByRoot[rootId] || []).map(function (id) { return words[id]; }).filter(Boolean); }
  };

  window.TAROT = {
    cards: cards,
    cardById: cardById,
    spreads: spreads,
    spreadById: spreadById,
    suitName: SUIT_NAME,
    rankName: RANK_NAME,
    suitOrder: SUIT_ORDER,
    finalize: finalize,
    cardWords: function (cardId) { return (wordsByCard[cardId] || []).map(function (id) { return words[id]; }).filter(Boolean); }
  };
})();
