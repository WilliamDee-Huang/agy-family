// Clean, zero-CDN, responsive Public Transparent Family Board + Complete Manager Console UI.
// Supports dark/light theme toggle, zh-CN / EN bilingual toggle, member drill-down,
// CSV settlement export, member onboarding guide, and full admin CRUD without inline onclick XSS hazards.

export function renderDashboardHtml({ boardTitle = 'Antigravity Family Board' } = {}) {
  const safeTitle = String(boardTitle)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle} — agy-family</title>
<style>
  :root {
    --bg: #070b14;
    --surface: #0f1626;
    --surface-2: #151e33;
    --border: #222e47;
    --text: #f1f5f9;
    --muted: #94a3b8;
    --dim: #64748b;
    --accent: #38bdf8;
    --good: #34d399;
    --warn: #fbbf24;
    --danger: #f87171;
    --violet: #a78bfa;
    --bar-track: #1e293b;
  }
  [data-theme="light"] {
    --bg: #f8fafc;
    --surface: #ffffff;
    --surface-2: #f1f5f9;
    --border: #e2e8f0;
    --text: #0f172a;
    --muted: #475569;
    --dim: #64748b;
    --accent: #0284c7;
    --good: #059669;
    --warn: #d97706;
    --danger: #dc2626;
    --violet: #7c3aed;
    --bar-track: #e2e8f0;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", "Segoe UI", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    min-height: 100vh;
  }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .mono { font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }
  .wrap { max-width: 1120px; margin: 0 auto; padding: 24px 20px 64px; }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--border);
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo {
    width: 34px; height: 34px; border-radius: 10px;
    background: linear-gradient(135deg, #0ea5e9, #6366f1);
    display: grid; place-items: center; color: #fff; font-weight: 800; font-size: 15px;
  }
  h1 { font-size: 19px; font-weight: 700; letter-spacing: -0.2px; }
  .subtitle { font-size: 12px; color: var(--muted); }
  .controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .seg {
    display: inline-flex; background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px; padding: 2px;
  }
  .seg button {
    border: none; background: transparent; color: var(--muted); padding: 5px 10px;
    border-radius: 6px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .seg button.active { background: var(--accent); color: #04131f; }
  [data-theme="light"] .seg button.active { color: #ffffff; }
  .btn {
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    padding: 6px 11px; border-radius: 8px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .btn-sm { padding: 4px 8px; font-size: 11.5px; border-radius: 6px; }
  .btn:hover { border-color: var(--accent); }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #04131f; }
  [data-theme="light"] .btn-primary { color: #fff; }
  .btn-danger { border-color: rgba(248,113,113,0.45); color: var(--danger); }
  .banner {
    margin-top: 16px; padding: 12px 16px; border-radius: 10px;
    border: 1px solid rgba(248, 113, 113, 0.45);
    background: rgba(248, 113, 113, 0.08);
    display: none; align-items: center; justify-content: space-between; gap: 12px;
  }
  .banner.show { display: flex; }
  .banner.ok {
    border-color: rgba(52, 211, 153, 0.35);
    background: rgba(52, 211, 153, 0.07);
  }
  .kpis {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-top: 18px;
  }
  @media (max-width: 820px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .kpi {
    background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
    padding: 15px 16px;
  }
  .kpi-label { font-size: 11.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; }
  .kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; }
  .kpi-sub { font-size: 12px; color: var(--dim); margin-top: 4px; }
  .card {
    background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
    margin-top: 16px; overflow: hidden;
  }
  .card-head {
    padding: 14px 18px; border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  }
  .card-title { font-size: 14.5px; font-weight: 700; }
  .card-sub { font-size: 12px; color: var(--muted); }
  .card-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left; font-size: 11.5px; color: var(--muted); font-weight: 600;
    padding: 10px 16px; border-bottom: 1px solid var(--border); white-space: nowrap;
  }
  td {
    padding: 13px 16px; border-bottom: 1px solid var(--border); vertical-align: middle;
  }
  tr.member-row { cursor: pointer; transition: background 0.12s ease; }
  tr.member-row:hover { background: var(--surface-2); }
  tr.member-row.is-me { background: rgba(56, 189, 248, 0.08); box-shadow: inset 3px 0 0 var(--accent); }
  tr.detail-row td { background: var(--surface-2); padding: 14px 18px; }
  tr:last-child td { border-bottom: none; }
  .member-cell { display: flex; align-items: center; gap: 10px; }
  .avatar {
    width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
  }
  .member-name { font-weight: 700; display: flex; align-items: center; gap: 6px; }
  .chev { font-size: 10px; color: var(--dim); transition: transform 0.15s ease; }
  .chev.open { transform: rotate(90deg); }
  .heartbeat { font-size: 11.5px; color: var(--dim); display: flex; align-items: center; gap: 5px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  .dot.on { background: var(--good); }
  .dot.off { background: var(--dim); }
  .bar-track {
    width: 165px; height: 8px; border-radius: 99px; background: var(--bar-track);
    overflow: hidden; position: relative;
  }
  .bar-fill { height: 100%; border-radius: 99px; transition: width 0.25s ease; }
  .bar-fill.ok { background: var(--good); }
  .bar-fill.warn { background: var(--warn); }
  .bar-fill.over { background: var(--danger); }
  .pill {
    display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 11px; font-weight: 600;
    border: 1px solid var(--border); color: var(--muted); margin-right: 4px; margin-bottom: 2px;
  }
  .pill.ok { color: var(--good); border-color: rgba(52,211,153,0.35); background: rgba(52,211,153,0.08); }
  .pill.warn { color: var(--warn); border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }
  .pill.over { color: var(--danger); border-color: rgba(248,113,113,0.45); background: rgba(248,113,113,0.12); }
  .pill.est { color: var(--violet); border-color: rgba(167,139,250,0.4); background: rgba(167,139,250,0.1); }
  .detail-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  @media (max-width: 820px) { .detail-grid { grid-template-columns: 1fr; } }
  .detail-box {
    background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px;
  }
  .detail-box h4 { font-size: 11.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; }
  .mini-bars { display: flex; align-items: flex-end; gap: 3px; height: 58px; margin-top: 6px; }
  .mini-bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; height: 100%; justify-content: flex-end; }
  .mini-bar { width: 100%; min-height: 2px; border-radius: 3px 3px 1px 1px; background: var(--accent); }
  .grid-2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 16px; margin-top: 16px; }
  @media (max-width: 860px) { .grid-2 { grid-template-columns: 1fr; } }
  .chart {
    padding: 16px 18px 14px; display: flex; align-items: flex-end; gap: 4px; height: 148px;
  }
  .col-wrap { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
  .col-bar {
    width: 100%; min-height: 3px; border-radius: 4px 4px 2px 2px;
    background: var(--accent); opacity: 0.85; transition: height 0.25s ease;
  }
  .col-lbl { font-size: 10px; color: var(--dim); }
  .models-list { padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; }
  .model-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; }
  .privacy-foot {
    margin-top: 22px; padding: 14px 18px; border-radius: 10px;
    background: var(--surface-2); border: 1px solid var(--border);
    font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  }
  /* Drawer & Modals */
  .overlay {
    position: fixed; inset: 0; background: rgba(2, 6, 23, 0.72);
    display: none; justify-content: flex-end; z-index: 40;
  }
  .overlay.open { display: flex; }
  .overlay.center { justify-content: center; align-items: center; padding: 16px; }
  .drawer {
    width: min(560px, 100vw); height: 100%; background: var(--surface);
    border-left: 1px solid var(--border); padding: 20px 22px; overflow-y: auto;
  }
  .modal-card {
    width: min(540px, 100%); max-height: 90vh; overflow-y: auto;
    background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px;
  }
  .drawer h2, .modal-card h2 {
    font-size: 17px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 8px;
  }
  .section { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
  .section h3 { font-size: 12.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px; }
  .field { margin-bottom: 10px; }
  .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
  .field input, .field select {
    width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--bg); color: var(--text); font-size: 13px;
  }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
  .invite-box {
    margin-top: 10px; padding: 10px 12px; border-radius: 8px;
    background: var(--bg); border: 1px solid var(--accent);
    word-break: break-all; font-size: 12px;
  }
  .member-admin-card {
    border: 1px solid var(--border); border-radius: 8px; padding: 9px 10px; margin-bottom: 8px;
    background: var(--surface);
  }
  .member-admin-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
  }
  .member-edit-form {
    margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--border); display: none;
  }
  .member-edit-form.open { display: block; }
  .log-list { display: flex; flex-direction: column; gap: 6px; max-height: 210px; overflow-y: auto; }
  .log-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 7px 10px; border-radius: 7px; background: var(--surface-2); font-size: 12px;
  }
  .step-box {
    background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px;
    padding: 12px 14px; margin-bottom: 10px; font-size: 13px;
  }
  .code-block {
    margin-top: 6px; padding: 8px 10px; border-radius: 7px; background: var(--bg);
    border: 1px solid var(--border); font-size: 11.5px; overflow-x: auto; white-space: pre;
  }
  .empty { padding: 34px 18px; text-align: center; color: var(--muted); }
  .gate {
    max-width: 400px; margin: 90px auto; padding: 24px; border-radius: 12px;
    background: var(--surface); border: 1px solid var(--border);
  }
</style>
</head>
<body>
<div class="wrap" id="app">
  <header>
    <div class="brand">
      <div class="logo">AF</div>
      <div>
        <h1 id="boardTitle">${safeTitle}</h1>
        <div class="subtitle" id="boardSub">零隐私透明用量看板 · 桌面 IDE + CLI 双端同步</div>
      </div>
    </div>
    <div class="controls">
      <div class="seg" id="periodTabs">
        <button data-p="today" class="active" data-i18n="today">今日</button>
        <button data-p="7d" data-i18n="week">近 7 天</button>
        <button data-p="cycle" data-i18n="cycle">本周期</button>
        <button data-p="30d" data-i18n="days30">30 天</button>
      </div>
      <button class="btn" id="guideBtn" data-i18n="guideBtn">如何上车</button>
      <button class="btn" id="langBtn">EN</button>
      <button class="btn" id="themeBtn">☀/☾</button>
      <button class="btn" id="adminBtn" data-i18n="admin">车主管理</button>
    </div>
  </header>

  <div class="banner" id="reconcileBanner"></div>

  <div class="kpis" id="kpiGrid"></div>

  <div class="card">
    <div class="card-head">
      <div>
        <div class="card-title" data-i18n="leaderboard">成员公平用量榜</div>
        <div class="card-sub" id="rulesLine"></div>
      </div>
      <div class="card-actions">
        <button class="btn btn-sm" id="exportCsvBtn" data-i18n="exportCsv">导出 CSV</button>
        <div class="card-sub mono" id="updatedLine"></div>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th data-i18n="colMember">成员 / 同步状态</th>
            <th data-i18n="colUsd">等值消耗</th>
            <th data-i18n="colCap">约定上限进度</th>
            <th data-i18n="colTokens">Tokens / 轮次</th>
            <th data-i18n="colMix">端 / 常用模型</th>
          </tr>
        </thead>
        <tbody id="memberRows"></tbody>
      </table>
    </div>
  </div>

  <div class="grid-2">
    <div class="card" style="margin-top:0">
      <div class="card-head">
        <div class="card-title" data-i18n="hourlyTitle">最近 24 小时全车活跃曲线</div>
        <div class="card-sub" data-i18n="hourlySub">方便大家自然错峰</div>
      </div>
      <div class="chart" id="hourlyChart"></div>
    </div>
    <div class="card" style="margin-top:0">
      <div class="card-head">
        <div class="card-title" data-i18n="modelTitle">模型消耗结构</div>
        <div class="card-sub" data-i18n="modelSub">按等值 API 单价归一化</div>
      </div>
      <div class="models-list" id="modelList"></div>
    </div>
  </div>

  <div class="privacy-foot">
    <span data-i18n="privacyNote">隐私声明：客户端仅只读扫描本地 SQLite 数值元数据，绝不上传 Prompt、代码、路径或 Google 凭据。</span>
    <span class="mono">agy-family v0.2.1 · MIT Open Source</span>
  </div>
</div>

<!-- Onboarding Guide Modal -->
<div class="overlay center" id="guideOverlay">
  <div class="modal-card">
    <h2>
      <span data-i18n="guideTitle">车友 30 秒上车指南（零隐私泄露）</span>
      <button class="btn btn-sm" id="closeGuide">✕</button>
    </h2>
    <div id="guideBody"></div>
  </div>
</div>

<!-- Admin Drawer -->
<div class="overlay" id="adminOverlay">
  <div class="drawer">
    <h2>
      <span data-i18n="adminPanel">车主管理后台</span>
      <div style="display:flex;gap:6px">
        <button class="btn btn-sm" id="adminLockBtn" style="display:none" data-i18n="lock">锁定</button>
        <button class="btn btn-sm" id="closeAdmin">✕</button>
      </div>
    </h2>
    <div id="adminAuthBox">
      <div class="field">
        <label data-i18n="adminKeyLbl">输入管理员密钥 (AGY_FAMILY_ADMIN_KEY)</label>
        <input type="password" id="adminKeyInput" placeholder="Admin Key" />
      </div>
      <button class="btn btn-primary" id="adminLoginBtn" data-i18n="unlock">解锁后台</button>
      <div id="adminAuthErr" style="color:var(--danger);font-size:12px;margin-top:8px;"></div>
    </div>

    <div id="adminContent" style="display:none">
      <div class="section" style="margin-top:0;padding-top:0;border-top:none;">
        <h3 data-i18n="addMember">新增成员车位（生成专属邀请码）</h3>
        <div class="row-2">
          <div class="field"><label data-i18n="name">昵称</label><input id="newMemberName" placeholder="如：小明" /></div>
          <div class="field"><label data-i18n="color">标识色</label><input id="newMemberColor" type="color" value="#38bdf8" style="height:35px;padding:3px;" /></div>
        </div>
        <div class="row-3">
          <div class="field"><label data-i18n="dailyCap">日上限 ($)</label><input id="newDailyCap" type="number" step="0.5" placeholder="默认" /></div>
          <div class="field"><label data-i18n="weeklyCap">周上限 ($)</label><input id="newWeeklyCap" type="number" step="1" placeholder="默认" /></div>
          <div class="field"><label data-i18n="cycleCap">周期上限 ($)</label><input id="newCycleCap" type="number" step="5" placeholder="默认" /></div>
        </div>
        <button class="btn btn-primary" id="createMemberBtn" data-i18n="genInvite">创建成员并生成邀请码</button>
        <div id="newInviteOut" style="display:none" class="invite-box mono"></div>
      </div>

      <div class="section">
        <h3 data-i18n="memberList">已登记成员</h3>
        <div id="adminMemberList"></div>
      </div>

      <div class="section">
        <h3 data-i18n="creditsTitle">共享 AI Credits 水位记录（对账防偷跑）</h3>
        <div class="row-2">
          <div class="field"><label data-i18n="creditsBal">当前共享 Credits 余额</label><input id="creditsBalance" type="number" step="1" placeholder="如：12500" /></div>
          <div class="field"><label data-i18n="creditsNote">备注</label><input id="creditsNote" placeholder="如：周日晚核对" /></div>
        </div>
        <button class="btn" id="recordCreditsBtn" data-i18n="recordCredits">记录当前水位</button>
        <div id="creditsMsg" style="font-size:12px;margin-top:6px;color:var(--good)"></div>
        <div id="adminSnapshotsList" class="log-list" style="margin-top:10px;"></div>
      </div>

      <div class="section">
        <h3 data-i18n="rulesTitle">车队约定规则 &amp; 群告警 Webhook</h3>
        <div class="field"><label data-i18n="boardNameLbl">看板标题</label><input id="setBoardTitle" /></div>
        <div class="row-3">
          <div class="field"><label data-i18n="defDaily">默认日上限 ($)</label><input id="setDefDaily" type="number" step="0.5" /></div>
          <div class="field"><label data-i18n="defWeekly">默认周上限 ($)</label><input id="setDefWeekly" type="number" step="1" /></div>
          <div class="field"><label data-i18n="defCycle">默认周期上限 ($)</label><input id="setDefCycle" type="number" step="5" /></div>
        </div>
        <div class="row-3">
          <div class="field"><label data-i18n="resetDay">周期重置日 (1-28)</label><input id="setResetDay" type="number" min="1" max="28" /></div>
          <div class="field"><label data-i18n="warnPct">预警比例 (%)</label><input id="setWarnPct" type="number" min="10" max="100" /></div>
          <div class="field"><label data-i18n="offlineHrs">离线判定 (h)</label><input id="setOfflineHrs" type="number" min="1" max="720" /></div>
        </div>
        <div class="row-2">
          <div class="field">
            <label data-i18n="tzLbl">统计时区</label>
            <select id="setTimezone">
              <option value="480">UTC+8 (北京 / 新加坡 / 香港)</option>
              <option value="540">UTC+9 (东京 / 首尔)</option>
              <option value="0">UTC+0 (伦敦 / UTC)</option>
              <option value="-300">UTC-5 (美东 EST)</option>
              <option value="-480">UTC-8 (美西 PST)</option>
              <option value="60">UTC+1 (中欧 CET)</option>
            </select>
          </div>
          <div class="field"><label data-i18n="creditsRateLbl">Credits / $1 换算率</label><input id="setCreditsPerUsd" type="number" min="1" step="1" /></div>
        </div>
        <div class="field">
          <label data-i18n="viewKeyLbl">看板查看密码 (留空则公开，新邀请码自动携带)</label>
          <input id="setViewKey" placeholder="留空不加密" />
        </div>
        <div class="row-2">
          <div class="field">
            <label data-i18n="webhookTypeLbl">Webhook 类型</label>
            <select id="setWebhookType">
              <option value="auto">Auto (自动识别)</option>
              <option value="feishu">飞书 / Lark</option>
              <option value="dingtalk">钉钉</option>
              <option value="wecom">企业微信</option>
              <option value="telegram">Telegram</option>
              <option value="discord">Discord</option>
              <option value="generic">Generic JSON</option>
            </select>
          </div>
          <div class="field"><label>Webhook URL</label><input id="setWebhookUrl" placeholder="https://..." /></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="saveSettingsBtn" data-i18n="save">保存配置</button>
          <button class="btn" id="testWebhookBtn" data-i18n="testWebhook">发送测试通知</button>
        </div>
        <div id="settingsMsg" style="font-size:12px;margin-top:8px;color:var(--good)"></div>
      </div>

      <div class="section">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <h3 data-i18n="integrityTitle" style="margin-bottom:0">防篡改审计 &amp; 离线巡检</h3>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm" id="checkOfflineBtn" data-i18n="checkOffline">立即检查离线</button>
            <button class="btn btn-sm btn-danger" id="clearIntegrityBtn" data-i18n="clearIntegrity">清空记录</button>
          </div>
        </div>
        <div id="offlineCheckMsg" style="font-size:12px;margin-bottom:8px;color:var(--accent)"></div>
        <div id="adminIntegrityList" class="log-list"></div>
      </div>

      <div class="section">
        <h3 data-i18n="alertsTitle">近期告警流水</h3>
        <div id="adminAlertsList" class="log-list"></div>
      </div>
    </div>
  </div>
</div>

<script>
const I18N = {
  zh: {
    sub: '零隐私透明用量看板 · 桌面 IDE + CLI 双端同步',
    today: '今日', week: '近 7 天', cycle: '本周期', days30: '30 天', admin: '车主管理', guideBtn: '如何上车',
    exportCsv: '导出 CSV', lock: '锁定',
    leaderboard: '成员公平用量榜', colMember: '成员 / 同步状态', colUsd: '等值消耗',
    colCap: '约定上限进度', colTokens: 'Tokens / 轮次', colMix: '端 / 常用模型',
    hourlyTitle: '最近 24 小时全车活跃曲线', hourlySub: '方便大家自然错峰',
    modelTitle: '模型消耗结构', modelSub: '按等值 API 单价归一化',
    privacyNote: '隐私声明：客户端仅只读扫描本地 SQLite 数值元数据，绝不上传 Prompt、代码、路径或 Google 凭据。',
    kpiTotal: '全车等值消耗', kpiOnline: '采集端在线', kpiCaps: '约定上限状态', kpiCredits: '共享池水位',
    ok: '正常', warn: '逼近上限', over: '已超约定', online: '同步正常', offline: '离线',
    never: '尚未上报', emptyMembers: '还没有登记车位成员。车主可点击右上角「车主管理」创建成员并分发邀请码。',
    adminPanel: '车主管理后台', adminKeyLbl: '输入管理员密钥 (AGY_FAMILY_ADMIN_KEY)', unlock: '解锁后台',
    addMember: '新增成员车位（生成专属邀请码）', name: '昵称', color: '标识色',
    dailyCap: '日上限 ($)', weeklyCap: '周上限 ($)', cycleCap: '周期上限 ($)',
    genInvite: '创建成员并生成邀请码', memberList: '已登记成员',
    creditsTitle: '共享 AI Credits 水位记录（对账防偷跑）', creditsBal: '当前共享 Credits 余额', creditsNote: '备注',
    recordCredits: '记录当前水位', rulesTitle: '车队约定规则 & 群告警 Webhook',
    boardNameLbl: '看板标题', defDaily: '默认日上限 ($)', defWeekly: '默认周上限 ($)', defCycle: '默认周期上限 ($)',
    resetDay: '周期重置日 (1-28)', warnPct: '预警比例 (%)', offlineHrs: '离线判定 (h)',
    tzLbl: '统计时区', creditsRateLbl: 'Credits / $1 换算率', viewKeyLbl: '看板查看密码 (留空则公开，新邀请码自动携带)',
    webhookTypeLbl: 'Webhook 类型', integrityTitle: '防篡改审计 & 离线巡检', checkOffline: '立即检查离线', clearIntegrity: '清空记录', alertsTitle: '近期告警流水',
    save: '保存配置', testWebhook: '发送测试通知', edit: '编辑', pause: '停用', resume: '恢复',
    rotate: '重置码', del: '移除', saveMember: '保存修改', cancel: '取消',
    copyInvite: '复制邀请码', copied: '已复制！', pausedTag: '已停用',
    guideTitle: '车友 30 秒上车指南（零隐私泄露）',
  },
  en: {
    sub: 'Zero-privacy-leak fair-use board · Desktop IDE + CLI sync',
    today: 'Today', week: '7 Days', cycle: 'Cycle', days30: '30d', admin: 'Manager', guideBtn: 'How to Join',
    exportCsv: 'Export CSV', lock: 'Lock',
    leaderboard: 'Fair-Use Member Leaderboard', colMember: 'Member / Sync', colUsd: 'Est. API Spend',
    colCap: 'Agreed Cap Progress', colTokens: 'Tokens / Steps', colMix: 'Client / Top Models',
    hourlyTitle: 'Last 24h Family Activity', hourlySub: 'Helps members stagger peak usage',
    modelTitle: 'Model Mix', modelSub: 'Normalized by reference API rates',
    privacyNote: 'Privacy guarantee: clients read only numeric SQLite metadata — zero prompts, code, paths, or Google tokens leave your device.',
    kpiTotal: 'Family Est. Spend', kpiOnline: 'Clients Online', kpiCaps: 'Cap Guardrails', kpiCredits: 'Shared Credits',
    ok: 'OK', warn: 'Near Cap', over: 'Over Cap', online: 'Synced', offline: 'Offline',
    never: 'No sync yet', emptyMembers: 'No members yet. Click Manager above to add slots and share invite codes.',
    adminPanel: 'Family Manager Console', adminKeyLbl: 'Admin Key (AGY_FAMILY_ADMIN_KEY)', unlock: 'Unlock',
    addMember: 'Add Member Slot (Generate Invite)', name: 'Name', color: 'Color',
    dailyCap: 'Daily Cap ($)', weeklyCap: 'Weekly Cap ($)', cycleCap: 'Cycle Cap ($)',
    genInvite: 'Create & Generate Invite', memberList: 'Members',
    creditsTitle: 'Shared AI Credits Snapshot (Reconciliation)', creditsBal: 'Current AI Credits Balance', creditsNote: 'Note',
    recordCredits: 'Record Snapshot', rulesTitle: 'Fair-Use Caps & Webhook Alerts',
    boardNameLbl: 'Board Title', defDaily: 'Default Daily ($)', defWeekly: 'Default Weekly ($)', defCycle: 'Default Cycle ($)',
    resetDay: 'Cycle Reset Day (1-28)', warnPct: 'Warn %', offlineHrs: 'Offline Hours',
    tzLbl: 'Timezone', creditsRateLbl: 'Credits per $1', viewKeyLbl: 'Board View Key (optional; auto-embedded in new invites)',
    webhookTypeLbl: 'Webhook Type', integrityTitle: 'Integrity Audit & Offline Check', checkOffline: 'Check Offline Now', clearIntegrity: 'Clear Log', alertsTitle: 'Recent Alert Log',
    save: 'Save Settings', testWebhook: 'Test Webhook', edit: 'Edit', pause: 'Pause', resume: 'Resume',
    rotate: 'Rotate', del: 'Remove', saveMember: 'Save', cancel: 'Cancel',
    copyInvite: 'Copy Invite', copied: 'Copied!', pausedTag: 'Paused',
    guideTitle: '30-Second Member Onboarding (Zero Privacy Leak)',
  },
};

let lang = localStorage.getItem('agf_lang') || (navigator.language?.startsWith('zh') ? 'zh' : 'en');
let theme = localStorage.getItem('agf_theme') || 'dark';
let period = 'today';
let adminKey = sessionStorage.getItem('agf_admin_key') || '';
let expandedMemberId = null;
let latestInviteUri = '';
let adminMembersCache = [];

const searchParams = new URLSearchParams(location.search);
const searchKey = searchParams.get('key');
let urlKey = searchKey || localStorage.getItem('agf_view_key') || '';
if (searchKey) {
  localStorage.setItem('agf_view_key', searchKey);
  // Immediately scrub ?key= from the address bar so screenshots / history / Referer never leak the view key
  searchParams.delete('key');
  const nextQs = searchParams.toString();
  try {
    history.replaceState(null, '', location.pathname + (nextQs ? '?' + nextQs : '') + location.hash);
  } catch {}
}

const hashMeMatch = (location.hash || '').match(/me=([^&]+)/);
let myMemberId = hashMeMatch ? decodeURIComponent(hashMeMatch[1]) : (localStorage.getItem('agf_me_id') || '');
if (hashMeMatch) localStorage.setItem('agf_me_id', myMemberId);

function viewHeaders() {
  return urlKey ? { 'X-View-Key': urlKey } : {};
}

document.documentElement.dataset.theme = theme;
const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const esc = (s) => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmtUsd = (n) => '$' + (Number(n) || 0).toFixed(2);
const fmtTok = (n) => {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(n);
};
const fmtAgo = (ts) => {
  if (!ts) return t('never');
  const diff = Math.max(0, Date.now() - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === 'zh' ? '刚刚' : 'just now';
  if (m < 60) return lang === 'zh' ? m + ' 分钟前' : m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 24) return lang === 'zh' ? h + ' 小时前' : h + 'h ago';
  const d = Math.floor(h / 24);
  return lang === 'zh' ? d + ' 天前' : d + 'd ago';
};

async function copyText(str) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(str);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = str;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

function applyI18n() {
  document.getElementById('langBtn').textContent = lang === 'zh' ? 'EN' : '中文';
  document.getElementById('boardSub').textContent = t('sub');
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (I18N[lang][k]) el.textContent = I18N[lang][k];
  });
  renderGuideBody();
}

function renderGuideBody() {
  const el = document.getElementById('guideBody');
  if (!el) return;
  if (lang === 'zh') {
    el.innerHTML =
      '<div class="step-box"><strong>方式一：Antigravity 桌面版 IDE 扩展（推荐 · 零命令行）</strong>' +
      '<ol style="margin:6px 0 0 18px;color:var(--muted)">' +
      '<li>从 <a href="https://github.com/xy-tuoren/agy-family/releases/latest" target="_blank" rel="noreferrer">GitHub Releases</a> 下载最新 <code>agy-family-*.vsix</code>；</li>' +
      '<li>在 Antigravity IDE / VS Code 中运行 <code>Extensions: Install from VSIX...</code>（或拖入扩展面板）；</li>' +
      '<li>点击右下角状态栏 <strong>Join agy-family</strong>，粘贴车主发来的 <code>agyfam://join?d=...</code> 邀请码即可！</li>' +
      '</ol></div>' +
      '<div class="step-box"><strong>方式二：纯 CLI 车友（支持本地先审计再上车）</strong>' +
      '<div class="code-block mono"># 1. 零网络请求，先预览本机将要上报的脱敏 JSON\\nnode packages/cli/bin/agy-family.mjs sync --dry-run\\n\\n# 2. 粘贴邀请码加入并开启后台同步\\nnode packages/cli/bin/agy-family.mjs join "agyfam://join?d=..."\\nnode packages/cli/bin/agy-family.mjs sync --watch</div></div>' +
      '<div style="font-size:12px;color:var(--muted)">🔒 隐私承诺：扩展内置 WASM SQLite 仅只读解析数值统计（小时桶、模型、Token 计数），绝不接触 Prompt、回复、代码路径或 Google 账号凭据；IDE 内随时可点「查看最近上报 JSON」逐字节核验。</div>';
  } else {
    el.innerHTML =
      '<div class="step-box"><strong>Option 1: Antigravity Desktop IDE Extension (Recommended · Zero CLI)</strong>' +
      '<ol style="margin:6px 0 0 18px;color:var(--muted)">' +
      '<li>Download the latest <code>agy-family-*.vsix</code> from <a href="https://github.com/xy-tuoren/agy-family/releases/latest" target="_blank" rel="noreferrer">GitHub Releases</a>;</li>' +
      '<li>Install it via <code>Extensions: Install from VSIX...</code> in Antigravity IDE or VS Code;</li>' +
      '<li>Click <strong>Join agy-family</strong> in the bottom-right status bar and paste your <code>agyfam://join?d=...</code> invite code.</li>' +
      '</ol></div>' +
      '<div class="step-box"><strong>Option 2: Lightweight CLI</strong>' +
      '<div class="code-block mono"># 1. Audit exact sanitized JSON locally (zero network)\\nnode packages/cli/bin/agy-family.mjs sync --dry-run\\n\\n# 2. Join with your invite code & sync\\nnode packages/cli/bin/agy-family.mjs join "agyfam://join?d=..."\\nnode packages/cli/bin/agy-family.mjs sync --watch</div></div>' +
      '<div style="font-size:12px;color:var(--muted)">🔒 Privacy guarantee: only read-only numeric SQLite step metadata is scanned. Prompts, replies, file paths, and Google credentials never leave your device.</div>';
  }
}

async function fetchBoard() {
  const qs = new URLSearchParams({ period });
  const res = await fetch('/api/board?' + qs.toString(), { headers: viewHeaders() });
  if (res.status === 401 || res.status === 429) {
    const errJson = await res.json().catch(() => ({}));
    document.getElementById('app').innerHTML =
      '<div class="gate"><h2>' + esc(lang === 'zh' ? '需要车队查看码' : 'Board View Key Required') +
      '</h2><p style="color:var(--muted);margin:8px 0 14px">' +
      esc(res.status === 429 ? (errJson.error || 'Too many attempts, please retry shortly.') : (lang === 'zh' ? '该家庭组看板已开启查看密码保护。' : 'This board is protected by a shared view key.')) +
      '</p><div class="field"><input id="vk" type="password" placeholder="View Key" /></div>' +
      '<button class="btn btn-primary" id="vkSubmit">OK</button></div>';
    document.getElementById('vkSubmit').addEventListener('click', () => {
      const v = document.getElementById('vk').value.trim();
      localStorage.setItem('agf_view_key', v);
      location.reload();
    });
    return;
  }
  const data = await res.json();
  renderBoard(data);
  if (expandedMemberId) {
    loadMemberDetail(expandedMemberId);
  }
}

async function loadMemberDetail(memberId) {
  const box = document.getElementById('detail-cell-' + memberId);
  if (!box) return;
  box.innerHTML = '<div style="font-size:12px;color:var(--muted)">' + (lang === 'zh' ? '加载成员明细中...' : 'Loading member details...') + '</div>';
  const qs = new URLSearchParams({ period });
  try {
    const res = await fetch('/api/board/member/' + encodeURIComponent(memberId) + '?' + qs.toString(), { headers: viewHeaders() });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const caps = d.caps || {};
    const capItem = (lbl, used, cap, pct, st) =>
      '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:12px"><span>' + esc(lbl) + '</span><span class="mono">' + fmtUsd(used) + ' / ' + fmtUsd(cap) + ' (' + pct + '%)</span></div>' +
      '<div class="bar-track" style="width:100%;height:6px;margin-top:4px"><div class="bar-fill ' + esc(st) + '" style="width:' + Math.min(100, pct || 0) + '%"></div></div></div>';

    const maxD = Math.max(0.01, ...(d.daily7d || []).map((x) => x.usd));
    const bars7d = (d.daily7d || []).map((x) =>
      '<div class="mini-bar-col" title="' + esc(x.label) + ' · ' + fmtUsd(x.usd) + '"><div class="mini-bar" style="height:' + Math.max(4, Math.round((x.usd / maxD) * 100)) + '%;opacity:' + (x.usd > 0 ? '0.9' : '0.18') + '"></div><span style="font-size:9.5px;color:var(--dim)" class="mono">' + esc(x.label.slice(3)) + '</span></div>'
    ).join('');

    const modRows = (d.modelBreakdown || []).length
      ? d.modelBreakdown.slice(0, 6).map((m) =>
          '<div class="model-row" style="font-size:12px;margin-bottom:5px"><span>' + esc(m.model) + (m.isEstimated ? ' <span class="pill est">est.</span>' : '') + '</span><span class="mono">' + fmtUsd(m.usd) + ' (' + m.sharePct + '%)</span></div>'
        ).join('')
      : '<div style="font-size:12px;color:var(--dim)">' + (lang === 'zh' ? '该窗口暂无模型消耗' : 'No models in this window') + '</div>';

    box.innerHTML =
      '<div class="detail-grid">' +
        '<div class="detail-box"><h4>' + (lang === 'zh' ? '三档约定上限进度' : 'Agreed Cap Guardrails') + '</h4>' +
          capItem(lang === 'zh' ? '今日' : 'Daily', caps.dailyUsedUsd, caps.dailyCapUsd, caps.dailyPct, caps.dailyStatus) +
          capItem(lang === 'zh' ? '近 7 天' : '7 Days', caps.weeklyUsedUsd, caps.weeklyCapUsd, caps.weeklyPct, caps.weeklyStatus) +
          capItem(lang === 'zh' ? '本周期' : 'Cycle', caps.cycleUsedUsd, caps.cycleCapUsd, caps.cyclePct, caps.cycleStatus) +
        '</div>' +
        '<div class="detail-box"><h4>' + (lang === 'zh' ? '近 7 天每日走势' : '7-Day Daily Trend') + '</h4>' +
          '<div class="mini-bars">' + bars7d + '</div>' +
          '<div style="font-size:11.5px;color:var(--dim);margin-top:8px" class="mono">IDE ' + fmtUsd(d.sources?.desktopUsd) + ' · CLI ' + fmtUsd(d.sources?.cliUsd) + ' · ' + (d.deviceCount || 0) + (lang === 'zh' ? ' 台设备' : ' devices') + '</div>' +
        '</div>' +
        '<div class="detail-box"><h4>' + (lang === 'zh' ? '模型消耗明细' : 'Model Breakdown') + '</h4>' + modRows + '</div>' +
      '</div>';
  } catch (e) {
    box.innerHTML = '<div style="font-size:12px;color:var(--danger)">' + esc(e.message) + '</div>';
  }
}

function renderBoard(d) {
  document.getElementById('boardTitle').textContent = d.boardTitle || 'Antigravity Family Board';
  document.title = (d.boardTitle || 'Antigravity Family Board') + ' — agy-family';
  document.getElementById('updatedLine').textContent = (lang === 'zh' ? '更新于 ' : 'Updated ') + new Date(d.generatedAt).toLocaleTimeString();
  document.getElementById('rulesLine').textContent =
    lang === 'zh'
      ? '默认约定上限：日 ' + fmtUsd(d.rules.defaultDailyCapUsd) + ' · 周 ' + fmtUsd(d.rules.defaultWeeklyCapUsd) + ' · 周期 ' + fmtUsd(d.rules.defaultCycleCapUsd) + '（每月 ' + d.rules.cycleResetDay + ' 日重置 · ' + d.rules.warnPct + '% 预警 · 点击行查看明细）'
      : 'Default caps: Daily ' + fmtUsd(d.rules.defaultDailyCapUsd) + ' · Weekly ' + fmtUsd(d.rules.defaultWeeklyCapUsd) + ' · Cycle ' + fmtUsd(d.rules.defaultCycleCapUsd) + ' (resets day ' + d.rules.cycleResetDay + ', warn @ ' + d.rules.warnPct + '% · click row for details)';

  // Reconciliation banner
  const rec = d.creditsReconciliation || {};
  const banner = document.getElementById('reconcileBanner');
  if (rec.unattributedWarning) {
    banner.className = 'banner show';
    const offlineNames = (rec.offlineDuringWindow || []).map((x) => x.name).join('、') || (lang === 'zh' ? '无' : 'none');
    const zeroOnlineNames = (rec.zeroReportedOnlineDuringWindow || []).map((x) => x.name).join('、') || (lang === 'zh' ? '无' : 'none');
    banner.innerHTML =
      '<div><strong>' + (lang === 'zh' ? '⚠ 共享 AI Credits 对账异常（检测到未归因消耗）' : '⚠ Unattributed Shared Credits Drop Detected') + '</strong><div style="font-size:12px;color:var(--muted);margin-top:3px">' +
      (lang === 'zh'
        ? '两次水位记录间共享池减少 ' + rec.deltaCredits + ' Credits（约 ' + fmtUsd(rec.expectedUsdFromDrop) + '），但同窗口全员仅上报 ' + fmtUsd(rec.reportedUsd) + '。期间离线：' + esc(offlineNames) + ' · 在线但 0 上报：' + esc(zeroOnlineNames)
        : 'Shared pool dropped by ' + rec.deltaCredits + ' credits (~' + fmtUsd(rec.expectedUsdFromDrop) + ') while members reported only ' + fmtUsd(rec.reportedUsd) + '. Offline: ' + esc(offlineNames) + ' · Online with $0 reported: ' + esc(zeroOnlineNames)) +
      '</div></div>';
  } else if (rec.hasSnapshots && rec.previous) {
    banner.className = 'banner show ok';
    banner.innerHTML =
      '<div style="font-size:12.5px"><strong>✓ ' + (lang === 'zh' ? '共享池对账正常' : 'Shared Pool Reconciled') + '</strong> · ' +
      (lang === 'zh'
        ? '当前余额 ' + rec.latest.balance + ' Credits（较上次变化 ' + (rec.deltaCredits >= 0 ? '-' + rec.deltaCredits : '+' + Math.abs(rec.deltaCredits)) + '，同窗口全员上报 ' + fmtUsd(rec.reportedUsd) + '）'
        : 'Balance ' + rec.latest.balance + ' credits (delta ' + (rec.deltaCredits >= 0 ? '-' + rec.deltaCredits : '+' + Math.abs(rec.deltaCredits)) + ', reported ' + fmtUsd(rec.reportedUsd) + ')') +
      '</div>';
  } else {
    banner.className = 'banner';
  }

  // KPIs
  const s = d.summary;
  const kpiCapColor = s.overCapCount > 0 ? 'var(--danger)' : s.warnCapCount > 0 ? 'var(--warn)' : 'var(--good)';
  document.getElementById('kpiGrid').innerHTML = [
    {
      l: t('kpiTotal'), v: fmtUsd(s.totalUsd),
      sub: fmtTok(s.totalTokens) + ' tok · ' + s.totalSteps + (lang === 'zh' ? ' 轮' : ' steps'),
    },
    {
      l: t('kpiOnline'), v: s.onlineCount + ' / ' + s.memberCount,
      sub: lang === 'zh' ? '近 ' + d.rules.offlineAlertHours + 'h 内有同步' : 'synced within ' + d.rules.offlineAlertHours + 'h',
    },
    {
      l: t('kpiCaps'),
      v: s.overCapCount > 0 ? (lang === 'zh' ? s.overCapCount + ' 人超限' : s.overCapCount + ' over') : s.warnCapCount > 0 ? (lang === 'zh' ? s.warnCapCount + ' 人预警' : s.warnCapCount + ' near') : (lang === 'zh' ? '全部合规' : 'All healthy'),
      color: kpiCapColor,
      sub: lang === 'zh' ? '合计约定上限 ' + fmtUsd(s.totalCapUsd) : 'combined cap ' + fmtUsd(s.totalCapUsd),
    },
    {
      l: t('kpiCredits'),
      v: rec.latest ? String(rec.latest.balance) : '—',
      sub: rec.latest ? (rec.latest.note || fmtAgo(rec.latest.recorded_at)) : (lang === 'zh' ? '可在后台记录余额对账' : 'record in Manager console'),
    },
  ].map((k) =>
    '<div class="kpi"><div class="kpi-label">' + esc(k.l) + '</div><div class="kpi-val mono"' + (k.color ? ' style="color:' + k.color + '"' : '') + '>' + esc(k.v) + '</div><div class="kpi-sub">' + esc(k.sub) + '</div></div>'
  ).join('');

  // Members table
  const tbody = document.getElementById('memberRows');
  if (!d.members || d.members.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="empty">' +
      '<div style="max-width:540px;margin:0 auto;text-align:left">' +
        '<div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:8px">' +
          esc(lang === 'zh' ? '欢迎使用 agy-family · 3 步完成车队建房' : 'Welcome to agy-family · 3-Step Family Setup') +
        '</div>' +
        '<div style="font-size:12.5px;color:var(--muted);line-height:1.7">' +
          (lang === 'zh'
            ? '1. 点击下方按钮解锁「车主管理」后台（输入 AGY_FAMILY_ADMIN_KEY）；<br/>2. 创建成员车位并复制专属邀请码（或一键唤起 IDE 链接）发给车友；<br/>3. 车友安装扩展后 30 秒上车，看板即刻自动开始公平统计与限额守护。'
            : '1. Unlock the Manager Console below with AGY_FAMILY_ADMIN_KEY;<br/>2. Add member slots and send each member their invite code or 1-click IDE link;<br/>3. Members sync automatically every 3 minutes with zero privacy leakage.') +
        '</div>' +
        '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-primary" id="emptyOpenAdminBtn">' + esc(lang === 'zh' ? '解锁车主管理，创建第一位成员' : 'Open Manager Console') + '</button>' +
          '<button class="btn" id="emptyOpenGuideBtn">' + esc(t('guideBtn')) + '</button>' +
        '</div>' +
      '</div></td></tr>';
    document.getElementById('emptyOpenAdminBtn')?.addEventListener('click', () => document.getElementById('adminBtn').click());
    document.getElementById('emptyOpenGuideBtn')?.addEventListener('click', () => document.getElementById('guideBtn').click());
  } else {
    tbody.innerHTML = d.members.map((m) => {
      const barW = Math.min(100, m.capPct || 0);
      const statusText = t(m.capStatus);
      const isExpanded = expandedMemberId === m.id;
      const isMe = Boolean(myMemberId && m.id === myMemberId);
      const srcPills = [];
      if (m.sources.desktopUsd > 0) srcPills.push('<span class="pill">IDE ' + fmtUsd(m.sources.desktopUsd) + '</span>');
      if (m.sources.cliUsd > 0) srcPills.push('<span class="pill">CLI ' + fmtUsd(m.sources.cliUsd) + '</span>');
      const modelPills = (m.topModels || []).slice(0, 2).map((x) =>
        '<span class="pill' + (x.isEstimated ? ' est' : '') + '">' + esc(x.model) + (x.isEstimated ? ' est.' : '') + '</span>'
      ).join('');
      const meBadge = isMe ? ' <span class="pill ok">' + (lang === 'zh' ? '我' : 'You') + '</span>' : '';
      const integrityBadge = m.integrityFlags7d > 0
        ? ' <span class="pill over" title="' + esc(lang === 'zh' ? '近 7 天检测到上报回退或本地库异常减少，服务端已保留高水位' : 'Rollback or local DB shrink detected in last 7d; high-water mark preserved') + '">' + (lang === 'zh' ? '⚠ 异常 ' : '⚠ Audit ') + m.integrityFlags7d + '</span>'
        : '';
      let rowHtml = '<tr class="member-row' + (isMe ? ' is-me' : '') + '" data-member-id="' + esc(m.id) + '">' +
        '<td><div class="member-cell"><span class="avatar" style="background:' + esc(m.color) + '"></span><div><div class="member-name"><span class="chev' + (isExpanded ? ' open' : '') + '">▶</span>' + esc(m.name) + meBadge + integrityBadge + '</div><div class="heartbeat"><span class="dot ' + (m.online ? 'on' : 'off') + '"></span>' + esc(m.online ? t('online') : t('offline')) + ' · ' + esc(fmtAgo(m.lastSeenAt)) + '</div></div></div></td>' +
        '<td class="mono"><strong>' + fmtUsd(m.usedUsd) + '</strong><div style="font-size:11.5px;color:var(--dim)">' + m.sharePct + '% ' + (lang === 'zh' ? '占比' : 'share') + '</div></td>' +
        '<td><div style="display:flex;align-items:center;gap:8px"><div class="bar-track"><div class="bar-fill ' + esc(m.capStatus) + '" style="width:' + barW + '%"></div></div><span class="pill ' + esc(m.capStatus) + '">' + esc(statusText) + '</span></div><div class="mono" style="font-size:11.5px;color:var(--dim);margin-top:4px">' + (m.capUsd > 0 ? m.capPct + '% · ' + fmtUsd(m.usedUsd) + ' / ' + fmtUsd(m.capUsd) : '—') + '</div></td>' +
        '<td class="mono">' + fmtTok(m.usedTokens) + '<div style="font-size:11.5px;color:var(--dim)">' + m.steps + (lang === 'zh' ? ' 轮' : ' steps') + (m.deviceCount > 1 ? ' · ' + m.deviceCount + (lang === 'zh' ? ' 台设备' : ' devices') : '') + '</div></td>' +
        '<td>' + srcPills.join('') + modelPills + '</td>' +
      '</tr>';
      if (isExpanded) {
        rowHtml += '<tr class="detail-row"><td colspan="5" id="detail-cell-' + esc(m.id) + '"></td></tr>';
      }
      return rowHtml;
    }).join('');
  }

  // 24h chart
  const maxUsd = Math.max(0.01, ...(d.hourly || []).map((h) => h.usd));
  const offsetMs = (d.rules.timezoneOffsetMin || 0) * 60000;
  document.getElementById('hourlyChart').innerHTML = (d.hourly || []).map((h, idx) => {
    const pct = Math.max(3, Math.round((h.usd / maxUsd) * 100));
    const hr = new Date(h.hourMs + offsetMs).getUTCHours();
    const lbl = idx % 3 === 0 ? String(hr).padStart(2, '0') : '';
    return '<div class="col-wrap" title="' + String(hr).padStart(2, '0') + ':00 · ' + fmtUsd(h.usd) + ' · ' + fmtTok(h.tokens) + ' tok"><div class="col-bar" style="height:' + pct + '%;opacity:' + (h.usd > 0 ? '0.9' : '0.18') + '"></div><div class="col-lbl mono">' + lbl + '</div></div>';
  }).join('');

  // Model breakdown
  const ml = document.getElementById('modelList');
  if (!d.modelBreakdown || d.modelBreakdown.length === 0) {
    ml.innerHTML = '<div style="color:var(--dim);font-size:12.5px">' + (lang === 'zh' ? '当前时间窗口暂无模型记录' : 'No model usage in this window yet') + '</div>';
  } else {
    ml.innerHTML = d.modelBreakdown.slice(0, 6).map((m) =>
      '<div><div class="model-row"><span>' + esc(m.model) + (m.isEstimated ? ' <span class="pill est">est.</span>' : '') + '</span><span class="mono">' + fmtUsd(m.usd) + ' <span style="color:var(--dim)">(' + m.sharePct + '%)</span></span></div><div class="bar-track" style="width:100%;margin-top:5px;height:6px"><div class="bar-fill ok" style="width:' + Math.min(100, m.sharePct) + '%;background:var(--accent)"></div></div></div>'
    ).join('');
  }
}

// Admin API helpers
async function adminReq(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey, ...(opts.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'HTTP ' + res.status);
  return json;
}

function showInvite(uri, name) {
  latestInviteUri = uri;
  const ideLaunchUri = uri.startsWith('agyfam://join')
    ? 'vscode://agy-family.agy-family/join' + uri.slice('agyfam://join'.length)
    : uri;
  const box = document.getElementById('newInviteOut');
  box.style.display = 'block';
  box.innerHTML =
    '<div style="margin-bottom:6px;color:var(--accent)"><strong>' + esc(name) + '</strong> — ' +
    (lang === 'zh' ? '专属邀请码（仅显示一次，发给车友粘贴到扩展或点一键链接即可）' : 'Invite code (shown once — send to member)') + '</div>' +
    '<div id="inviteUriText">' + esc(uri) + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn btn-sm btn-primary" id="copyInviteBtn">' + esc(t('copyInvite')) + '</button>' +
      '<button class="btn btn-sm" id="copyIdeLinkBtn">' + esc(lang === 'zh' ? '复制一键拉起 IDE 链接' : 'Copy 1-Click IDE Link') + '</button>' +
    '</div>';
  document.getElementById('copyInviteBtn').addEventListener('click', async (ev) => {
    try {
      await copyText(latestInviteUri);
      ev.currentTarget.textContent = t('copied');
    } catch {
      ev.currentTarget.textContent = 'Select & Copy';
    }
  });
  document.getElementById('copyIdeLinkBtn').addEventListener('click', async (ev) => {
    try {
      await copyText(ideLaunchUri);
      ev.currentTarget.textContent = t('copied');
    } catch {
      ev.currentTarget.textContent = 'Select & Copy';
    }
  });
}

async function loadAdmin() {
  const data = await adminReq('/api/admin/overview');
  document.getElementById('adminAuthBox').style.display = 'none';
  document.getElementById('adminContent').style.display = 'block';
  document.getElementById('adminLockBtn').style.display = 'inline-block';

  document.getElementById('setBoardTitle').value = data.settings.boardTitle || '';
  document.getElementById('setDefDaily').value = data.settings.defaultDailyCapUsd ?? 10;
  document.getElementById('setDefWeekly').value = data.settings.defaultWeeklyCapUsd ?? 50;
  document.getElementById('setDefCycle').value = data.settings.defaultCycleCapUsd ?? 150;
  document.getElementById('setResetDay').value = data.settings.cycleResetDay ?? 1;
  document.getElementById('setWarnPct').value = data.settings.warnPct ?? 80;
  document.getElementById('setOfflineHrs').value = data.settings.offlineAlertHours ?? 48;
  const tzSel = document.getElementById('setTimezone');
  const tzVal = String(data.settings.timezoneOffsetMin ?? 480);
  if (!Array.from(tzSel.options).some((o) => o.value === tzVal)) {
    const opt = document.createElement('option');
    opt.value = tzVal;
    opt.textContent = 'UTC' + (Number(tzVal) >= 0 ? '+' : '') + (Number(tzVal) / 60);
    tzSel.appendChild(opt);
  }
  tzSel.value = tzVal;
  document.getElementById('setCreditsPerUsd').value = data.settings.creditsPerUsd ?? 100;
  document.getElementById('setViewKey').value = data.settings.boardViewKey || '';
  document.getElementById('setWebhookType').value = data.settings.webhookType || 'auto';
  document.getElementById('setWebhookUrl').value = data.settings.webhookUrl || '';

  adminMembersCache = data.members || [];
  const list = document.getElementById('adminMemberList');
  if (!adminMembersCache.length) {
    list.innerHTML = '<div style="color:var(--dim);font-size:12px">' + (lang === 'zh' ? '暂无成员' : 'No members') + '</div>';
  } else {
    list.innerHTML = adminMembersCache.map((m) => {
      const paused = !m.active;
      const capHint = [
        m.daily_cap_usd != null ? 'D:$' + m.daily_cap_usd : '',
        m.weekly_cap_usd != null ? 'W:$' + m.weekly_cap_usd : '',
        m.cycle_cap_usd != null ? 'C:$' + m.cycle_cap_usd : '',
      ].filter(Boolean).join(' · ');
      return '<div class="member-admin-card" data-mid="' + esc(m.id) + '">' +
        '<div class="member-admin-row">' +
          '<div><span class="avatar" style="background:' + esc(m.color) + ';display:inline-block;margin-right:7px"></span><strong>' + esc(m.name) + '</strong>' +
          (paused ? ' <span class="pill warn">' + esc(t('pausedTag')) + '</span>' : '') +
          '<div style="font-size:11px;color:var(--dim)" class="mono">' + esc(fmtAgo(m.last_seen_at)) + (capHint ? ' · ' + esc(capHint) : '') + '</div></div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
            '<button class="btn btn-sm" data-act="edit" data-id="' + esc(m.id) + '">' + esc(t('edit')) + '</button>' +
            '<button class="btn btn-sm" data-act="toggle" data-id="' + esc(m.id) + '" data-active="' + (m.active ? '1' : '0') + '">' + esc(paused ? t('resume') : t('pause')) + '</button>' +
            '<button class="btn btn-sm" data-act="rotate" data-id="' + esc(m.id) + '">' + esc(t('rotate')) + '</button>' +
            '<button class="btn btn-sm btn-danger" data-act="delete" data-id="' + esc(m.id) + '">' + esc(t('del')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="member-edit-form" id="edit-form-' + esc(m.id) + '">' +
          '<div class="row-2">' +
            '<div class="field"><label>' + esc(t('name')) + '</label><input data-f="name" value="' + esc(m.name) + '" /></div>' +
            '<div class="field"><label>' + esc(t('color')) + '</label><input data-f="color" type="color" value="' + esc(m.color || '#38bdf8') + '" style="height:35px;padding:3px;" /></div>' +
          '</div>' +
          '<div class="row-3">' +
            '<div class="field"><label>' + esc(t('dailyCap')) + '</label><input data-f="daily" type="number" step="0.5" placeholder="默认" value="' + (m.daily_cap_usd ?? '') + '" /></div>' +
            '<div class="field"><label>' + esc(t('weeklyCap')) + '</label><input data-f="weekly" type="number" step="1" placeholder="默认" value="' + (m.weekly_cap_usd ?? '') + '" /></div>' +
            '<div class="field"><label>' + esc(t('cycleCap')) + '</label><input data-f="cycle" type="number" step="5" placeholder="默认" value="' + (m.cycle_cap_usd ?? '') + '" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:6px">' +
            '<button class="btn btn-sm btn-primary" data-act="save-edit" data-id="' + esc(m.id) + '">' + esc(t('saveMember')) + '</button>' +
            '<button class="btn btn-sm" data-act="cancel-edit" data-id="' + esc(m.id) + '">' + esc(t('cancel')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // Render credits snapshots history
  const snaps = data.snapshots || [];
  const snapEl = document.getElementById('adminSnapshotsList');
  if (!snaps.length) {
    snapEl.innerHTML = '<div style="font-size:12px;color:var(--dim)">' + (lang === 'zh' ? '暂无水位记录' : 'No snapshots recorded yet') + '</div>';
  } else {
    snapEl.innerHTML = snaps.slice(0, 8).map((s) =>
      '<div class="log-row"><div><strong class="mono">' + esc(s.balance) + ' Credits</strong>' + (s.note ? ' · ' + esc(s.note) : '') +
      '<div style="font-size:11px;color:var(--dim)">' + esc(new Date(s.recorded_at).toLocaleString()) + '</div></div>' +
      '<button class="btn btn-sm btn-danger" data-del-snap="' + esc(s.id) + '">✕</button></div>'
    ).join('');
  }

  // Render integrity audit events
  const intEvents = data.integrityEvents || [];
  const intEl = document.getElementById('adminIntegrityList');
  if (!intEvents.length) {
    intEl.innerHTML = '<div style="font-size:12px;color:var(--good)">' + (lang === 'zh' ? '✓ 暂无回退或删库异常记录（服务端高水位锁保护中）' : '✓ No rollback or DB-shrink anomalies (high-water lock active)') + '</div>';
  } else {
    intEl.innerHTML = intEvents.slice(0, 12).map((ev) =>
      '<div class="log-row"><div><span class="pill ' + (ev.severity === 'high' ? 'over' : 'warn') + '">' + esc(ev.kind) + '</span> ' + esc(ev.summary) +
      '<div style="font-size:11px;color:var(--dim)" class="mono">' + esc(new Date(ev.detected_at).toLocaleString()) + '</div></div>' +
      '<button class="btn btn-sm btn-danger" data-del-int="' + esc(ev.id) + '">✕</button></div>'
    ).join('');
  }

  // Render recent alert log
  const alerts = data.alerts || [];
  const alertEl = document.getElementById('adminAlertsList');
  if (!alerts.length) {
    alertEl.innerHTML = '<div style="font-size:12px;color:var(--dim)">' + (lang === 'zh' ? '暂无告警记录' : 'No alerts fired yet') + '</div>';
  } else {
    alertEl.innerHTML = alerts.slice(0, 10).map((a) =>
      '<div class="log-row"><div><div style="font-weight:600">' + esc(a.summary) + '</div><div style="font-size:11px;color:var(--dim)" class="mono">' + esc(a.kind) + ' · ' + esc(new Date(a.sent_at).toLocaleString()) + '</div></div></div>'
    ).join('');
  }
}

// Event delegation for leaderboard row drill-down
document.getElementById('memberRows').addEventListener('click', (e) => {
  const row = e.target.closest('tr.member-row');
  if (!row) return;
  const id = row.getAttribute('data-member-id');
  if (!id) return;
  expandedMemberId = expandedMemberId === id ? null : id;
  fetchBoard();
});

// Event delegation for admin member actions
document.getElementById('adminMemberList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const act = btn.getAttribute('data-act');
  const id = btn.getAttribute('data-id');
  if (!id) return;

  if (act === 'edit') {
    const form = document.getElementById('edit-form-' + id);
    if (form) form.classList.toggle('open');
    return;
  }
  if (act === 'cancel-edit') {
    const form = document.getElementById('edit-form-' + id);
    if (form) form.classList.remove('open');
    return;
  }
  if (act === 'save-edit') {
    const form = document.getElementById('edit-form-' + id);
    if (!form) return;
    const val = (f) => form.querySelector('[data-f="' + f + '"]').value;
    const numOrNull = (f) => { const v = val(f); return v === '' ? null : Number(v); };
    await adminReq('/api/admin/members/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({
        name: val('name').trim(),
        color: val('color'),
        dailyCapUsd: numOrNull('daily'),
        weeklyCapUsd: numOrNull('weekly'),
        cycleCapUsd: numOrNull('cycle'),
      }),
    });
    await loadAdmin();
    await fetchBoard();
    return;
  }
  if (act === 'toggle') {
    const isActive = btn.getAttribute('data-active') === '1';
    await adminReq('/api/admin/members/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ active: !isActive }),
    });
    await loadAdmin();
    await fetchBoard();
    return;
  }
  if (act === 'rotate') {
    const res = await adminReq('/api/admin/members/' + encodeURIComponent(id) + '/rotate', { method: 'POST' });
    showInvite(res.inviteUri, res.member.name);
    return;
  }
  if (act === 'delete') {
    if (!confirm(lang === 'zh' ? '确认移除该成员并清空其统计数据？' : 'Remove this member and their usage buckets?')) return;
    await adminReq('/api/admin/members/' + encodeURIComponent(id), { method: 'DELETE' });
    if (expandedMemberId === id) expandedMemberId = null;
    await loadAdmin();
    await fetchBoard();
  }
});

// Delete mistyped credits snapshot
document.getElementById('adminSnapshotsList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-del-snap]');
  if (!btn) return;
  const id = btn.getAttribute('data-del-snap');
  if (!confirm(lang === 'zh' ? '删除这条水位记录？' : 'Delete this credits snapshot?')) return;
  await adminReq('/api/admin/credits/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadAdmin();
  await fetchBoard();
});

// Dismiss single integrity event
document.getElementById('adminIntegrityList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-del-int]');
  if (!btn) return;
  const id = btn.getAttribute('data-del-int');
  await adminReq('/api/admin/integrity/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadAdmin();
  await fetchBoard();
});

document.getElementById('clearIntegrityBtn').addEventListener('click', async () => {
  if (!confirm(lang === 'zh' ? '清空全部防篡改审计记录？' : 'Clear all integrity audit events?')) return;
  await adminReq('/api/admin/integrity/clear', { method: 'POST' });
  await loadAdmin();
  await fetchBoard();
});

document.getElementById('checkOfflineBtn').addEventListener('click', async () => {
  const res = await adminReq('/api/admin/check-offline', { method: 'POST' });
  const msg = document.getElementById('offlineCheckMsg');
  if (!res.offlineCount) {
    msg.style.color = 'var(--good)';
    msg.textContent = lang === 'zh' ? '✓ 全员在线（均在 ' + res.thresholdHours + 'h 阈值内）' : '✓ All members online within ' + res.thresholdHours + 'h';
  } else {
    msg.style.color = 'var(--warn)';
    const names = (res.offlineMembers || []).map((m) => m.name + '(' + m.offlineHours + 'h)').join('、');
    msg.textContent = lang === 'zh'
      ? '⚠ 发现 ' + res.offlineCount + ' 人离线：' + names + (res.alertedMembers?.length ? '（已触发提醒）' : '（今日已提醒过）')
      : '⚠ ' + res.offlineCount + ' offline: ' + names;
  }
  await loadAdmin();
});

// Top controls wiring
document.querySelectorAll('#periodTabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#periodTabs button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    period = btn.dataset.p;
    fetchBoard();
  });
});
document.getElementById('exportCsvBtn').addEventListener('click', async () => {
  const qs = new URLSearchParams({ period });
  try {
    const res = await fetch('/api/board/export.csv?' + qs.toString(), { headers: viewHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = 'agy-family-' + period + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
  } catch {}
});
document.getElementById('guideBtn').addEventListener('click', () => {
  renderGuideBody();
  document.getElementById('guideOverlay').classList.add('open');
});
document.getElementById('closeGuide').addEventListener('click', () => {
  document.getElementById('guideOverlay').classList.remove('open');
});
document.getElementById('guideOverlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) document.getElementById('guideOverlay').classList.remove('open');
});
document.getElementById('langBtn').addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('agf_lang', lang);
  applyI18n();
  fetchBoard();
});
document.getElementById('themeBtn').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('agf_theme', theme);
  document.documentElement.dataset.theme = theme;
});
document.getElementById('adminBtn').addEventListener('click', () => {
  document.getElementById('adminOverlay').classList.add('open');
  if (adminKey) loadAdmin().catch(() => { adminKey = ''; });
});
document.getElementById('closeAdmin').addEventListener('click', () => {
  document.getElementById('adminOverlay').classList.remove('open');
});
document.getElementById('adminLockBtn').addEventListener('click', () => {
  adminKey = '';
  sessionStorage.removeItem('agf_admin_key');
  document.getElementById('adminContent').style.display = 'none';
  document.getElementById('adminAuthBox').style.display = 'block';
  document.getElementById('adminLockBtn').style.display = 'none';
  document.getElementById('adminKeyInput').value = '';
});
document.getElementById('adminLoginBtn').addEventListener('click', async () => {
  adminKey = document.getElementById('adminKeyInput').value.trim();
  document.getElementById('adminAuthErr').textContent = '';
  try {
    await loadAdmin();
    sessionStorage.setItem('agf_admin_key', adminKey);
  } catch (e) {
    adminKey = '';
    document.getElementById('adminAuthErr').textContent = e.message;
  }
});
document.getElementById('adminKeyInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('adminLoginBtn').click();
});
document.getElementById('createMemberBtn').addEventListener('click', async () => {
  const name = document.getElementById('newMemberName').value.trim();
  if (!name) return;
  const numOrNull = (id) => { const v = document.getElementById(id).value; return v === '' ? null : Number(v); };
  const res = await adminReq('/api/admin/members', {
    method: 'POST',
    body: JSON.stringify({
      name,
      color: document.getElementById('newMemberColor').value,
      dailyCapUsd: numOrNull('newDailyCap'),
      weeklyCapUsd: numOrNull('newWeeklyCap'),
      cycleCapUsd: numOrNull('newCycleCap'),
    }),
  });
  document.getElementById('newMemberName').value = '';
  showInvite(res.inviteUri, res.member.name);
  await loadAdmin();
  await fetchBoard();
});
document.getElementById('recordCreditsBtn').addEventListener('click', async () => {
  const balance = Number(document.getElementById('creditsBalance').value);
  if (!Number.isFinite(balance)) return;
  const note = document.getElementById('creditsNote').value.trim();
  await adminReq('/api/admin/credits', { method: 'POST', body: JSON.stringify({ balance, note }) });
  document.getElementById('creditsBalance').value = '';
  document.getElementById('creditsNote').value = '';
  document.getElementById('creditsMsg').textContent = lang === 'zh' ? '✓ 已记录并完成对账' : '✓ Snapshot recorded';
  await loadAdmin();
  await fetchBoard();
});
document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
  const nextViewKey = document.getElementById('setViewKey').value.trim();
  await adminReq('/api/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify({
      boardTitle: document.getElementById('setBoardTitle').value.trim(),
      defaultDailyCapUsd: Number(document.getElementById('setDefDaily').value),
      defaultWeeklyCapUsd: Number(document.getElementById('setDefWeekly').value),
      defaultCycleCapUsd: Number(document.getElementById('setDefCycle').value),
      cycleResetDay: Number(document.getElementById('setResetDay').value),
      warnPct: Number(document.getElementById('setWarnPct').value),
      offlineAlertHours: Number(document.getElementById('setOfflineHrs').value),
      timezoneOffsetMin: Number(document.getElementById('setTimezone').value),
      creditsPerUsd: Number(document.getElementById('setCreditsPerUsd').value),
      boardViewKey: nextViewKey,
      webhookType: document.getElementById('setWebhookType').value,
      webhookUrl: document.getElementById('setWebhookUrl').value.trim(),
    }),
  });
  if (nextViewKey) {
    urlKey = nextViewKey;
    localStorage.setItem('agf_view_key', nextViewKey);
  }
  document.getElementById('settingsMsg').textContent = lang === 'zh' ? '✓ 已保存' : '✓ Saved';
  await fetchBoard();
});
document.getElementById('testWebhookBtn').addEventListener('click', async () => {
  const res = await adminReq('/api/admin/webhook-test', { method: 'POST' });
  document.getElementById('settingsMsg').textContent = res.sent ? '✓ Webhook OK' : ('✗ ' + (res.error || res.reason || 'Failed'));
});

applyI18n();
fetchBoard();
setInterval(fetchBoard, 60000);
</script>
</body>
</html>`;
}
