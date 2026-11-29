// Clean, zero-CDN, responsive Public Transparent Family Board + Admin Drawer UI.
// Supports dark/light theme toggle, zh-CN / EN bilingual toggle, zero external assets.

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
    border: none; background: transparent; color: var(--muted); padding: 5px 11px;
    border-radius: 6px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .seg button.active { background: var(--accent); color: #04131f; }
  [data-theme="light"] .seg button.active { color: #ffffff; }
  .btn {
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    padding: 6px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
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
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left; font-size: 11.5px; color: var(--muted); font-weight: 600;
    padding: 10px 16px; border-bottom: 1px solid var(--border); white-space: nowrap;
  }
  td {
    padding: 13px 16px; border-bottom: 1px solid var(--border); vertical-align: middle;
  }
  tr:last-child td { border-bottom: none; }
  .member-cell { display: flex; align-items: center; gap: 10px; }
  .avatar {
    width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
  }
  .member-name { font-weight: 700; }
  .heartbeat { font-size: 11.5px; color: var(--dim); display: flex; align-items: center; gap: 5px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  .dot.on { background: var(--good); }
  .dot.off { background: var(--dim); }
  .bar-track {
    width: 170px; height: 8px; border-radius: 99px; background: var(--bar-track);
    overflow: hidden; position: relative;
  }
  .bar-fill { height: 100%; border-radius: 99px; transition: width 0.25s ease; }
  .bar-fill.ok { background: var(--good); }
  .bar-fill.warn { background: var(--warn); }
  .bar-fill.over { background: var(--danger); }
  .pill {
    display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 11px; font-weight: 600;
    border: 1px solid var(--border); color: var(--muted); margin-right: 4px;
  }
  .pill.ok { color: var(--good); border-color: rgba(52,211,153,0.35); background: rgba(52,211,153,0.08); }
  .pill.warn { color: var(--warn); border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }
  .pill.over { color: var(--danger); border-color: rgba(248,113,113,0.45); background: rgba(248,113,113,0.12); }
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
  /* Drawer / Modal */
  .overlay {
    position: fixed; inset: 0; background: rgba(2, 6, 23, 0.72);
    display: none; justify-content: flex-end; z-index: 40;
  }
  .overlay.open { display: flex; }
  .drawer {
    width: min(520px, 100vw); height: 100%; background: var(--surface);
    border-left: 1px solid var(--border); padding: 20px 22px; overflow-y: auto;
  }
  .drawer h2 { font-size: 17px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
  .section { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
  .section h3 { font-size: 13px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px; }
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
  .member-admin-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 9px 10px; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px;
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
      </div>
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
      <div class="card-sub mono" id="updatedLine"></div>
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
    <span class="mono">agy-family · MIT Open Source</span>
  </div>
</div>

<!-- Admin Drawer -->
<div class="overlay" id="adminOverlay">
  <div class="drawer">
    <h2>
      <span data-i18n="adminPanel">车主管理后台</span>
      <button class="btn" id="closeAdmin">✕</button>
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
        <div class="field"><label>Webhook URL (飞书 / 钉钉 / Telegram / Discord / 企微)</label><input id="setWebhookUrl" placeholder="https://..." /></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="saveSettingsBtn" data-i18n="save">保存配置</button>
          <button class="btn" id="testWebhookBtn" data-i18n="testWebhook">发送测试通知</button>
        </div>
        <div id="settingsMsg" style="font-size:12px;margin-top:8px;color:var(--good)"></div>
      </div>
    </div>
  </div>
</div>

<script>
const I18N = {
  zh: {
    sub: '零隐私透明用量看板 · 桌面 IDE + CLI 双端同步',
    today: '今日', week: '近 7 天', cycle: '本周期', admin: '车主管理',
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
    save: '保存配置', testWebhook: '发送测试通知', rotate: '重置码', del: '移除',
    copyInvite: '复制邀请码', copied: '已复制！',
  },
  en: {
    sub: 'Zero-privacy-leak fair-use board · Desktop IDE + CLI sync',
    today: 'Today', week: '7 Days', cycle: 'Cycle', admin: 'Manager',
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
    save: 'Save Settings', testWebhook: 'Test Webhook', rotate: 'Rotate', del: 'Remove',
    copyInvite: 'Copy Invite', copied: 'Copied!',
  },
};

let lang = localStorage.getItem('agf_lang') || (navigator.language?.startsWith('zh') ? 'zh' : 'en');
let theme = localStorage.getItem('agf_theme') || 'dark';
let period = 'today';
let adminKey = sessionStorage.getItem('agf_admin_key') || '';
const urlKey = new URLSearchParams(location.search).get('key') || localStorage.getItem('agf_view_key') || '';
if (new URLSearchParams(location.search).get('key')) localStorage.setItem('agf_view_key', urlKey);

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

function applyI18n() {
  document.getElementById('langBtn').textContent = lang === 'zh' ? 'EN' : '中文';
  document.getElementById('boardSub').textContent = t('sub');
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (I18N[lang][k]) el.textContent = I18N[lang][k];
  });
}

async function fetchBoard() {
  const qs = new URLSearchParams({ period });
  if (urlKey) qs.set('key', urlKey);
  const res = await fetch('/api/board?' + qs.toString());
  if (res.status === 401) {
    document.getElementById('app').innerHTML =
      '<div class="gate"><h2>' + esc(lang === 'zh' ? '需要车队查看码' : 'Board View Key Required') +
      '</h2><p style="color:var(--muted);margin:8px 0 14px">' + esc(lang === 'zh' ? '该家庭组看板已开启查看密码保护。' : 'This board is protected by a shared view key.') +
      '</p><div class="field"><input id="vk" type="password" placeholder="View Key" /></div>' +
      '<button class="btn btn-primary" onclick="localStorage.setItem(\\'agf_view_key\\',document.getElementById(\\'vk\\').value);location.reload()">OK</button></div>';
    return;
  }
  const data = await res.json();
  renderBoard(data);
}

function renderBoard(d) {
  document.getElementById('boardTitle').textContent = d.boardTitle || 'Antigravity Family Board';
  document.title = (d.boardTitle || 'Antigravity Family Board') + ' — agy-family';
  document.getElementById('updatedLine').textContent = (lang === 'zh' ? '更新于 ' : 'Updated ') + new Date(d.generatedAt).toLocaleTimeString();
  document.getElementById('rulesLine').textContent =
    lang === 'zh'
      ? '默认约定上限：日 ' + fmtUsd(d.rules.defaultDailyCapUsd) + ' · 周 ' + fmtUsd(d.rules.defaultWeeklyCapUsd) + ' · 周期 ' + fmtUsd(d.rules.defaultCycleCapUsd) + '（每月 ' + d.rules.cycleResetDay + ' 日重置 · ' + d.rules.warnPct + '% 预警）'
      : 'Default caps: Daily ' + fmtUsd(d.rules.defaultDailyCapUsd) + ' · Weekly ' + fmtUsd(d.rules.defaultWeeklyCapUsd) + ' · Cycle ' + fmtUsd(d.rules.defaultCycleCapUsd) + ' (resets day ' + d.rules.cycleResetDay + ', warn @ ' + d.rules.warnPct + '%)';

  // Reconciliation banner
  const rec = d.creditsReconciliation || {};
  const banner = document.getElementById('reconcileBanner');
  if (rec.unattributedWarning) {
    banner.className = 'banner show';
    const offlineNames = (rec.offlineDuringWindow || []).map((x) => x.name).join('、') || (lang === 'zh' ? '无' : 'none');
    banner.innerHTML =
      '<div><strong>' + (lang === 'zh' ? '⚠ 共享 AI Credits 对账异常（检测到未归因消耗）' : '⚠ Unattributed Shared Credits Drop Detected') + '</strong><div style="font-size:12px;color:var(--muted);margin-top:3px">' +
      (lang === 'zh'
        ? '两次水位记录间共享池减少 ' + rec.deltaCredits + ' Credits（约 ' + fmtUsd(rec.expectedUsdFromDrop) + '），但同窗口全员仅上报 ' + fmtUsd(rec.reportedUsd) + '。期间离线成员：' + esc(offlineNames)
        : 'Shared pool dropped by ' + rec.deltaCredits + ' credits (~' + fmtUsd(rec.expectedUsdFromDrop) + ') while members reported only ' + fmtUsd(rec.reportedUsd) + '. Offline members: ' + esc(offlineNames)) +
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
    tbody.innerHTML = '<tr><td colspan="5" class="empty">' + esc(t('emptyMembers')) + '</td></tr>';
  } else {
    tbody.innerHTML = d.members.map((m) => {
      const barW = Math.min(100, m.capPct || 0);
      const statusText = t(m.capStatus);
      const srcPills = [];
      if (m.sources.desktopUsd > 0) srcPills.push('<span class="pill">IDE ' + fmtUsd(m.sources.desktopUsd) + '</span>');
      if (m.sources.cliUsd > 0) srcPills.push('<span class="pill">CLI ' + fmtUsd(m.sources.cliUsd) + '</span>');
      const modelPills = (m.topModels || []).slice(0, 2).map((x) => '<span class="pill">' + esc(x.model) + '</span>').join('');
      return '<tr>' +
        '<td><div class="member-cell"><span class="avatar" style="background:' + esc(m.color) + '"></span><div><div class="member-name">' + esc(m.name) + '</div><div class="heartbeat"><span class="dot ' + (m.online ? 'on' : 'off') + '"></span>' + esc(m.online ? t('online') : t('offline')) + ' · ' + esc(fmtAgo(m.lastSeenAt)) + '</div></div></div></td>' +
        '<td class="mono"><strong>' + fmtUsd(m.usedUsd) + '</strong><div style="font-size:11.5px;color:var(--dim)">' + m.sharePct + '% ' + (lang === 'zh' ? '占比' : 'share') + '</div></td>' +
        '<td><div style="display:flex;align-items:center;gap:8px"><div class="bar-track"><div class="bar-fill ' + m.capStatus + '" style="width:' + barW + '%"></div></div><span class="pill ' + m.capStatus + '">' + esc(statusText) + '</span></div><div class="mono" style="font-size:11.5px;color:var(--dim);margin-top:4px">' + (m.capUsd > 0 ? m.capPct + '% · ' + fmtUsd(m.usedUsd) + ' / ' + fmtUsd(m.capUsd) : '—') + '</div></td>' +
        '<td class="mono">' + fmtTok(m.usedTokens) + '<div style="font-size:11.5px;color:var(--dim)">' + m.steps + (lang === 'zh' ? ' 轮' : ' steps') + (m.deviceCount > 1 ? ' · ' + m.deviceCount + (lang === 'zh' ? ' 台设备' : ' devices') : '') + '</div></td>' +
        '<td>' + srcPills.join('') + modelPills + '</td>' +
      '</tr>';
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
      '<div><div class="model-row"><span>' + esc(m.model) + '</span><span class="mono">' + fmtUsd(m.usd) + ' <span style="color:var(--dim)">(' + m.sharePct + '%)</span></span></div><div class="bar-track" style="width:100%;margin-top:5px;height:6px"><div class="bar-fill ok" style="width:' + Math.min(100, m.sharePct) + '%;background:var(--accent)"></div></div></div>'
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

async function loadAdmin() {
  const data = await adminReq('/api/admin/overview');
  document.getElementById('adminAuthBox').style.display = 'none';
  document.getElementById('adminContent').style.display = 'block';

  document.getElementById('setBoardTitle').value = data.settings.boardTitle || '';
  document.getElementById('setDefDaily').value = data.settings.defaultDailyCapUsd ?? 10;
  document.getElementById('setDefWeekly').value = data.settings.defaultWeeklyCapUsd ?? 50;
  document.getElementById('setDefCycle').value = data.settings.defaultCycleCapUsd ?? 150;
  document.getElementById('setResetDay').value = data.settings.cycleResetDay ?? 1;
  document.getElementById('setWarnPct').value = data.settings.warnPct ?? 80;
  document.getElementById('setOfflineHrs').value = data.settings.offlineAlertHours ?? 48;
  document.getElementById('setWebhookUrl').value = data.settings.webhookUrl || '';

  const list = document.getElementById('adminMemberList');
  if (!data.members.length) {
    list.innerHTML = '<div style="color:var(--dim);font-size:12px">' + (lang === 'zh' ? '暂无成员' : 'No members') + '</div>';
  } else {
    list.innerHTML = data.members.map((m) =>
      '<div class="member-admin-row"><div><span class="avatar" style="background:' + esc(m.color) + ';display:inline-block;margin-right:7px"></span><strong>' + esc(m.name) + '</strong><div style="font-size:11px;color:var(--dim)">' + fmtAgo(m.last_seen_at) + '</div></div>' +
      '<div style="display:flex;gap:6px"><button class="btn" onclick="rotateMember(\\'' + esc(m.id) + '\\')">' + esc(t('rotate')) + '</button><button class="btn btn-danger" onclick="deleteMember(\\'' + esc(m.id) + '\\')">' + esc(t('del')) + '</button></div></div>'
    ).join('');
  }
}

window.rotateMember = async (id) => {
  const res = await adminReq('/api/admin/members/' + encodeURIComponent(id) + '/rotate', { method: 'POST' });
  showInvite(res.inviteUri, res.member.name);
};

window.deleteMember = async (id) => {
  if (!confirm(lang === 'zh' ? '确认移除该成员并清空其统计数据？' : 'Remove this member and their usage buckets?')) return;
  await adminReq('/api/admin/members/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadAdmin();
  await fetchBoard();
};

function showInvite(uri, name) {
  const box = document.getElementById('newInviteOut');
  box.style.display = 'block';
  box.innerHTML = '<div style="margin-bottom:6px;color:var(--accent)"><strong>' + esc(name) + '</strong> — ' + (lang === 'zh' ? '专属邀请码（仅显示一次，发给车友粘贴到扩展即可）' : 'Invite code (shown once — send to member)') + '</div>' +
    '<div>' + esc(uri) + '</div>' +
    '<button class="btn" style="margin-top:8px" onclick="navigator.clipboard.writeText(' + JSON.stringify(uri) + ');this.textContent=\\'' + esc(t('copied')) + '\\'">' + esc(t('copyInvite')) + '</button>';
}

// Event wiring
document.querySelectorAll('#periodTabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#periodTabs button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    period = btn.dataset.p;
    fetchBoard();
  });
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
  await fetchBoard();
});
document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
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
      webhookUrl: document.getElementById('setWebhookUrl').value.trim(),
    }),
  });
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
