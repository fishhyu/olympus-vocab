/* ============================================================
 * 单词神殿 · 设置与数据备份 + 云同步(Supabase)
 * ============================================================ */
window.VIEWS = window.VIEWS || {};
window.VIEWS.settings = {
  render: function () {
    const el = document.getElementById('view-settings');
    const st = Store.settings;
    const cf = Cloud.getConfig();

    /* 发音声源列表 */
    let voiceOpts = '<option value="">浏览器默认</option>';
    Speech.voices().filter(function (v) { return /^en/i.test(v.lang); }).forEach(function (v) {
      voiceOpts += '<option value="' + UI.esc(v.voiceURI) + '"' +
        (st.voiceURI === v.voiceURI ? ' selected' : '') + '>' + UI.esc(v.name) + '</option>';
    });

    el.innerHTML =
      '<div class="hero"><div class="sh-icon">' + UI.icon('gear') + '</div>' +
      '<h1 class="hero-title">设置</h1></div>' +

      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('gear') + '学习偏好</div>' +
      '<div class="set-row"><div class="sr-label"><b>每日新词量</b><span>每天安排学习的新单词个数</span></div>' +
      '<select id="set-new"><option value="5"' + (st.newPerDay === 5 ? ' selected' : '') + '>5 个</option>' +
      '<option value="10"' + (st.newPerDay === 10 ? ' selected' : '') + '>10 个</option>' +
      '<option value="15"' + (st.newPerDay === 15 ? ' selected' : '') + '>15 个</option>' +
      '<option value="20"' + (st.newPerDay === 20 ? ' selected' : '') + '>20 个</option></select></div>' +

      '<div class="set-row"><div class="sr-label"><b>自动发音</b><span>卡片出现时自动朗读单词</span></div>' +
      '<div class="switch' + (st.autoSpeak ? ' on' : '') + '" id="set-say"></div></div>' +

      '<div class="set-row"><div class="sr-label"><b>朗读语速</b><span>当前 ' + st.rate.toFixed(1) + 'x</span></div>' +
      '<input type="range" id="set-rate" min="0.6" max="1.3" step="0.1" value="' + st.rate + '"></div>' +

      '<div class="set-row"><div class="sr-label"><b>发音声源</b><span>选择英语语音包</span></div>' +
      '<select id="set-voice">' + voiceOpts + '</select></div>' +

      '<div class="set-row"><div class="sr-label"><b>测验方向</b><span>看什么选什么</span></div>' +
      '<select id="set-dir"><option value="en2zh"' + (st.quizDir !== 'zh2en' ? ' selected' : '') + '>英文 → 中文</option>' +
      '<option value="zh2en"' + (st.quizDir === 'zh2en' ? ' selected' : '') + '>中文 → 英文</option></select></div>' +
      '</div>' +

      /* ---------- 云同步 ---------- */
      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('refresh') + '云同步(手机 / 电脑进度一致)</div>' +
      '<div class="sync-status-row"><span class="sync-dot" id="cf-dot"></span><span id="cf-status">读取状态中…</span></div>' +
      '<div class="set-row"><div class="sr-label"><b>Supabase URL</b><span>Supabase 面板 → Project Settings → API → Project URL</span></div>' +
      '<input class="sync-input" id="cf-url" placeholder="https://xxxx.supabase.co" spellcheck="false" value="' + UI.esc(cf.url) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>anon key</b><span>同一页面里的 anon public key(可公开的密钥)</span></div>' +
      '<input class="sync-input" id="cf-key" placeholder="eyJhbGciOi..." spellcheck="false" value="' + UI.esc(cf.key) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>同步码</b><span>两台设备必须相同;相当于密码,别告诉别人</span></div>' +
      '<input class="sync-input" id="cf-code" placeholder="OLY-XXXX-XXXX-XXXX" spellcheck="false" value="' + UI.esc(cf.code) + '"></div>' +
      '<div class="sync-btns">' +
      '<button class="btn" id="cf-gen">' + UI.icon('refresh') + ' 生成同步码</button>' +
      '<button class="btn" id="cf-test">' + UI.icon('target') + ' 测试连接</button>' +
      '<button class="btn primary" id="cf-save">' + UI.icon('check') + ' 保存并启用同步</button>' +
      '</div>' +
      '<div class="set-row"><div class="sr-label"><b>启用云同步</b><span>每次评分后自动上传,打开页面/切回时自动合并最新进度</span></div>' +
      '<div class="switch' + (cf.enabled && cf.url && cf.key && cf.code ? ' on' : '') + '" id="cf-switch"></div></div>' +
      '<div class="set-row"><div class="sr-label"><b>同步配置串</b><span>一台设备点「复制配置」发给另一台设备,点「粘贴配置」自动填好上面三项</span></div>' +
      '<button class="btn" id="cf-copy">' + UI.icon('arrow-right') + ' 复制配置</button>' +
      '<button class="btn" id="cf-paste">' + UI.icon('arrow-left') + ' 粘贴配置</button></div>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:14px"><div class="panel-title">' + UI.icon('info') + '数据备份</div>' +
      '<div class="set-row"><div class="sr-label"><b>导出备份</b><span>学习进度、牌阵记录等保存为 JSON 文件,建议每周备份一次</span></div>' +
      '<button class="btn" id="bk-out">' + UI.icon('arrow-right') + ' 导出</button></div>' +
      '<div class="set-row"><div class="sr-label"><b>导入备份</b><span>用备份文件恢复进度(覆盖当前)</span></div>' +
      '<button class="btn" id="bk-in">' + UI.icon('arrow-left') + ' 导入</button>' +
      '<input type="file" id="bk-file" accept=".json" style="display:none"></div>' +
      '<div class="set-row"><div class="sr-label"><b>清空学习数据</b><span>删除全部进度,重新开始(不影响词库)</span></div>' +
      '<button class="btn danger" id="bk-reset">' + UI.icon('cross') + ' 清空</button></div>' +
      '</div>' +

      '<div class="panel"><div class="panel-title">' + UI.icon('book') + '使用说明</div>' +
      '<div style="font-size:13px;color:var(--ink-dim);line-height:2">' +
      '建议节奏:先到牌桌抽今日运势五牌阵 → 五张全部翻开 → 顺着图注读牌义原文，句中的高亮词就是今天圈出的词 → 开始本轮修习;修习页随时可以做到期复习、学新词和自由练习。<br>' +
      '卡片快捷键:空格翻面,1 = 不认识,2 = 模糊,3 = 认识;测验:1-4 选项,Enter 下一题。<br>' +
      '评分会驱动艾宾浩斯复习间隔:认识 → 间隔变长;模糊 → 明天再见;不认识 → 当天重现并重置。<br>' +
      '词库是 473 个六级核心词,分布在 78 张塔罗牌上;牌面点亮由真实掌握进度计算,词库与全部功能免费,没有付费抽卡。<br>' +
      '数据保存在本机浏览器 localStorage,清除浏览器记录会丢进度;牌阵记录只存本机,可随备份导出。开启「云同步」后单词进度会同步,建议仍定期导出备份。</div></div>';

    /* ---------- 学习偏好事件 ---------- */
    el.querySelector('#set-new').onchange = function () { Store.setSetting('newPerDay', +this.value); UI.toast('已保存'); };
    el.querySelector('#set-say').onclick = function () {
      Store.setSetting('autoSpeak', !Store.settings.autoSpeak);
      this.classList.toggle('on', Store.settings.autoSpeak);
    };
    el.querySelector('#set-rate').oninput = function () {
      Store.setSetting('rate', +this.value);
      this.closest('.set-row').querySelector('.sr-label span').textContent = '当前 ' + (+this.value).toFixed(1) + 'x';
    };
    el.querySelector('#set-rate').onchange = function () { Speech.speak('atlas'); };
    el.querySelector('#set-voice').onchange = function () {
      Store.setSetting('voiceURI', this.value);
      Speech.speak('atlas');
    };
    el.querySelector('#set-dir').onchange = function () { Store.setSetting('quizDir', this.value); UI.toast('已保存'); };

    /* ---------- 云同步状态显示 ---------- */
    function pad2(n) { return String(n).padStart(2, '0'); }
    function fmtTime(ts) {
      const d = new Date(ts);
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    function refreshCloudStatus() {
      const dot = el.querySelector('#cf-dot');
      const txt = el.querySelector('#cf-status');
      if (!dot || !txt) return;
      const s = Cloud.status();
      let cls = 'sync-dot', msg = '';
      if (s.state === 'off' || !s.configured) { msg = '未开启云同步:学习进度只保存在本机'; }
      else if (s.state === 'idle') { msg = '已配置,尚未启用(打开右侧开关即可)'; cls += ' idle'; }
      else if (s.state === 'syncing') { msg = '同步中…'; cls += ' idle'; }
      else if (s.state === 'synced') { msg = '已同步 · 上次 ' + (s.lastSync ? fmtTime(s.lastSync) : '刚刚'); cls += ' ok'; }
      else { msg = '同步失败:' + (s.error || '未知错误') + '(会自动重试)'; cls += ' err'; }
      dot.className = cls;
      txt.textContent = msg;
    }
    Cloud.onStatus = refreshCloudStatus;
    refreshCloudStatus();

    const urlEl = el.querySelector('#cf-url');
    const keyEl = el.querySelector('#cf-key');
    const codeEl = el.querySelector('#cf-code');
    const swEl = el.querySelector('#cf-switch');
    function readInputs() {
      return { url: urlEl.value.trim(), key: keyEl.value.trim(), code: codeEl.value.trim() };
    }
    function saveInputs() {
      const v = readInputs();
      Cloud.update({ url: v.url, key: v.key, code: v.code });
    }
    function inputOk() {
      if (!urlEl.value.trim() || !keyEl.value.trim() || !codeEl.value.trim()) { UI.toast('请先填写 Supabase URL、anon key 和同步码'); return false; }
      if (!/^https?:\/\//i.test(urlEl.value.trim())) { UI.toast('Supabase URL 应以 https:// 开头'); return false; }
      return true;
    }

    el.querySelector('#cf-gen').onclick = function () {
      codeEl.value = Cloud.genCode();
      UI.toast('已生成新同步码,记得点「保存并启用同步」');
    };
    el.querySelector('#cf-test').onclick = function () {
      if (!inputOk()) return;
      saveInputs();
      UI.toast('正在测试连接…');
      Cloud.test().then(function (r) { UI.toast(r.msg); refreshCloudStatus(); });
    };
    el.querySelector('#cf-save').onclick = function () {
      if (!inputOk()) return;
      Cloud.update({ url: urlEl.value.trim(), key: keyEl.value.trim(), code: codeEl.value.trim(), enabled: true });
      swEl.classList.add('on');
      UI.toast('已保存,正在同步…');
      refreshCloudStatus();
    };
    swEl.onclick = function () {
      const cfg = Cloud.getConfig();
      if (!cfg.enabled && !(cfg.url && cfg.key && cfg.code)) {
        UI.toast('请先填好 URL、Key、同步码并点「保存并启用同步」');
        return;
      }
      const on = !(cfg.enabled && cfg.url && cfg.key && cfg.code);
      Cloud.setEnabled(on);
      swEl.classList.toggle('on', on);
      refreshCloudStatus();
    };
    el.querySelector('#cf-copy').onclick = function () {
      if (!Cloud.getConfig().url || !Cloud.getConfig().key || !Cloud.getConfig().code) { UI.toast('上面三项填好并保存后再复制'); return; }
      const str = Cloud.encodeConfig();
      function fallback() {
        const ta = document.createElement('textarea');
        ta.value = str; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); UI.toast('已复制配置串,发到另一台设备后点「粘贴配置」'); }
        catch (e) { UI.toast('复制失败,请手动长按输入框复制'); }
        ta.remove();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(str).then(function () { UI.toast('已复制配置串,发到另一台设备后点「粘贴配置」'); }, fallback);
      } else fallback();
    };
    el.querySelector('#cf-paste').onclick = function () {
      const m = UI.modal(
        '<h3>粘贴同步配置</h3>' +
        '<div class="modal-sub">把另一台设备「复制配置」得到的一串文字粘贴到这里(形如 https://…|eyJ…|OLY-…)</div>' +
        '<textarea class="sync-textarea" id="cf-paste-txt" placeholder="在这里粘贴"></textarea>' +
        '<div class="modal-actions"><button class="btn ghost cf-pm-no">取消</button>' +
        '<button class="btn primary cf-pm-ok">导入</button></div>');
      const ta = m.querySelector('#cf-paste-txt');
      setTimeout(function () { ta.focus(); }, 50);
      m.querySelector('.cf-pm-no').onclick = function () { UI.closeModal(); };
      m.querySelector('.cf-pm-ok').onclick = function () {
        const ok = Cloud.decodeConfig(ta.value);
        UI.closeModal();
        if (!ok) { UI.toast('配置串格式不对,请确认完整复制了整串文字'); return; }
        Cloud.update({ enabled: true });
        UI.toast('配置已导入,正在同步…');
        window.VIEWS.settings.render();
      };
    };

    /* ---------- 备份事件 ---------- */
    el.querySelector('#bk-out').onclick = function () {
      const blob = new Blob([Store.exportAll()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'olympus-backup-' + Store.todayStr() + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      UI.toast('备份已下载');
    };
    el.querySelector('#bk-in').onclick = function () { el.querySelector('#bk-file').click(); };
    el.querySelector('#bk-file').onchange = function () {
      const f = this.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const ok = Store.importAll(JSON.parse(reader.result));
          if (ok) { UI.toast('导入成功,刷新页面'); setTimeout(function () { location.reload(); }, 800); }
          else UI.toast('备份文件格式不对');
        } catch (e) { UI.toast('备份文件解析失败'); }
      };
      reader.readAsText(f);
    };
    el.querySelector('#bk-reset').onclick = function () {
      UI.confirmModal('清空全部学习数据?', '所有进度、打卡、统计将删除且无法恢复(词库不受影响)。', function () {
        Store.resetAll();
        location.hash = '#/table';
        UI.toast('已清空');
        window.VIEWS.settings.render();
      });
    };
  }
};
