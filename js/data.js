/* ============================================================
 * 单词神殿 · 数据注册表
 * 所有 batch 数据文件通过 window.VOCAB.register({...}) 注册内容,
 * 全部加载完后由启动脚本调用 VOCAB.finalize() 构建索引与一致性检查。
 * ============================================================ */
window.VOCAB = (function () {
  'use strict';
  const stories = [];
  const words = {};
  const storyById = {};
  const _seenS = {};
  const _seenW = {};

  function register(batch) {
    (batch.stories || []).forEach(function (s) {
      if (!s || !s.id || !s.title || !s.text) { console.warn('[VOCAB] 故事字段不全:', s && s.id); return; }
      if (_seenS[s.id]) { console.warn('[VOCAB] 重复故事 id:', s.id); return; }
      _seenS[s.id] = 1;
      if (typeof s.order !== 'number') s.order = stories.length;
      stories.push(s);
      storyById[s.id] = s;
    });
    (batch.words || []).forEach(function (w) {
      if (!w || !w.id || !w.w || !w.mean) { console.warn('[VOCAB] 词条字段不全:', w && w.id); return; }
      if (_seenW[w.id]) { console.warn('[VOCAB] 重复单词 id:', w.id); return; }
      _seenW[w.id] = 1;
      words[w.id] = w;
    });
  }

  /* 派生 story.wordIds = 正文 [[标记]] ∪ 词条 storyId 归属,并做一致性检查 */
  function finalize() {
    const re = /\[\[([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g;
    stories.forEach(function (s) {
      const set = {};
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(s.text || ''))) set[m[1]] = 1;
      s._markers = set;
      s.wordIds = Object.keys(set);
    });
    Object.keys(words).forEach(function (id) {
      const w = words[id];
      const st = storyById[w.storyId];
      if (!st) { console.warn('[VOCAB] 孤儿词条(无所属故事):', id); return; }
      if (!st._markers[id]) { st._markers[id] = 1; st.wordIds.push(id); }
    });
    let missing = 0;
    stories.forEach(function (s) {
      s.wordIds.forEach(function (id) {
        if (!words[id]) { console.warn('[VOCAB] 正文标记无对应词条:', s.id, '->', id); missing++; }
      });
      s.wordIds.sort();
    });
    stories.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    console.info('[VOCAB] 数据就绪: ' + stories.length + ' 个故事 / ' + Object.keys(words).length + ' 个单词' +
      (missing ? '(⚠ ' + missing + ' 个正文标记缺词条)' : ''));
  }

  function wordsOf(storyId) {
    const st = storyById[storyId];
    return st ? st.wordIds.map(function (id) { return words[id]; }).filter(Boolean) : [];
  }

  return { register: register, finalize: finalize, stories: stories, storyById: storyById, words: words, wordsOf: wordsOf };
})();
