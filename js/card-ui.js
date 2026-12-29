/* ============================================================
 * 单词神殿 · 牌面渲染小工具(牌桌 / 牌库共用)
 * ============================================================ */
window.CardUI = (function () {
  'use strict';

  function orientLabel(reversed) { return reversed ? '逆位' : '正位'; }

  function face(card, opts) {
    opts = opts || {};
    const rev = !!opts.reversed;
    return '<div class="card-face' + (rev ? ' is-reversed' : '') + '">' +
      '<img src="' + UI.esc(card.image) + '" alt="' + UI.esc((card.alt || card.name) + '，' + orientLabel(rev)) + '" ' +
      'loading="' + (opts.eager ? 'eager' : 'lazy') + '" decoding="async" draggable="false">' +
      '</div>';
  }

  function back() {
    return '<div class="card-back" aria-hidden="true">' +
      '<svg class="cb-sun" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.1">' +
      '<circle cx="32" cy="32" r="8.5"/><circle cx="32" cy="32" r="2.2" fill="currentColor" stroke="none"/>' +
      '<path d="M32 5v9M32 50v9M5 32h9M50 32h9M13 13l6.4 6.4M44.6 44.6 51 51M51 13l-6.4 6.4M19.4 44.6 13 51"/>' +
      '<path d="M20 56c5-5 7-11 6-19M44 8c-5 5-7 11-6 19" opacity=".55"/>' +
      '</svg>' +
      '<span class="cb-mark">A</span></div>';
  }

  function reading(card, reversed) {
    const side = reversed ? card.reversed : card.upright;
    return {
      keywords: side.keywords || [],
      text: side.text || ''
    };
  }

  return { face: face, back: back, orientLabel: orientLabel, reading: reading };
})();
