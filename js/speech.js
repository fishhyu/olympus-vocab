/* ============================================================
 * 单词神殿 · 发音封装(浏览器内置 SpeechSynthesis,离线可用)
 * 要点:Windows/Edge 下 getVoices() 首次常为空,必须监听 voiceschanged
 * ============================================================ */
window.Speech = (function () {
  'use strict';
  let voices = [];
  let available = ('speechSynthesis' in window) && typeof SpeechSynthesisUtterance !== 'undefined';

  function init() {
    if (!available) return;
    const grab = function () {
      voices = speechSynthesis.getVoices() || [];
    };
    grab();
    speechSynthesis.addEventListener('voiceschanged', grab);
  }

  function pickVoice() {
    const uri = Store.settings.voiceURI;
    if (uri) {
      const hit = voices.find(function (v) { return v.voiceURI === uri; });
      if (hit) return hit;
    }
    const en = voices.filter(function (v) { return /^en/i.test(v.lang); });
    return en.find(function (v) { return /en[-_]US/i.test(v.lang); }) || en[0] || null;
  }

  function speak(text, opts) {
    if (!available) return;
    try {
      speechSynthesis.cancel(); // 防排队堆叠
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice();
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'en-US';
      u.rate = (opts && opts.rate) || Store.settings.rate || 0.9;
      u.pitch = 1;
      speechSynthesis.speak(u);
    } catch (e) { /* 静默降级 */ }
  }

  return {
    init: init,
    speak: speak,
    voices: function () { return voices; },
    available: function () { return available; }
  };
})();
