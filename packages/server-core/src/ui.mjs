// Notion-inspired workspace ledger & fair-use utility page for agy-family.
// Pure white (#FFFFFF) daylight canvas + warm charcoal (#37352F) ink + warm stone (#F7F6F3) callouts,
// authentic Notion #191919 dark mode, Database View underline tabs, crisp SVG chart, and Side Peek Manager Drawer.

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
    --bg: #ffffff;
    --surface: #ffffff;
    --callout: #f7f6f3;
    --hover: rgba(55, 53, 47, 0.045);
    --hover-strong: rgba(55, 53, 47, 0.08);
    --border: rgba(55, 53, 47, 0.09);
    --border-strong: rgba(55, 53, 47, 0.16);
    --ink: #37352f;
    --ink-2: rgba(55, 53, 47, 0.65);
    --ink-3: rgba(55, 53, 47, 0.45);
    --accent: #2383e2;
    --accent-hover: #0077d4;
    --blue-bg: #e7f3f8;
    --blue-ink: #0b6e99;
    --good: #448361;
    --good-bg: #edf3ec;
    --warn: #cb912f;
    --warn-bg: #fbf3db;
    --danger: #d44c47;
    --danger-bg: #fdebeb;
    --gray-bg: #f1f1ef;
    --track: rgba(55, 53, 47, 0.085);
    --peek-shadow: -8px 0 30px rgba(15, 15, 15, 0.08), 0 0 0 1px rgba(15, 15, 15, 0.05);
    --modal-shadow: 0 18px 48px rgba(15, 15, 15, 0.14), 0 0 0 1px rgba(15, 15, 15, 0.06);
  }
  [data-theme="dark"] {
    --bg: #191919;
    --surface: #202020;
    --callout: #252525;
    --hover: rgba(255, 255, 255, 0.055);
    --hover-strong: rgba(255, 255, 255, 0.09);
    --border: rgba(255, 255, 255, 0.09);
    --border-strong: rgba(255, 255, 255, 0.16);
    --ink: rgba(255, 255, 255, 0.86);
    --ink-2: rgba(255, 255, 255, 0.56);
    --ink-3: rgba(255, 255, 255, 0.36);
    --accent: #2383e2;
    --accent-hover: #3b93ec;
    --blue-bg: rgba(82, 156, 202, 0.2);
    --blue-ink: #6db3df;
    --good: #4dab9a;
    --good-bg: rgba(77, 171, 154, 0.16);
    --warn: #ffa344;
    --warn-bg: rgba(255, 163, 68, 0.16);
    --danger: #ff7369;
    --danger-bg: rgba(255, 115, 105, 0.16);
    --gray-bg: rgba(255, 255, 255, 0.07);
    --track: rgba(255, 255, 255, 0.1);
    --peek-shadow: -12px 0 40px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.07);
    --modal-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.08);
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
  body {
    background: var(--bg);
    color: var(--ink);
    font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI Variable Display", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    min-height: 100vh;
  }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  button, input, select { font: inherit; color: inherit; }
  button:focus-visible, input:focus-visible, select:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .num { font-variant-numeric: tabular-nums; }
  .mono {
    font-family: "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace;
    font-variant-numeric: tabular-nums;
  }

  /* Notion 45px Top Breadcrumb Bar */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    height: 45px;
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
  }
  .topbar-inner {
    width: 100%;
    max-width: 1060px;
    margin: 0 auto;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .breadcrumb {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13.5px;
    color: var(--ink);
    min-width: 0;
  }
  .crumb-app {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-2);
    font-weight: 500;
    white-space: nowrap;
  }
  .crumb-sep { color: var(--ink-3); font-weight: 400; }
  .crumb-page {
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
  }

  /* Notion Buttons */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink);
    padding: 5px 10px;
    border-radius: 5px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.1s ease, border-color 0.1s ease;
    white-space: nowrap;
  }
  .btn:hover { background: var(--hover); }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; pointer-events: none; }
  .btn-ghost {
    border-color: transparent;
    color: var(--ink-2);
    padding: 4px 8px;
  }
  .btn-ghost:hover { background: var(--hover); color: var(--ink); }
  .btn-sm { padding: 3px 8px; font-size: 12px; border-radius: 4px; }
  .btn-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #ffffff;
  }
  .btn-primary:hover { background: var(--accent-hover); border-color: var(--accent-hover); }
  .btn-danger {
    color: var(--danger);
    border-color: transparent;
    background: transparent;
  }
  .btn-danger:hover { background: var(--danger-bg); }

  /* Document Container — Pure Notion Page Rhythm */
  .page {
    max-width: 1000px;
    margin: 0 auto;
    padding: 40px 28px 80px;
  }

  /* Page Title Block */
  .page-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
    flex-wrap: wrap;
    margin-bottom: 22px;
  }
  .page-title-group { display: flex; align-items: center; gap: 13px; min-width: 0; }
  .page-icon {
    width: 36px;
    height: 36px;
    border-radius: 7px;
    background: var(--callout);
    border: 1px solid var(--border);
    display: grid;
    place-items: center;
    flex-shrink: 0;
    color: var(--ink);
  }
  .page-h1 {
    font-size: clamp(24px, 3vw, 31px);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: var(--ink);
  }
  .page-sub {
    font-size: 13px;
    color: var(--ink-3);
    margin-top: 3px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .icon-refresh {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 4px;
    border: none;
    background: transparent;
    color: var(--ink-3);
    cursor: pointer;
    padding: 0;
    transition: background 0.1s ease, color 0.1s ease;
  }
  .icon-refresh:hover { background: var(--hover); color: var(--ink); }
  .icon-refresh.spinning svg { animation: agf-spin 0.65s linear infinite; }
  @keyframes agf-spin { to { transform: rotate(360deg); } }

  /* Notion Callout Banner */
  .callout {
    display: none;
    align-items: flex-start;
    gap: 10px;
    padding: 11px 14px;
    border-radius: 6px;
    background: var(--callout);
    border: 1px solid var(--border);
    margin-bottom: 22px;
    font-size: 13px;
    color: var(--ink);
    line-height: 1.55;
  }
  .callout.show { display: flex; }
  .callout.warn-box {
    background: var(--danger-bg);
    border-color: color-mix(in srgb, var(--danger) 24%, transparent);
  }
  .callout.amber-box {
    background: var(--warn-bg);
    border-color: color-mix(in srgb, var(--warn) 28%, transparent);
  }
  .callout-icon {
    flex-shrink: 0;
    margin-top: 2px;
    width: 16px;
    height: 16px;
    color: var(--good);
  }
  .callout.warn-box .callout-icon { color: var(--danger); }
  .callout.amber-box .callout-icon { color: var(--warn); }
  .callout-strong { font-weight: 600; }
  .callout.warn-box .callout-strong { color: var(--danger); }
  .callout.amber-box .callout-strong { color: var(--warn); }

  /* Hero Metric & Properties Strip (Flat on page, Notion-style) */
  .summary-block {
    padding: 20px 0 22px;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .summary-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    flex-wrap: wrap;
  }
  .spend-label {
    font-size: 12.5px;
    color: var(--ink-3);
    font-weight: 500;
  }
  .spend-hero-line {
    display: flex;
    align-items: baseline;
    gap: 11px;
    margin-top: 4px;
    flex-wrap: wrap;
  }
  .spend-hero {
    font-size: clamp(32px, 4.2vw, 42px);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.08;
    color: var(--ink);
  }
  .spend-cap-hint {
    font-size: 13px;
    color: var(--ink-3);
  }
  .hero-pacing {
    margin-top: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .pacing-sep { color: var(--ink-3); }

  /* Notion Inline Properties Table */
  .props-strip {
    display: flex;
    align-items: stretch;
    gap: 22px;
    flex-wrap: wrap;
  }
  .prop-cell {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .prop-cell.clickable {
    cursor: pointer;
    border-radius: 6px;
    padding: 4px 8px;
    margin: -4px -8px;
    transition: background 0.1s ease;
    text-align: left;
    border: none;
    background: transparent;
  }
  .prop-cell.clickable:hover { background: var(--hover); }
  .prop-k {
    font-size: 12px;
    color: var(--ink-3);
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .prop-v {
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
    min-height: 24px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .prop-s { font-size: 11.5px; color: var(--ink-3); }

  /* Proportional Share Bar inside Summary */
  .ribbon-wrap { margin-top: 18px; }
  .ribbon-track {
    width: 100%;
    height: 7px;
    border-radius: 4px;
    background: var(--track);
    display: flex;
    overflow: hidden;
    gap: 2px;
  }
  .ribbon-seg {
    height: 100%;
    min-width: 3px;
    border-radius: 2px;
    cursor: pointer;
    transition: opacity 0.12s ease;
  }
  .ribbon-seg:hover { opacity: 0.78; }
  .ribbon-meta {
    margin-top: 9px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--ink-2);
  }
  .legend-list { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .legend-item { display: inline-flex; align-items: center; gap: 6px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

  /* Notion Database View Tabs + Toolbar */
  .db-section { margin-top: 28px; }
  .db-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .view-tabs {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .view-tabs button {
    border: none;
    background: transparent;
    color: var(--ink-2);
    padding: 8px 11px 9px;
    font-size: 13.5px;
    font-weight: 500;
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    border-radius: 4px 4px 0 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background 0.1s ease, color 0.1s ease;
  }
  .view-tabs button:hover { background: var(--hover); color: var(--ink); }
  .view-tabs button.active {
    color: var(--ink);
    font-weight: 600;
    border-bottom-color: var(--ink);
  }
  .db-tools {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 5px;
    flex-wrap: wrap;
  }
  .seg-pills {
    display: inline-flex;
    align-items: center;
    gap: 1px;
    padding: 2px;
    border-radius: 5px;
    background: var(--callout);
    border: 1px solid var(--border);
  }
  .seg-pills button {
    border: none;
    background: transparent;
    color: var(--ink-2);
    font-size: 11.5px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 4px;
    cursor: pointer;
    transition: background 0.1s ease, color 0.1s ease;
    white-space: nowrap;
  }
  .seg-pills button:hover { color: var(--ink); }
  .seg-pills button.active {
    background: var(--surface);
    color: var(--ink);
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(15, 15, 15, 0.08);
  }
  .rules-caption {
    font-size: 12px;
    color: var(--ink-3);
    margin: 10px 0 6px;
  }

  /* Notion Database Table */
  .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  table { width: 100%; min-width: 680px; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-3);
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  th.sortable { cursor: pointer; user-select: none; transition: color 0.1s ease; }
  th.sortable:hover { color: var(--ink); }
  th.sortable.active-sort { color: var(--ink); font-weight: 600; }
  .sort-ind { display: inline-block; margin-left: 3px; font-size: 10.5px; opacity: 0.55; }
  th.sortable.active-sort .sort-ind { opacity: 1; color: var(--accent); }
  th:first-child, td:first-child { padding-left: 6px; }
  th:last-child, td:last-child { padding-right: 6px; }
  th.r, td.r { text-align: right; }
  td {
    padding: 12px 12px;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
  }
  tr.member-row {
    cursor: pointer;
    transition: background 0.1s ease;
  }
  tr.member-row:hover { background: var(--hover); }
  tr.member-row.is-me {
    background: color-mix(in srgb, var(--blue-bg) 42%, transparent);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  tr.member-row.is-me:hover { background: color-mix(in srgb, var(--blue-bg) 62%, transparent); }
  tr.detail-row td {
    background: var(--callout);
    padding: 16px 18px;
    border-bottom: 1px solid var(--border);
  }

  .member-cell { display: flex; align-items: center; gap: 9px; white-space: nowrap; }
  .toggle-tri {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    display: inline-grid;
    place-items: center;
    color: var(--ink-3);
    transition: transform 0.14s ease, background 0.1s ease;
    flex-shrink: 0;
  }
  tr.member-row:hover .toggle-tri { background: var(--hover-strong); color: var(--ink); }
  .toggle-tri.open { transform: rotate(90deg); color: var(--ink); }
  .member-name-row { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; }
  .member-name { font-weight: 550; font-size: 14px; color: var(--ink); white-space: nowrap; }
  .member-sub {
    font-size: 12px;
    color: var(--ink-3);
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 1px;
    white-space: nowrap;
  }
  .live-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
  .live-dot.on { background: var(--good); }
  .live-dot.off { background: var(--ink-3); opacity: 0.45; }

  /* Notion Select Tags (4px soft pastel, zero border) */
  .ntag {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1.45;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .ntag-blue { background: var(--blue-bg); color: var(--blue-ink); }
  .ntag-good { background: var(--good-bg); color: var(--good); }
  .ntag-warn { background: var(--warn-bg); color: var(--warn); }
  .ntag-over { background: var(--danger-bg); color: var(--danger); }
  .ntag-gray { background: var(--gray-bg); color: var(--ink-2); }

  /* Inline Cap Meter (Notion Database Progress Bar style) */
  .meter-box { min-width: 170px; }
  .meter-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    margin-bottom: 5px;
    white-space: nowrap;
  }
  .meter-pct { font-weight: 600; color: var(--ink); }
  .meter-pct.warn { color: var(--warn); }
  .meter-pct.over { color: var(--danger); }
  .meter-cap { color: var(--ink-3); }
  .meter-track {
    width: 100%;
    height: 5px;
    border-radius: 999px;
    background: var(--track);
    overflow: hidden;
  }
  .meter-fill { height: 100%; border-radius: 999px; transition: width 0.22s ease; }
  .meter-fill.ok { background: var(--good); }
  .meter-fill.warn { background: var(--warn); }
  .meter-fill.over { background: var(--danger); }

  .spend-cell { font-size: 14.5px; font-weight: 600; color: var(--ink); white-space: nowrap; }
  .sub-cell { font-size: 12px; color: var(--ink-3); margin-top: 1px; white-space: nowrap; }

  /* Toggle-Block Member Detail */
  .detail-grid {
    display: grid;
    grid-template-columns: 1fr 1.1fr 1fr;
    gap: 16px;
  }
  @media (max-width: 800px) { .detail-grid { grid-template-columns: 1fr; } }
  .detail-col {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 13px 15px;
  }
  .detail-col h4 {
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
    margin-bottom: 10px;
  }
  .mini-bars {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    height: 74px;
    padding-top: 6px;
    padding-bottom: 5px;
    border-bottom: 1px solid var(--border);
  }
  .mini-col {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    height: 100%;
    justify-content: flex-end;
  }
  .mini-bar { width: 100%; max-width: 16px; min-height: 3px; border-radius: 2px 2px 1px 1px; }
  .mini-lbl { font-size: 10.5px; color: var(--ink-3); }

  /* Two-Column Bottom Document Section */
  .insights-grid {
    margin-top: 32px;
    display: grid;
    grid-template-columns: 1.45fr 1fr;
    gap: 28px;
    align-items: stretch;
  }
  .insights-grid > div {
    display: flex;
    flex-direction: column;
  }
  @media (max-width: 820px) { .insights-grid { grid-template-columns: 1fr; gap: 22px; } }
  .doc-block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }
  .doc-h2 {
    font-size: 15px;
    font-weight: 650;
    letter-spacing: -0.015em;
    color: var(--ink);
  }
  .doc-hint { font-size: 12px; color: var(--ink-3); }
  .inset-box {
    flex: 1;
    background: var(--callout);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .svg-wrap { position: relative; width: 100%; }
  .svg-chart { width: 100%; height: auto; aspect-ratio: 600 / 168; display: block; overflow: visible; }
  .h-bar-rect { transition: fill-opacity 0.12s ease; }
  .h-bar-g:hover .h-bar-rect { fill-opacity: 1; }
  .chart-tip {
    position: absolute;
    top: -4px;
    right: 0;
    font-size: 12px;
    color: var(--ink);
    background: var(--surface);
    border: 1px solid var(--border);
    padding: 2px 8px;
    border-radius: 4px;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.1s ease;
  }
  .chart-tip.show { opacity: 1; }
  .model-list { display: flex; flex-direction: column; gap: 13px; width: 100%; }
  .model-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
    margin-bottom: 5px;
  }
  .model-name {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-weight: 500;
    color: var(--ink);
  }
  .tok-strip {
    margin-top: 15px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    width: 100%;
  }
  .tok-strip-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    margin-bottom: 6px;
  }
  .tok-bar {
    height: 5px;
    border-radius: 999px;
    background: var(--track);
    display: flex;
    overflow: hidden;
    gap: 1.5px;
  }
  .tok-bar > span { height: 100%; min-width: 2px; }
  .tok-legend {
    margin-top: 7px;
    display: flex;
    align-items: center;
    gap: 11px;
    flex-wrap: wrap;
    font-size: 11.5px;
    color: var(--ink-2);
  }
  .dev-list {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dev-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11.5px;
    color: var(--ink-2);
  }
  .detail-sub-box {
    margin-top: 10px;
    padding-top: 9px;
    border-top: 1px solid var(--border);
    font-size: 11.5px;
    color: var(--ink-2);
  }

  /* Empty State Callout */
  .empty-box {
    margin: 22px 0;
    padding: 22px 24px;
    border-radius: 8px;
    background: var(--callout);
  }
  .empty-box h3 { font-size: 15.5px; font-weight: 650; margin-bottom: 10px; }
  .empty-steps {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 7px;
    font-size: 13px;
    color: var(--ink-2);
    margin-bottom: 15px;
  }

  /* Quiet Notion Footer */
  .foot {
    margin-top: 40px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 12px;
    color: var(--ink-3);
  }

  /* Notion Side Peek Drawer & Dialog Modal */
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 15, 15, 0.25);
    display: none;
    justify-content: flex-end;
    z-index: 40;
  }
  .overlay.open { display: flex; }
  .overlay.center { justify-content: center; align-items: center; padding: 20px; background: rgba(15, 15, 15, 0.36); }
  .peek {
    width: min(520px, 100vw);
    height: 100%;
    background: var(--surface);
    box-shadow: var(--peek-shadow);
    display: flex;
    flex-direction: column;
  }
  .peek-topbar {
    height: 45px;
    padding: 0 14px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .peek-left { display: flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 600; }
  .peek-tabs {
    display: flex;
    gap: 2px;
    padding: 4px 18px 0;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }
  .peek-tabs button {
    border: none;
    background: transparent;
    color: var(--ink-2);
    padding: 8px 10px 9px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    border-radius: 4px 4px 0 0;
  }
  .peek-tabs button:hover { background: var(--hover); color: var(--ink); }
  .peek-tabs button.active { color: var(--ink); font-weight: 600; border-bottom-color: var(--ink); }
  .peek-body { padding: 20px 22px 36px; overflow-y: auto; flex: 1; }
  .tab-pane { display: none; }
  .tab-pane.active { display: block; }

  .modal-card {
    width: min(520px, 100%);
    max-height: 86vh;
    overflow-y: auto;
    background: var(--surface);
    border-radius: 8px;
    box-shadow: var(--modal-shadow);
    padding: 20px 22px;
  }
  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
  }
  .modal-head h2 { font-size: 15.5px; font-weight: 650; }

  .sec-h { font-size: 13px; font-weight: 600; color: var(--ink); margin: 18px 0 10px; }
  .sec-h:first-child { margin-top: 0; }
  .field { margin-bottom: 10px; }
  .field label { display: block; font-size: 12px; color: var(--ink-2); margin-bottom: 4px; font-weight: 500; }
  .field input, .field select {
    width: 100%;
    padding: 7px 10px;
    border-radius: 5px;
    border: 1px solid var(--border-strong);
    background: var(--callout);
    color: var(--ink);
    font-size: 13px;
  }
  .field input:focus, .field select:focus {
    background: var(--bg);
    border-color: var(--accent);
    outline: none;
  }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end; }
  .row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; align-items: end; }
  .color-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;
    height: 34px;
    padding: 0 10px;
    border-radius: 5px;
    border: 1px solid var(--border-strong);
    background: var(--callout);
  }
  .color-dots { display: flex; align-items: center; gap: 7px; }
  .color-dot {
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 1px solid rgba(55, 53, 47, 0.14);
    cursor: pointer;
    padding: 0;
    transition: transform 0.1s ease, box-shadow 0.1s ease;
  }
  .color-dot:hover { transform: scale(1.1); }
  .color-dot.active { box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink-2); }
  .color-sep { width: 1px; height: 14px; background: var(--border-strong); flex-shrink: 0; }
  .color-custom {
    position: relative;
    width: 17px;
    height: 17px;
    border-radius: 50%;
    overflow: hidden;
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }
  .color-custom input[type="color"] {
    position: absolute;
    inset: -6px;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
  }
  .invite-box {
    margin-top: 12px;
    padding: 12px 14px;
    border-radius: 6px;
    background: var(--callout);
    border: 1px solid var(--border-strong);
    word-break: break-all;
    font-size: 12px;
  }
  .member-admin-card {
    border-bottom: 1px solid var(--border);
    padding: 10px 2px;
  }
  .member-admin-card:last-child { border-bottom: none; }
  .member-admin-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .member-edit-form {
    margin-top: 10px;
    padding: 12px;
    border-radius: 6px;
    background: var(--callout);
    display: none;
  }
  .member-edit-form.open { display: block; }
  .log-list { display: flex; flex-direction: column; gap: 6px; }
  .log-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 5px;
    background: var(--callout);
    font-size: 12.5px;
  }
  .guide-card {
    background: var(--callout);
    border-radius: 6px;
    padding: 13px 15px;
    margin-bottom: 10px;
    font-size: 13px;
  }
  .code-block {
    margin-top: 8px;
    padding: 9px 11px;
    border-radius: 5px;
    background: var(--bg);
    border: 1px solid var(--border);
    font-size: 11.5px;
    overflow-x: auto;
    white-space: pre;
  }
  .gate {
    max-width: 380px;
    margin: 90px auto;
    padding: 24px;
    border-radius: 8px;
    background: var(--callout);
    border: 1px solid var(--border);
  }
  .msg-line { font-size: 12.5px; margin-top: 8px; min-height: 18px; }

  @media (max-width: 640px) {
    .topbar-inner { padding: 0 14px; }
    .page { padding: 24px 16px 56px; }
    .props-strip { gap: 16px; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="breadcrumb">
      <span class="crumb-app">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" stroke-width="1.8"/>
          <path d="M8 15.5V10.5M12 15.5V8.5M16 15.5V12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
        <span>agy-family</span>
      </span>
      <span class="crumb-sep">/</span>
      <span class="crumb-page" id="crumbTitle">${safeTitle}</span>
    </div>
    <div class="top-actions">
      <button class="btn btn-ghost" id="guideBtn" data-i18n="guideBtn">加入指南</button>
      <button class="btn btn-ghost" id="langBtn">EN</button>
      <button class="btn btn-ghost" id="themeBtn" aria-label="Toggle theme" style="padding:5px 7px"></button>
      <button class="btn btn-sm" id="adminBtn" data-i18n="admin" style="margin-left:4px">家庭组管理</button>
    </div>
  </div>
</header>

<main class="page" id="app">
  <!-- Notion Document Title -->
  <div class="page-head">
    <div class="page-title-group">
      <div class="page-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="3.5" width="16" height="17" rx="2.5" stroke="currentColor" stroke-width="1.6"/>
          <path d="M8 9.5H16M8 13.5H13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M8 17H11.5" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
      <div>
        <h1 class="page-h1" id="boardTitle">${safeTitle}</h1>
        <div class="page-sub">
          <span id="updatedLine"></span>
          <button class="icon-refresh" id="refreshBtn" title="Refresh" aria-label="Refresh">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1M13.5 2.5V5.2H10.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Notion Callout Strip for Shared Credits Reconciliation -->
  <div class="callout" id="reconcileBanner"></div>

  <!-- Flat Document Summary & Properties -->
  <section class="summary-block">
    <div class="summary-row">
      <div>
        <div class="spend-label" id="heroEyebrow" data-i18n="heroSpend">今日家庭组总用量</div>
        <div class="spend-hero-line">
          <div class="spend-hero num" id="heroTotalUsd">0 Tokens</div>
          <div class="spend-cap-hint num" id="heroCapContext"></div>
        </div>
        <div class="hero-pacing num" id="heroPacing"></div>
      </div>
      <div class="props-strip" id="heroStats"></div>
    </div>

    <div class="ribbon-wrap">
      <div class="ribbon-track" id="shareRibbon"></div>
      <div class="ribbon-meta">
        <div class="legend-list" id="shareLegend"></div>
      </div>
    </div>
  </section>

  <!-- Notion Database View Tabs + Clean Table -->
  <section class="db-section">
    <div class="db-toolbar">
      <div class="view-tabs" id="periodTabs">
        <button data-p="today" class="active" data-i18n="today">今日</button>
        <button data-p="7d" data-i18n="week">近 7 天</button>
        <button data-p="cycle" data-i18n="cycle">本周期</button>
        <button data-p="30d" data-i18n="days30">30 天</button>
      </div>
      <div class="db-tools">
        <div class="seg-pills" id="sourceFilter">
          <button data-src="all" class="active" data-i18n="srcAll">全部</button>
          <button data-src="desktop" data-i18n="srcIde">桌面 IDE</button>
          <button data-src="cli">CLI</button>
        </div>
        <button class="btn btn-ghost btn-sm" id="exportCsvBtn">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 2.5V10M8 10L5 7.2M8 10L11 7.2M2.5 11.5V12.8C2.5 13.2 2.8 13.5 3.2 13.5H12.8C13.2 13.5 13.5 13.2 13.5 12.8V11.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span data-i18n="exportCsv">导出 CSV</span>
        </button>
      </div>
    </div>
    <div class="rules-caption" id="rulesLine"></div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr id="memberTableHead">
            <th class="sortable" data-sort="active"><span data-i18n="colMember">家庭成员</span><span class="sort-ind"></span></th>
            <th class="sortable" data-sort="cap"><span data-i18n="colCap">分配份额与进度</span><span class="sort-ind"></span></th>
            <th class="r sortable active-sort" data-sort="usd"><span data-i18n="colUsd">使用占比</span><span class="sort-ind">↓</span></th>
            <th class="r sortable" data-sort="tokens"><span data-i18n="colTokens">Tokens / 轮次</span><span class="sort-ind"></span></th>
            <th data-i18n="colMix">主要模型与端</th>
          </tr>
        </thead>
        <tbody id="memberRows"></tbody>
      </table>
    </div>
  </section>

  <!-- Two-Column Document Insights -->
  <section class="insights-grid">
    <div>
      <div class="doc-block-head">
        <h2 class="doc-h2" id="chartHeading" data-i18n="hourlyTitle">最近 24 小时用量占比节律</h2>
        <div class="seg-pills" id="chartModeTabs">
          <button data-mode="hourly" class="active" data-i18n="chart24h">24 小时</button>
          <button data-mode="daily" data-i18n="chartDaily">按日走势</button>
        </div>
      </div>
      <div class="inset-box">
        <div class="svg-wrap">
          <div class="chart-tip num" id="chartTip"></div>
          <svg class="svg-chart" id="hourlyChart" viewBox="0 0 600 168"></svg>
        </div>
      </div>
    </div>
    <div>
      <div class="doc-block-head">
        <h2 class="doc-h2" data-i18n="modelTitle">模型使用占比</h2>
        <span class="doc-hint" data-i18n="modelSub">按权重归一化 · 金额仅作参考</span>
      </div>
      <div class="inset-box">
        <div class="model-list" id="modelList"></div>
        <div id="tokenMixBar"></div>
      </div>
    </div>
  </section>

  <footer class="foot">
    <span data-i18n="privacyNote">隐私承诺：客户端仅只读扫描本地 SQLite 数值元数据，绝不上传 Prompt、代码、文件路径或 Google 凭据。</span>
    <span class="num">agy-family v0.2.2 · MIT</span>
  </footer>
</main>

<!-- Onboarding Guide Modal -->
<div class="overlay center" id="guideOverlay">
  <div class="modal-card">
    <div class="modal-head">
      <h2 data-i18n="guideTitle">30 秒加入家庭组（零隐私泄露）</h2>
      <button class="btn btn-sm btn-ghost" id="closeGuide">✕</button>
    </div>
    <div id="guideBody"></div>
  </div>
</div>

<!-- Notion Side Peek Manager Drawer -->
<div class="overlay" id="adminOverlay">
  <div class="peek">
    <div class="peek-topbar">
      <div class="peek-left">
        <button class="btn btn-sm btn-ghost" id="closeAdmin" title="Close" style="font-size:15px;padding:2px 6px">»</button>
        <span data-i18n="adminPanel">家庭组管理</span>
      </div>
      <button class="btn btn-sm btn-ghost" id="adminLockBtn" style="display:none" data-i18n="lock">锁定</button>
    </div>

    <div id="adminAuthBox" class="peek-body">
      <div class="field">
        <label data-i18n="adminKeyLbl">输入家庭组管理员密钥 (AGY_FAMILY_ADMIN_KEY)</label>
        <input type="password" id="adminKeyInput" placeholder="Admin Key" />
      </div>
      <button class="btn btn-primary" id="adminLoginBtn" data-i18n="unlock">解锁后台</button>
      <div id="adminAuthErr" class="msg-line" style="color:var(--danger)"></div>
    </div>

    <div id="adminContent" style="display:none;flex:1;flex-direction:column;min-height:0;">
      <div class="peek-tabs" id="adminTabs">
        <button data-tab="members" class="active" data-i18n="tabMembers">成员</button>
        <button data-tab="credits" data-i18n="tabCredits">共享池对账</button>
        <button data-tab="rules" data-i18n="tabRules">规则与通知</button>
        <button data-tab="audit" data-i18n="tabAudit">防篡改审计</button>
      </div>

      <div class="peek-body">
        <!-- Tab 1: Members -->
        <div class="tab-pane active" id="pane-members">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:10px">
            <div class="sec-h" data-i18n="addMember" style="margin:0">添加家庭成员</div>
            <span id="memberSeatsHint" class="num" style="font-size:12px;color:var(--ink-3)"></span>
          </div>
          <div class="row-2">
            <div class="field"><label data-i18n="name">成员姓名 / 昵称</label><input id="newMemberName" placeholder="如：小明" /></div>
            <div class="field">
              <label data-i18n="roleLbl">家庭组角色</label>
              <select id="newMemberRole">
                <option value="member" data-i18n="roleMember">家庭成员</option>
                <option value="manager" data-i18n="roleManager">家庭组管理员</option>
              </select>
            </div>
          </div>
          <div class="row-2">
            <div class="field">
              <label data-i18n="color">标识色</label>
              <div class="color-row">
                <div class="color-dots" id="colorPresets">
                  <button type="button" class="color-dot active" data-pick-color="#2383e2" style="background:#2383e2" aria-label="Notion Blue"></button>
                  <button type="button" class="color-dot" data-pick-color="#448361" style="background:#448361" aria-label="Notion Green"></button>
                  <button type="button" class="color-dot" data-pick-color="#d9730d" style="background:#d9730d" aria-label="Notion Orange"></button>
                  <button type="button" class="color-dot" data-pick-color="#9065b0" style="background:#9065b0" aria-label="Notion Purple"></button>
                  <button type="button" class="color-dot" data-pick-color="#c14c8a" style="background:#c14c8a" aria-label="Notion Pink"></button>
                  <button type="button" class="color-dot" data-pick-color="#787774" style="background:#787774" aria-label="Notion Gray"></button>
                </div>
                <span class="color-sep"></span>
                <span class="color-custom" title="Custom color"><input id="newMemberColor" type="color" value="#2383e2" /></span>
              </div>
            </div>
            <div class="field">
              <label data-i18n="quotaPctLbl">配额比例 (%) · 留空自动均分</label>
              <input id="newQuotaPct" type="number" min="1" max="100" step="0.5" placeholder="留空 = 自动均分剩余份额" />
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="createMemberBtn" data-i18n="genInvite">创建成员并生成邀请码</button>
            <span id="quotaAllocHint" class="num" style="font-size:12px;color:var(--ink-3)"></span>
            <span id="createMemberErr" style="font-size:12px;color:var(--danger)"></span>
          </div>
          <div id="newInviteOut" style="display:none" class="invite-box mono"></div>

          <div class="sec-h" data-i18n="memberList">家庭组成员</div>
          <div id="adminMemberList"></div>
        </div>

        <!-- Tab 2: Credits Reconciliation -->
        <div class="tab-pane" id="pane-credits">
          <div class="sec-h" data-i18n="creditsTitle">登记共享 AI Credits 当前余额</div>
          <div class="row-2">
            <div class="field"><label data-i18n="creditsBal">剩余 Credits</label><input id="creditsBalance" type="number" step="1" placeholder="如：12500" /></div>
            <div class="field"><label data-i18n="creditsNote">备注</label><input id="creditsNote" placeholder="如：周日晚核对" /></div>
          </div>
          <button class="btn btn-primary" id="recordCreditsBtn" data-i18n="recordCredits">记录当前水位</button>
          <div id="creditsMsg" class="msg-line" style="color:var(--good)"></div>

          <div class="sec-h" data-i18n="creditsHistory">历史水位记录</div>
          <div id="adminSnapshotsList" class="log-list"></div>
        </div>

        <!-- Tab 3: Rules & Notifications -->
        <div class="tab-pane" id="pane-rules">
          <div class="sec-h" data-i18n="rulesTitle">家庭组百分比配额与看板设置</div>
          <div style="font-size:12px;color:var(--ink-2);background:var(--callout);border:1px solid var(--border);border-radius:6px;padding:9px 11px;margin-bottom:12px;line-height:1.55" data-i18n="rulesNote">
            遵循 Google 家庭组规则（最多 6 人：1 位家庭组管理员 + 最多 5 位家庭成员）。看板默认按「组内使用占比 (%) vs 分配份额 (%)」公平核算，金额仅作展示参考；若填写下方共享总池 Credits，还可按个人池额度百分比精准追踪。
          </div>
          <div class="field"><label data-i18n="boardNameLbl">看板名称</label><input id="setBoardTitle" /></div>
          <div class="field">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px">
              <label data-i18n="poolTotalLbl" style="margin:0">月度共享总池 Credits（0 = 纯组内占比模式）</label>
              <div style="display:flex;gap:4px" id="poolPresets">
                <button type="button" class="btn btn-sm btn-ghost" data-pool-preset="0" style="padding:1px 6px;font-size:11.5px">纯占比 (0)</button>
                <button type="button" class="btn btn-sm btn-ghost" data-pool-preset="1000" style="padding:1px 6px;font-size:11.5px">AI Pro (1,000)</button>
                <button type="button" class="btn btn-sm btn-ghost" data-pool-preset="25000" style="padding:1px 6px;font-size:11.5px">AI Ultra (25,000)</button>
              </div>
            </div>
            <input id="setPoolTotalCredits" type="number" min="0" step="100" placeholder="0（默认按组内使用占比核算）" />
          </div>
          <div class="row-3">
            <div class="field"><label data-i18n="resetDay">月度重置日</label><input id="setResetDay" type="number" min="1" max="28" /></div>
            <div class="field"><label data-i18n="warnPct">池预警比例 (%)</label><input id="setWarnPct" type="number" min="10" max="100" /></div>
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
          <div class="row-2">
            <div class="field"><label data-i18n="planCostLbl">月订阅总费（可选，按占比算分摊）</label><input id="setPlanCost" type="number" min="0" step="0.01" placeholder="如：249.99 或 1800" /></div>
            <div class="field">
              <label data-i18n="planCurLbl">费用货币</label>
              <select id="setPlanCurrency">
                <option value="USD">USD ($)</option>
                <option value="CNY">CNY (¥)</option>
                <option value="EUR">EUR (€)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label data-i18n="viewKeyLbl">看板查看密码（留空则公开，新邀请码自动携带）</label>
            <input id="setViewKey" placeholder="留空不加密" />
          </div>

          <div class="sec-h" data-i18n="notifySubhead">群通知（Webhook）</div>
          <div class="row-2">
            <div class="field">
              <label data-i18n="webhookTypeLbl">平台</label>
              <select id="setWebhookType">
                <option value="auto">自动识别</option>
                <option value="feishu">飞书 / Lark</option>
                <option value="dingtalk">钉钉</option>
                <option value="wecom">企业微信</option>
                <option value="telegram">Telegram</option>
                <option value="discord">Discord</option>
                <option value="generic">Generic JSON</option>
              </select>
            </div>
            <div class="field"><label>HTTPS Webhook URL</label><input id="setWebhookUrl" placeholder="https://..." /></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
            <button class="btn btn-primary" id="saveSettingsBtn" data-i18n="save">保存配置</button>
            <button class="btn" id="testWebhookBtn" data-i18n="testWebhook">发送测试通知</button>
          </div>
          <div id="settingsMsg" class="msg-line" style="color:var(--good)"></div>
        </div>

        <!-- Tab 4: Integrity Audit & Alerts -->
        <div class="tab-pane" id="pane-audit">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <div class="sec-h" data-i18n="integrityTitle" style="margin:0">防篡改审计与离线巡检</div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm" id="checkOfflineBtn" data-i18n="checkOffline">立即检查离线</button>
              <button class="btn btn-sm btn-danger" id="clearIntegrityBtn" data-i18n="clearIntegrity">清空记录</button>
            </div>
          </div>
          <div id="offlineCheckMsg" class="msg-line" style="margin-top:0;margin-bottom:8px;color:var(--accent)"></div>
          <div id="adminIntegrityList" class="log-list"></div>

          <div class="sec-h" data-i18n="alertsTitle">近期通知记录</div>
          <div id="adminAlertsList" class="log-list"></div>
        </div>
      </div>
    </div>
  </div>
</div>

<script>
const I18N = {
  zh: {
    today: '今日', week: '近 7 天', cycle: '本周期', days30: '30 天',
    srcAll: '全部', srcIde: '桌面 IDE', chart24h: '24 小时', chartDaily: '按日走势',
    planCostLbl: '月订阅总费（可选，按占比算分摊）', planCurLbl: '费用货币',
    guideBtn: '加入指南', admin: '家庭组管理', exportCsv: '导出 CSV', lock: '锁定',
    heroSpend: '家庭组总用量',
    colMember: '家庭成员', colCap: '分配份额与进度', colUsd: '使用占比', colTokens: 'Tokens / 轮次', colMix: '主要模型与端',
    hourlyTitle: '最近 24 小时用量占比节律', hourlySub: '观察高峰，自然错峰',
    modelTitle: '模型使用占比', modelSub: '按权重归一化 · 金额仅作参考',
    privacyNote: '隐私承诺：客户端仅只读扫描本地 SQLite 数值元数据，绝不上传 Prompt、代码、文件路径或 Google 凭据。',
    ok: '份额内', warn: '略超份额', over: '超出份额', online: '在线', offline: '离线', never: '尚未同步',
    adminPanel: '家庭组管理', adminKeyLbl: '输入家庭组管理员密钥 (AGY_FAMILY_ADMIN_KEY)', unlock: '解锁后台',
    tabMembers: '家庭成员', tabCredits: '共享池对账', tabRules: '规则与通知', tabAudit: '防篡改审计',
    addMember: '添加家庭成员', name: '成员姓名 / 昵称', roleLbl: '家庭组角色', roleMember: '家庭成员', roleManager: '家庭组管理员',
    roleManagerShort: '管理员', color: '标识色',
    quotaPctLbl: '配额比例 (%) · 留空自动均分',
    genInvite: '创建成员并生成邀请码', memberList: '家庭组成员',
    creditsTitle: '登记家庭组共享 AI Credits 余额', creditsBal: '剩余 Credits', creditsNote: '备注',
    recordCredits: '记录当前水位', creditsHistory: '历史水位记录',
    rulesTitle: '家庭组百分比配额与看板设置',
    rulesNote: '遵循 Google 家庭组规则（最多 6 人：1 位家庭组管理员 + 最多 5 位家庭成员）。看板默认按「组内使用占比 (%) vs 分配份额 (%)」公平核算，金额仅作展示参考；若填写下方共享总池 Credits，还可按个人池额度百分比精准追踪。',
    boardNameLbl: '家庭组看板名称',
    poolTotalLbl: '月度共享总池 Credits（0 = 纯组内占比模式）',
    resetDay: '月度重置日', warnPct: '池预警比例 (%)', offlineHrs: '离线判定 (h)',
    tzLbl: '统计时区', creditsRateLbl: 'Credits / $1 换算率',
    viewKeyLbl: '家庭组查看密码（留空则公开，新邀请码自动携带）',
    notifySubhead: '群通知（Webhook）', webhookTypeLbl: '平台',
    integrityTitle: '防篡改审计与离线巡检', checkOffline: '立即检查离线', clearIntegrity: '清空记录',
    alertsTitle: '近期通知记录',
    save: '保存配置', testWebhook: '发送测试通知', edit: '编辑', pause: '停用', resume: '恢复',
    rotate: '重置码', del: '移除', saveMember: '保存', cancel: '取消',
    copyInvite: '复制邀请码', copied: '已复制', pausedTag: '已停用',
    guideTitle: '30 秒加入家庭组（零隐私泄露）',
  },
  en: {
    today: 'Today', week: '7 days', cycle: 'Cycle', days30: '30 days',
    srcAll: 'All', srcIde: 'IDE', chart24h: '24h', chartDaily: 'Daily',
    planCostLbl: 'Monthly plan cost (optional, split by usage %)', planCurLbl: 'Currency',
    guideBtn: 'How to join', admin: 'Manage family', exportCsv: 'Export CSV', lock: 'Lock',
    heroSpend: 'Family group total usage',
    colMember: 'Family member', colCap: 'Quota & progress', colUsd: 'Usage share', colTokens: 'Tokens / steps', colMix: 'Primary model & client',
    hourlyTitle: '24-hour usage share rhythm', hourlySub: 'Spot peak windows to stagger usage',
    modelTitle: 'Model usage share', modelSub: 'Weighted share · USD as reference only',
    privacyNote: 'Privacy guarantee: clients read only numeric SQLite stats — zero prompts, code, paths, or Google tokens leave your device.',
    ok: 'Balanced', warn: 'Above share', over: 'Over share', online: 'Online', offline: 'Offline', never: 'No sync yet',
    adminPanel: 'Family group manager', adminKeyLbl: 'Family manager key (AGY_FAMILY_ADMIN_KEY)', unlock: 'Unlock',
    tabMembers: 'Members', tabCredits: 'Credits', tabRules: 'Rules', tabAudit: 'Audit',
    addMember: 'Add family member', name: 'Name', roleLbl: 'Role', roleMember: 'Family member', roleManager: 'Family manager',
    roleManagerShort: 'Manager', color: 'Color',
    quotaPctLbl: 'Quota share (%) · blank = auto-equal',
    genInvite: 'Add member & generate invite', memberList: 'Family members',
    creditsTitle: 'Record shared AI Credits balance', creditsBal: 'Current balance', creditsNote: 'Note',
    recordCredits: 'Record balance', creditsHistory: 'Balance history',
    rulesTitle: 'Family percentage quota & settings',
    rulesNote: 'Follows Google Family Group rules (up to 6 people: 1 manager + 5 members). Shares and quotas are evaluated in percentages (%), with USD shown as secondary reference only. Optionally set monthly pool Credits to track exact pool slice progress.',
    boardNameLbl: 'Board title',
    poolTotalLbl: 'Monthly shared pool Credits (0 = relative share mode)',
    resetDay: 'Billing reset day', warnPct: 'Pool warn %', offlineHrs: 'Offline hours',
    tzLbl: 'Timezone', creditsRateLbl: 'Credits per $1',
    viewKeyLbl: 'Family group view key (optional; auto-carried in new invites)',
    notifySubhead: 'Group notifications (Webhook)', webhookTypeLbl: 'Platform',
    integrityTitle: 'Integrity audit & offline check', checkOffline: 'Check offline now', clearIntegrity: 'Clear log',
    alertsTitle: 'Recent alerts',
    save: 'Save changes', testWebhook: 'Send test alert', edit: 'Edit', pause: 'Pause', resume: 'Resume',
    rotate: 'Rotate', del: 'Remove', saveMember: 'Save', cancel: 'Cancel',
    copyInvite: 'Copy invite', copied: 'Copied', pausedTag: 'Paused',
    guideTitle: 'Join family group in 30 seconds',
  },
};

let lang = localStorage.getItem('agf_lang') || (navigator.language?.startsWith('zh') ? 'zh' : 'en');
let theme = localStorage.getItem('agf_theme') || 'light';
let period = 'today';
let sourceFilter = 'all';
let sortKey = 'usd';
let sortDir = 'desc';
let chartMode = 'hourly';
let chartModeManual = false;
let lastBoardData = null;
let adminKey = sessionStorage.getItem('agf_admin_key') || '';
let expandedMemberId = null;
let latestInviteUri = '';
let adminMembersCache = [];
let lastBoardMembers = {};
let pendingAdminTab = '';
const NOTION_MODEL_COLORS = ['#2383e2', '#448361', '#d9730d', '#9065b0', '#c14c8a', '#787774'];

const searchParams = new URLSearchParams(location.search);
const searchKey = searchParams.get('key');
let urlKey = searchKey || localStorage.getItem('agf_view_key') || '';
if (searchKey) {
  localStorage.setItem('agf_view_key', searchKey);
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

function applyTheme() {
  document.documentElement.dataset.theme = theme;
  const tb = document.getElementById('themeBtn');
  if (tb) {
    tb.innerHTML = theme === 'dark'
      ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8V5M12 19V21.2M4.8 4.8L6.4 6.4M17.6 17.6L19.2 19.2M2.8 12H5M19 12H21.2M4.8 19.2L6.4 17.6M17.6 6.4L19.2 4.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
      : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.2 14.5A8.2 8.2 0 0 1 9.5 3.8A8.5 8.5 0 1 0 20.2 14.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  }
}
applyTheme();

const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const esc = (s) => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmtUsd = (n) => '$' + (Number(n) || 0).toFixed(2);
const fmtPct = (pct, val) => (Number(val) > 0 && Number(pct) < 0.1 ? '<0.1%' : (Number(pct) || 0) + '%');
const fmtMoney = (n, cur) => {
  const sym = { USD: '$', CNY: '¥', EUR: '€', JPY: '¥' }[cur || 'USD'] || '$';
  const v = Number(n) || 0;
  return sym + (cur === 'JPY' ? Math.round(v) : v.toFixed(2));
};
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
      '<div class="guide-card"><strong>一行命令接入（推荐 · Windows / macOS / Linux · IDE 与 CLI 通用）</strong>' +
      '<div style="color:var(--ink-2);margin-top:6px;line-height:1.65">只需运行家庭组管理员发来的 1 行接入命令（需 Node.js ≥ 22.13），会自动安装轻量 CLI、开启后台心跳，并在 <strong>Antigravity IDE 与 agy CLI 对话框里注册 <code>/family</code> 零 Token 指令</strong>：</div>' +
      '<div class="code-block mono">npm i -g agy-family &amp;&amp; agy-family join "agyfam://join?d=..." --daemon</div>' +
      '<div style="color:var(--ink-3);font-size:12px;margin-top:6px">装好后随时在 IDE 或 CLI 对话框输入 <code>/family</code>、<code>/family 7d</code>、<code>/family sync</code>、<code>/family audit</code>（0 Token 消耗，且每轮对话结束自动后台增量同步）。macOS / Linux 也支持 <code>curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/install.sh | bash -s -- "邀请码"</code>。</div></div>' +
      '<div class="guide-card"><strong>备选：桌面版 IDE 扩展（适合未安装 Node.js 的成员）</strong>' +
      '<ol style="margin:8px 0 0 18px;color:var(--ink-2);line-height:1.7">' +
      '<li>从 <a href="https://github.com/xy-tuoren/agy-family/releases/latest" target="_blank" rel="noreferrer">GitHub Releases</a> 下载 <code>agy-family-*.vsix</code> 并拖入扩展面板；</li>' +
      '<li>点击管理员发来的「IDE 扩展链接」，或点状态栏粘贴 <code>agyfam://join?d=...</code> 邀请码。</li>' +
      '</ol></div>' +
      '<div style="font-size:12px;color:var(--ink-3)">隐私边界：客户端仅只读扫描本机 SQLite 数值统计（小时桶/模型/Token），绝不上传 Prompt、代码、路径或 Google 凭据；随时可执行 <code>/family audit</code> 逐字节核验。</div>';
  } else {
    el.innerHTML =
      '<div class="guide-card"><strong>One-Line Setup (Recommended · Windows / macOS / Linux · IDE &amp; CLI)</strong>' +
      '<div style="color:var(--ink-2);margin-top:6px;line-height:1.65">Paste the 1-line command from your family manager (requires Node.js ≥ 22.13). It installs the zero-dep CLI, enables background sync, and registers the zero-token <code>/family</code> slash command in both <strong>Antigravity IDE and agy CLI</strong>:</div>' +
      '<div class="code-block mono">npm i -g agy-family &amp;&amp; agy-family join "agyfam://join?d=..." --daemon</div>' +
      '<div style="color:var(--ink-3);font-size:12px;margin-top:6px">Type <code>/family</code>, <code>/family 7d</code>, <code>/family sync</code>, or <code>/family audit</code> in chat anytime (0 tokens), with automatic background delta sync after every turn.</div></div>' +
      '<div class="guide-card"><strong>Optional: Desktop IDE Extension (No Node.js required)</strong>' +
      '<ol style="margin:8px 0 0 18px;color:var(--ink-2);line-height:1.7">' +
      '<li>Download <code>agy-family-*.vsix</code> from <a href="https://github.com/xy-tuoren/agy-family/releases/latest" target="_blank" rel="noreferrer">GitHub Releases</a> and drag it into Extensions;</li>' +
      '<li>Click your manager&#39;s 1-click IDE link, or paste your <code>agyfam://join?d=...</code> invite code from the status bar.</li>' +
      '</ol></div>' +
      '<div style="font-size:12px;color:var(--ink-3)">Privacy guarantee: only numeric SQLite step metadata is read locally. Run <code>/family audit</code> anytime to inspect the exact raw JSON payload.</div>';
  }
}

async function fetchBoard() {
  const rfBtn = document.getElementById('refreshBtn');
  if (rfBtn) rfBtn.classList.add('spinning');
  const qs = new URLSearchParams({ period });
  if (sourceFilter !== 'all') qs.set('source', sourceFilter);
  try {
    const res = await fetch('/api/board?' + qs.toString(), { headers: viewHeaders() });
    if (res.status === 401 || res.status === 429) {
      const errJson = await res.json().catch(() => ({}));
      document.getElementById('app').innerHTML =
        '<div class="gate"><h2 style="font-size:16.5px;font-weight:650">' + esc(lang === 'zh' ? '需要家庭组查看密码' : 'Family group view key required') +
        '</h2><p style="color:var(--ink-2);font-size:13px;margin:8px 0 14px">' +
        esc(res.status === 429 ? (errJson.error || 'Too many attempts, please retry shortly.') : (lang === 'zh' ? '该家庭组看板已开启查看密码保护。' : 'This board is protected by a shared view key.')) +
        '</p><div class="field"><input id="vk" type="password" placeholder="View Key" /></div>' +
        '<button class="btn btn-primary" id="vkSubmit">' + esc(lang === 'zh' ? '进入看板' : 'Continue') + '</button></div>';
      document.getElementById('vkSubmit').addEventListener('click', () => {
        const v = document.getElementById('vk').value.trim();
        localStorage.setItem('agf_view_key', v);
        location.reload();
      });
      return;
    }
    const data = await res.json();
    lastBoardData = data;
    renderBoard(data);
    if (expandedMemberId) {
      loadMemberDetail(expandedMemberId);
    }
  } finally {
    if (rfBtn) setTimeout(() => rfBtn.classList.remove('spinning'), 260);
  }
}

function renderActivityChart(d) {
  const svg = document.getElementById('hourlyChart');
  const tip = document.getElementById('chartTip');
  const head = document.getElementById('chartHeading');
  const isDaily = chartMode === 'daily';

  document.querySelectorAll('#chartModeTabs button').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-mode') === chartMode);
  });

  if (head) {
    if (isDaily) {
      const nDays = (d.dailyTrend || []).length || 7;
      head.textContent = lang === 'zh' ? '近 ' + nDays + ' 天每日占比走势' : 'Daily usage share (' + nDays + 'd)';
    } else {
      head.textContent = t('hourlyTitle');
    }
  }

  const list = isDaily ? (d.dailyTrend || []) : (d.hourly || []);
  if (!list.length) {
    svg.innerHTML = '';
    return;
  }

  const W = 600;
  const H = 168;
  const padL = 42;
  const padR = 8;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const sumUsd = list.reduce((acc, x) => acc + (Number(x.usd) || 0), 0);
  const pctValues = list.map((x) => (x.sharePct !== undefined ? Number(x.sharePct) : (sumUsd > 0 ? Math.round(((Number(x.usd) || 0) / sumUsd) * 1000) / 10 : 0)));
  const rawMaxPct = Math.max(10, ...pctValues);
  const stepUnit = rawMaxPct <= 20 ? 10 : rawMaxPct <= 50 ? 25 : 50;
  const maxPct = Math.min(100, Math.ceil(rawMaxPct / stepUnit) * stepUnit);
  const offsetMs = (d.rules?.timezoneOffsetMin || 0) * 60000;
  const slotW = plotW / list.length;
  const barW = Math.max(6, Math.min(34, slotW - (list.length > 16 ? 4 : 10)));
  const tickStep = list.length <= 8 ? 1 : list.length <= 16 ? 2 : list.length <= 24 ? 4 : 5;

  const parts = [];
  [0, 0.5, 1].forEach((ratio) => {
    const y = padT + plotH * (1 - ratio);
    const val = maxPct * ratio;
    const lbl = val === 0 ? '0%' : (Number.isInteger(val) ? val : val.toFixed(1)) + '%';
    parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (ratio === 0 ? 'var(--border-strong)' : 'var(--border)') + '" stroke-width="1" ' + (ratio > 0 ? 'stroke-dasharray="2 3"' : '') + '/>');
    parts.push('<text x="' + (padL - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="var(--ink-3)">' + esc(lbl) + '</text>');
  });

  list.forEach((item, i) => {
    const pctVal = pctValues[i] || 0;
    const x = padL + i * slotW + (slotW - barW) / 2;
    const bh = item.usd > 0 ? Math.max(4, (pctVal / maxPct) * plotH) : 2;
    const y = padT + plotH - bh;
    const lbl = isDaily
      ? item.label
      : String(new Date(item.hourMs + offsetMs).getUTCHours()).padStart(2, '0') + ':00';
    const fill = item.usd > 0 ? 'var(--accent)' : 'var(--track)';
    const opacity = item.usd > 0 ? '0.82' : '1';
    parts.push(
      '<g class="h-bar-g" data-lbl="' + esc(lbl) + '" data-pct="' + pctVal + '" data-usd="' + item.usd + '" data-tok="' + item.tokens + '" data-steps="' + item.steps + '">' +
        '<rect x="' + (padL + i * slotW).toFixed(1) + '" y="' + padT + '" width="' + slotW.toFixed(1) + '" height="' + plotH + '" fill="transparent" style="cursor:pointer"/>' +
        '<rect class="h-bar-rect" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2.5" fill="' + fill + '" fill-opacity="' + opacity + '"/>' +
      '</g>'
    );
    if (i % tickStep === 0 || i === list.length - 1) {
      parts.push('<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="10.5" fill="var(--ink-3)">' + esc(lbl) + '</text>');
    }
  });

  svg.innerHTML = parts.join('');
  svg.onmousemove = (e) => {
    const g = e.target.closest('.h-bar-g');
    if (!g) return;
    const lbl = g.getAttribute('data-lbl');
    const pct = Number(g.getAttribute('data-pct') || 0);
    const usd = Number(g.getAttribute('data-usd') || 0);
    const tok = Number(g.getAttribute('data-tok') || 0);
    const st = Number(g.getAttribute('data-steps') || 0);
    tip.textContent = lbl + ' · ' + fmtPct(pct, usd) + ' (' + fmtTok(tok) + ' tok, ' + st + (lang === 'zh' ? ' 轮 · 参考 ' : ' steps · ref ') + fmtUsd(usd) + ')';
    tip.classList.add('show');
  };
  svg.onmouseleave = () => tip.classList.remove('show');
}

async function loadMemberDetail(memberId) {
  const box = document.getElementById('detail-cell-' + memberId);
  if (!box) return;
  box.innerHTML = '<div style="font-size:12.5px;color:var(--ink-3)">' + (lang === 'zh' ? '加载明细中...' : 'Loading details...') + '</div>';
  const qs = new URLSearchParams({ period });
  try {
    const res = await fetch('/api/board/member/' + encodeURIComponent(memberId) + '?' + qs.toString(), { headers: viewHeaders() });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const caps = d.caps || {};
    const q = d.quota || {};
    const isPoolMode = q.quotaMode === 'pool';
    const quotaPct = q.quotaPct ?? 100;
    const tb = d.tokensBreakdown || {};

    const shareWinItem = (lbl, winObj, usedUsd) => {
      const w = winObj || {};
      const st = w.quotaStatus || 'ok';
      const barPct = Math.min(100, Number(w.quotaUsedPct) || 0);
      const rightTxt = isPoolMode
        ? '<strong style="color:var(--ink)">' + (w.quotaUsedPct || 0) + '%</strong> <span style="color:var(--ink-3)">/ ' + (lang === 'zh' ? '份额 ' : 'quota ') + quotaPct + '% (' + (lang === 'zh' ? '参考 ' : 'ref ') + fmtUsd(usedUsd) + ')</span>'
        : '<strong style="color:var(--ink)">' + fmtPct(w.sharePct || 0, usedUsd) + '</strong> <span style="color:var(--ink-3)">/ ' + (lang === 'zh' ? '份额 ' : 'quota ') + quotaPct + '% (' + (lang === 'zh' ? '参考 ' : 'ref ') + fmtUsd(usedUsd) + ')</span>';
      return '<div style="margin-bottom:9px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">' +
          '<span style="color:var(--ink-2)">' + esc(lbl) + '</span>' +
          '<span class="num">' + rightTxt + '</span>' +
        '</div>' +
        '<div class="meter-track"><div class="meter-fill ' + esc(st) + '" style="width:' + barPct + '%"></div></div>' +
      '</div>';
    };

    const cacheBox =
      '<div class="detail-sub-box num">' +
        '<div style="display:flex;justify-content:space-between;margin-bottom:3px">' +
          '<span>' + (lang === 'zh' ? '缓存命中率' : 'Cache hit rate') + '</span>' +
          '<strong style="color:var(--good)">' + (tb.cacheHitPct || 0) + '%</strong>' +
        '</div>' +
        '<div style="color:var(--ink-3)">In ' + fmtTok(tb.inputTokens) + ' · Out ' + fmtTok(tb.outputTokens) + ' · Cache ' + fmtTok(tb.cacheReadTokens) +
          (tb.cacheSavedUsd > 0 ? ' · ' + (lang === 'zh' ? '省约参考 ' : 'saved ref ') + fmtUsd(tb.cacheSavedUsd) : '') +
        '</div>' +
      '</div>';

    const mColor = (lastBoardMembers[memberId] && lastBoardMembers[memberId].color) || 'var(--accent)';
    const maxD = Math.max(0.01, ...(d.daily7d || []).map((x) => x.usd));
    const bars7d = (d.daily7d || []).map((x) =>
      '<div class="mini-col" title="' + esc(x.label) + ' · ' + fmtPct(x.sharePct || 0, x.usd) + ' (' + (x.steps || 0) + (lang === 'zh' ? ' 轮 · 参考 ' : ' steps · ref ') + fmtUsd(x.usd) + ')">' +
        '<div class="mini-bar" style="height:' + (x.usd > 0 ? Math.max(8, Math.round((x.usd / maxD) * 100)) : 4) + '%;background:' + (x.usd > 0 ? esc(mColor) : 'var(--track)') + ';opacity:' + (x.usd > 0 ? '0.85' : '1') + '"></div>' +
        '<span class="mini-lbl num">' + esc(x.label.slice(3)) + '</span>' +
      '</div>'
    ).join('');

    const devRows = (d.devices || []).length
      ? '<div class="dev-list">' + d.devices.slice(0, 4).map((dev) => {
          const shortId = '#' + String(dev.deviceId || '').slice(-4);
          return '<div class="dev-row num">' +
            '<span class="mono" style="color:var(--ink-2)">' + esc(shortId) + ' · ' + fmtPct(dev.sharePct || 0, dev.totalUsd) + ' (' + fmtTok(dev.tokens || 0) + ' tok)</span>' +
            '<span style="color:var(--ink-3)">' + esc(fmtAgo(dev.lastUpdatedAt)) + '</span>' +
          '</div>';
        }).join('') + '</div>'
      : '';

    const estTip = lang === 'zh' ? '未知新模型枚举，按保守参考单价估算' : 'Unmapped model enum priced at conservative fallback rate';
    const modRows = (d.modelBreakdown || []).length
      ? d.modelBreakdown.slice(0, 6).map((m, i) =>
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;margin-bottom:7px">' +
            '<span class="model-name" style="font-size:12.5px"><span class="dot" style="width:6px;height:6px;background:' + NOTION_MODEL_COLORS[i % NOTION_MODEL_COLORS.length] + '"></span>' + esc(m.model) + (m.isEstimated ? ' <span class="ntag ntag-gray" title="' + esc(estTip) + '">est.</span>' : '') + '</span>' +
            '<span class="num"><strong style="color:var(--ink)">' + fmtPct(m.sharePct, m.usd) + '</strong> <span style="color:var(--ink-3)">(' + fmtUsd(m.usd) + ')</span></span>' +
          '</div>'
        ).join('')
      : '<div style="font-size:12.5px;color:var(--ink-3)">' + (lang === 'zh' ? '该窗口暂无记录' : 'No usage in this window') + '</div>';

    const auditNote = (d.recentIntegrityEvents || []).length
      ? '<div class="detail-sub-box" style="color:var(--danger)">' +
          esc(lang === 'zh' ? '近期审计提醒：' : 'Recent audit flag: ') + esc(d.recentIntegrityEvents[0].summary) +
        '</div>'
      : '';

    const srcIdePct = d.sources?.desktopPct || 0;
    const srcCliPct = d.sources?.cliPct || 0;
    const srcSummary = (d.sources?.desktopUsd > 0 || d.sources?.cliUsd > 0)
      ? (lang === 'zh' ? '桌面 ' : 'IDE ') + srcIdePct + '% / CLI ' + srcCliPct + '% · ' + (d.deviceCount || 0) + (lang === 'zh' ? ' 台设备' : ' devices')
      : (d.deviceCount || 0) + (lang === 'zh' ? ' 台设备' : ' devices');

    box.innerHTML =
      '<div class="detail-grid">' +
        '<div class="detail-col"><h4>' + (lang === 'zh' ? '多窗口占比与缓存效率' : 'Window shares & cache efficiency') + '</h4>' +
          shareWinItem(lang === 'zh' ? '今日' : 'Daily', q.today, caps.dailyUsedUsd) +
          shareWinItem(lang === 'zh' ? '近 7 天' : '7 days', q.weekly, caps.weeklyUsedUsd) +
          shareWinItem(lang === 'zh' ? '本周期' : 'Cycle', q.cycle, caps.cycleUsedUsd) +
          cacheBox +
        '</div>' +
        '<div class="detail-col"><h4>' + (lang === 'zh' ? '近 7 天走势与设备占比' : '7-day trend & devices') + '</h4>' +
          '<div class="mini-bars">' + bars7d + '</div>' +
          '<div style="font-size:12px;color:var(--ink-3);margin-top:9px" class="num">' + esc(srcSummary) + '</div>' +
          devRows +
        '</div>' +
        '<div class="detail-col"><h4>' + (lang === 'zh' ? '模型使用占比' : 'Model share') + '</h4>' + modRows + auditNote + '</div>' +
      '</div>';
  } catch (e) {
    box.innerHTML = '<div style="font-size:12.5px;color:var(--danger)">' + esc(e.message) + '</div>';
  }
}

function getSortedMembers(members) {
  const arr = (members || []).slice();
  const dir = sortDir === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    let va = 0;
    let vb = 0;
    if (sortKey === 'cap') {
      va = Number(a.quotaUsedPct) || 0;
      vb = Number(b.quotaUsedPct) || 0;
    } else if (sortKey === 'tokens') {
      va = Number(a.usedTokens) || 0;
      vb = Number(b.usedTokens) || 0;
    } else if (sortKey === 'active') {
      va = Number(a.lastSeenAt) || 0;
      vb = Number(b.lastSeenAt) || 0;
    } else {
      va = Number(a.usedUsd) || 0;
      vb = Number(b.usedUsd) || 0;
    }
    if (va !== vb) return (va - vb) * dir;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
  return arr;
}

function syncSortHeaders() {
  document.querySelectorAll('#memberTableHead th.sortable').forEach((th) => {
    const k = th.getAttribute('data-sort');
    const isAct = k === sortKey;
    th.classList.toggle('active-sort', isAct);
    const ind = th.querySelector('.sort-ind');
    if (ind) ind.textContent = isAct ? (sortDir === 'asc' ? '↑' : '↓') : '';
  });
}

function renderMemberRows(d) {
  syncSortHeaders();
  const tbody = document.getElementById('memberRows');
  const hasPlanSplit = Number(d.rules?.monthlyPlanCost || 0) > 0;
  const planCur = d.rules?.monthlyPlanCurrency || 'USD';
  const estTip = lang === 'zh' ? '未知新模型枚举，按保守参考单价估算' : 'Unmapped model enum priced at conservative fallback rate';

  if (!d.members || d.members.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" style="border-bottom:none;padding:0">' +
      '<div class="empty-box">' +
        '<h3>' + esc(lang === 'zh' ? '3 步开启你的 Google 家庭组透明账本' : 'Set up your Google Family Group board in 3 steps') + '</h3>' +
        '<ol class="empty-steps">' +
          '<li>1. ' + esc(lang === 'zh' ? '点下方按钮解锁「家庭组管理」（输入 AGY_FAMILY_ADMIN_KEY）' : 'Unlock Family Group Manager below using AGY_FAMILY_ADMIN_KEY') + '</li>' +
          '<li>2. ' + esc(lang === 'zh' ? '添加家庭成员（最多 6 人：1 位管理员 + 5 位成员），复制一行接入命令发给成员' : 'Add up to 6 family members (1 manager + 5 members) and share each 1-line setup command') + '</li>' +
          '<li>3. ' + esc(lang === 'zh' ? '成员粘贴回车即可在 IDE 与 CLI 中通用 /family 指令，仅上报脱敏数值统计' : 'Members paste and run once — /family works in both IDE & CLI with zero privacy leak') + '</li>' +
        '</ol>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-primary" id="emptyOpenAdminBtn">' + esc(lang === 'zh' ? '打开家庭组管理，添加成员' : 'Open Family Manager') + '</button>' +
          '<button class="btn" id="emptyOpenGuideBtn">' + esc(t('guideBtn')) + '</button>' +
        '</div>' +
      '</div></td></tr>';
    document.getElementById('emptyOpenAdminBtn')?.addEventListener('click', () => document.getElementById('adminBtn').click());
    document.getElementById('emptyOpenGuideBtn')?.addEventListener('click', () => document.getElementById('guideBtn').click());
    return;
  }

  const triSvg = '<svg width="9" height="9" viewBox="0 0 10 10" fill="currentColor"><path d="M3 1.8L7.8 5L3 8.2V1.8Z"/></svg>';
  const sorted = getSortedMembers(d.members);
  const isPoolMode = d.summary?.quotaMode === 'pool';
  const memberCount = Number(d.summary?.memberCount) || sorted.length || 1;
  tbody.innerHTML = sorted.map((m) => {
    const qStatus = m.quotaStatus || 'ok';
    const qPct = m.quotaPct ?? 100;
    const qUsed = Number(m.quotaUsedPct) || 0;
    const barW = memberCount <= 1 && !isPoolMode
      ? (m.usedUsd > 0 ? 100 : 0)
      : Math.min(100, qUsed);
    const isExpanded = expandedMemberId === m.id;
    const isMe = Boolean(myMemberId && m.id === myMemberId);
    const roleTag = m.role === 'manager' ? '<span class="ntag ntag-gray">' + esc(t('roleManagerShort')) + '</span>' : '';
    const meTag = isMe ? '<span class="ntag ntag-blue">' + (lang === 'zh' ? '我' : 'You') + '</span>' : '';
    const statusTag = qStatus === 'over'
      ? '<span class="ntag ntag-over">' + esc(t('over')) + '</span>'
      : qStatus === 'warn'
        ? '<span class="ntag ntag-warn">' + esc(t('warn')) + '</span>'
        : '';
    const integrityTag = m.integrityFlags7d > 0
      ? '<span class="ntag ntag-over" title="' + esc(lang === 'zh' ? '近 7 天检测到上报回退或本地库减少，服务端已保留高水位' : 'Rollback or DB shrink detected in last 7d; high-water preserved') + '">' + (lang === 'zh' ? '审计异常 ' : 'Audit ') + m.integrityFlags7d + '</span>'
      : '';

    const quotaModeHint = m.isAutoQuota
      ? (lang === 'zh' ? '均分' : 'equal')
      : (lang === 'zh' ? '自定义' : 'custom');
    let meterLeft = '';
    let meterRight = '';
    if (isPoolMode) {
      meterLeft = '<span class="meter-pct num ' + esc(qStatus) + '">' + (lang === 'zh' ? '已用 ' : 'Used ') + qUsed + '%</span>';
      meterRight = '<span class="meter-cap num">' + (lang === 'zh' ? '份额 ' : 'Quota ') + qPct + '% (' + esc(quotaModeHint) + ')</span>';
    } else if (memberCount <= 1) {
      meterLeft = '<span class="meter-pct num" style="color:var(--good)">' + (lang === 'zh' ? '份额 100%' : 'Quota 100%') + '</span>';
      meterRight = '<span class="meter-cap num">' + (lang === 'zh' ? '单成员独享' : 'Solo member') + '</span>';
    } else {
      meterLeft = '<span class="meter-pct num ' + esc(qStatus) + '">' + (m.usedUsd > 0 ? (lang === 'zh' ? '相对 ' : 'Rel ') + qUsed + '%' : '0%') + '</span>';
      meterRight = '<span class="meter-cap num">' + (lang === 'zh' ? '份额 ' : 'Quota ') + qPct + '% (' + esc(quotaModeHint) + ')</span>';
    }

    const topMod = m.topModels && m.topModels[0];
    const primaryModel = topMod
      ? esc(topMod.model) +
        (topMod.sharePct !== undefined && m.topModels.length > 1 ? ' <span class="num" style="color:var(--ink-3);font-weight:400">' + topMod.sharePct + '%</span>' : '') +
        (topMod.isEstimated ? ' <span class="ntag ntag-gray" title="' + esc(estTip) + '">est.</span>' : '')
      : '<span style="color:var(--ink-3)">—</span>';

    const clientParts = [];
    if (m.sources.desktopUsd > 0 && m.sources.cliUsd > 0) {
      clientParts.push((lang === 'zh' ? '桌面 ' : 'IDE ') + (m.sources.desktopPct ?? 0) + '%');
      clientParts.push('CLI ' + (m.sources.cliPct ?? 0) + '%');
    } else if (m.sources.desktopUsd > 0) {
      clientParts.push((lang === 'zh' ? '桌面 IDE 100%' : 'IDE 100%'));
    } else if (m.sources.cliUsd > 0) {
      clientParts.push('CLI 100%');
    }
    const fallbackClient = m.lastClientKind === 'extension'
      ? (lang === 'zh' ? '桌面扩展' : 'Desktop IDE')
      : m.lastClientKind === 'cli'
        ? 'CLI'
        : '—';
    const clientSub = clientParts.length ? clientParts.join(' / ') : fallbackClient;

    const subParts = [];
    if (isPoolMode && m.usedUsd > 0) {
      subParts.push((lang === 'zh' ? '占总池 ' : 'pool ') + (m.poolUsedPct || 0) + '%');
    }
    if (hasPlanSplit && m.usedUsd > 0) {
      subParts.push((lang === 'zh' ? '分摊 ' : 'split ') + fmtMoney(m.estPlanSplit, planCur));
    }
    subParts.push((lang === 'zh' ? '参考 ' : 'ref ') + fmtUsd(m.usedUsd));

    let rowHtml = '<tr class="member-row' + (isMe ? ' is-me' : '') + '" data-member-id="' + esc(m.id) + '">' +
      '<td><div class="member-cell">' +
        '<span class="toggle-tri' + (isExpanded ? ' open' : '') + '">' + triSvg + '</span>' +
        '<span class="dot" style="background:' + esc(m.color) + '"></span>' +
        '<div>' +
          '<div class="member-name-row"><span class="member-name">' + esc(m.name) + '</span>' + roleTag + meTag + statusTag + integrityTag + '</div>' +
          '<div class="member-sub"><span class="live-dot ' + (m.online ? 'on' : 'off') + '"></span><span>' + esc(m.online ? t('online') : t('offline')) + '</span><span>' + esc(fmtAgo(m.lastSeenAt)) + '</span></div>' +
        '</div>' +
      '</div></td>' +
      '<td><div class="meter-box">' +
        '<div class="meter-top">' + meterLeft + meterRight + '</div>' +
        '<div class="meter-track"><div class="meter-fill ' + esc(qStatus) + '" style="width:' + barW + '%"></div></div>' +
      '</div></td>' +
      '<td class="r"><div class="spend-cell num">' + fmtPct(m.sharePct, m.usedUsd) + '</div><div class="sub-cell num">' + esc(subParts.join(' · ')) + '</div></td>' +
      '<td class="r"><div class="num" style="font-weight:500">' + fmtTok(m.usedTokens) + '</div><div class="sub-cell num">' + m.steps + (lang === 'zh' ? ' 轮' : ' steps') + (m.cacheHitPct > 0 ? ' · ' + m.cacheHitPct + '% ' + (lang === 'zh' ? '缓存' : 'cache') : '') + '</div></td>' +
      '<td><div style="font-size:13.5px;font-weight:500;white-space:nowrap">' + primaryModel + '</div><div class="sub-cell num">' + esc(clientSub) + '</div></td>' +
    '</tr>';
    if (isExpanded) {
      rowHtml += '<tr class="detail-row"><td colspan="5" id="detail-cell-' + esc(m.id) + '"></td></tr>';
    }
    return rowHtml;
  }).join('');
}

function renderBoard(d) {
  const title = d.boardTitle || 'Antigravity Family Board';
  document.getElementById('boardTitle').textContent = title;
  document.getElementById('crumbTitle').textContent = title;
  document.title = title + ' — agy-family';
  document.getElementById('updatedLine').textContent =
    (lang === 'zh' ? '桌面 IDE 与 CLI 实时只读同步 · 更新于 ' : 'Read-only Desktop IDE & CLI sync · Updated ') +
    new Date(d.generatedAt).toLocaleTimeString();

  const s = d.summary || {};
  const isPoolMode = s.quotaMode === 'pool';
  const periodNames = isPoolMode
    ? {
        today: lang === 'zh' ? '今日共享总池消耗比例' : 'Today&#39;s shared pool usage',
        '7d': lang === 'zh' ? '近 7 天共享总池消耗比例' : '7-day shared pool usage',
        cycle: lang === 'zh' ? '本周期共享总池消耗比例' : 'Current cycle shared pool usage',
        '30d': lang === 'zh' ? '近 30 天共享总池消耗比例' : '30-day shared pool usage',
      }
    : {
        today: lang === 'zh' ? '今日家庭组总用量' : 'Today&#39;s family group usage',
        '7d': lang === 'zh' ? '近 7 天家庭组总用量' : 'Last 7 days family group usage',
        cycle: lang === 'zh' ? '本周期家庭组总用量' : 'Current cycle family group usage',
        '30d': lang === 'zh' ? '近 30 天家庭组总用量' : 'Last 30 days family group usage',
      };
  document.getElementById('heroEyebrow').innerHTML = periodNames[d.period] || t('heroSpend');

  const maxSeats = d.rules.maxMembers || 6;
  document.getElementById('rulesLine').textContent = isPoolMode
    ? (lang === 'zh'
        ? 'Google 家庭组（上限 ' + maxSeats + ' 人）· 共享总池 ' + Number(s.poolTotalCredits || 0).toLocaleString() + ' Credits · 按成员配额比例 (%) 核算，金额仅作参考（每月 ' + d.rules.cycleResetDay + ' 日重置，点击表头排序或点击行展开详情）'
        : 'Google Family Group (up to ' + maxSeats + ') · Shared pool ' + Number(s.poolTotalCredits || 0).toLocaleString() + ' Credits · Tracked by percentage share (resets day ' + d.rules.cycleResetDay + ')')
    : (lang === 'zh'
        ? 'Google 家庭组（上限 ' + maxSeats + ' 人）· 按组内使用占比 (%) 与分配份额对比核算，金额仅作参考（每月 ' + d.rules.cycleResetDay + ' 日重置，点击表头排序或点击行展开详情）'
        : 'Google Family Group (up to ' + maxSeats + ') · Evaluated by group usage % vs allocated share %, with USD as reference only (resets day ' + d.rules.cycleResetDay + ')');

  // Notion Callout Banner for Shared Credits Reconciliation & Runway
  const rec = d.creditsReconciliation || {};
  const cyc = d.cycleInfo || {};
  const banner = document.getElementById('reconcileBanner');
  const okSvg = '<svg class="callout-icon" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.4"/><path d="M5.2 8.2L7.1 10.1L11 6.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const warnSvg = '<svg class="callout-icon" viewBox="0 0 16 16" fill="none"><path d="M8 2.2L14.2 13.2H1.8L8 2.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.4V9.5M8 11.4V11.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

  if (rec.unattributedWarning) {
    banner.className = 'callout show warn-box';
    const offlineNames = (rec.offlineDuringWindow || []).map((x) => x.name).join('、') || (lang === 'zh' ? '无' : 'none');
    const zeroOnlineNames = (rec.zeroReportedOnlineDuringWindow || []).map((x) => x.name).join('、') || (lang === 'zh' ? '无' : 'none');
    banner.innerHTML = warnSvg +
      '<div><div class="callout-strong">' + (lang === 'zh' ? '共享 AI Credits 对账异常（检测到未归因消耗）' : 'Unattributed shared Credits drop detected') + '</div><div>' +
      (lang === 'zh'
        ? '共享池减少 ' + rec.deltaCredits + ' Credits（约参考 ' + fmtUsd(rec.expectedUsdFromDrop) + '），同窗口全员仅上报 ' + fmtUsd(rec.reportedUsd) + '。期间离线：' + esc(offlineNames) + '；在线但 0 上报：' + esc(zeroOnlineNames)
        : 'Shared pool dropped ' + rec.deltaCredits + ' credits (~' + fmtUsd(rec.expectedUsdFromDrop) + ') vs ' + fmtUsd(rec.reportedUsd) + ' reported. Offline: ' + esc(offlineNames) + '; online with $0: ' + esc(zeroOnlineNames)) +
      '</div></div>';
  } else if (rec.hasSnapshots && rec.previous) {
    const runwayEarly = Boolean(rec.runsOutBeforeReset);
    banner.className = runwayEarly ? 'callout show amber-box' : 'callout show';
    const runwayText = rec.dailyBurnCredits > 0 && rec.estimatedDaysLeft !== null
      ? (lang === 'zh'
          ? ' · 日均约 -' + rec.dailyBurnCredits + ' Credits，按当前节奏预计可撑 <strong class="num">' + rec.estimatedDaysLeft + ' 天</strong>' + (runwayEarly ? '（早于 ' + esc(cyc.nextResetLabel || '') + ' 重置日，建议留意节奏）' : '')
          : ' · ~' + rec.dailyBurnCredits + '/day burn, est. <strong class="num">' + rec.estimatedDaysLeft + 'd</strong> runway' + (runwayEarly ? ' (before ' + esc(cyc.nextResetLabel || '') + ' reset)' : ''))
      : '';
    banner.innerHTML = (runwayEarly ? warnSvg : okSvg) +
      '<div><span class="callout-strong">' + (lang === 'zh' ? (runwayEarly ? '共享池续航提醒' : '共享池已对账') : (runwayEarly ? 'Shared Credits pacing notice' : 'Shared pool reconciled')) + '</span> · ' +
      (lang === 'zh'
        ? '当前余额 <strong class="num">' + rec.latest.balance + '</strong> Credits（较上次 ' + (rec.deltaCredits >= 0 ? '-' + rec.deltaCredits : '+' + Math.abs(rec.deltaCredits)) + '，同窗口上报参考 ' + fmtUsd(rec.reportedUsd) + '）' + runwayText
        : 'Balance <strong class="num">' + rec.latest.balance + '</strong> credits (delta ' + (rec.deltaCredits >= 0 ? '-' + rec.deltaCredits : '+' + Math.abs(rec.deltaCredits)) + ', reported ref ' + fmtUsd(rec.reportedUsd) + ')' + runwayText) +
      '</div>';
  } else {
    banner.className = 'callout';
  }

  // Hero Summary (Percentage / Tokens primary, USD muted secondary reference)
  const tb = d.tokensBreakdown || {};
  if (isPoolMode) {
    document.getElementById('heroTotalUsd').textContent = (s.poolUsedPct ?? 0) + '%';
    const measuredStr = s.measuredPoolUsedPct !== null && s.measuredPoolUsedPct !== undefined
      ? (lang === 'zh' ? ' · 快照实测已用 ' + s.measuredPoolUsedPct + '%' : ' · measured ' + s.measuredPoolUsedPct + '%')
      : '';
    document.getElementById('heroCapContext').textContent = lang === 'zh'
      ? '总池 ' + Number(s.poolTotalCredits || 0).toLocaleString() + ' Credits' + measuredStr + ' · 折算参考 ' + fmtUsd(s.totalUsd)
      : 'of ' + Number(s.poolTotalCredits || 0).toLocaleString() + ' Credits' + measuredStr + ' · ref ' + fmtUsd(s.totalUsd);
  } else {
    document.getElementById('heroTotalUsd').textContent = fmtTok(s.totalTokens) + ' Tokens';
    document.getElementById('heroCapContext').textContent = lang === 'zh'
      ? (s.totalSteps || 0) + ' 轮对话 · 折算参考 ' + fmtUsd(s.totalUsd)
      : (s.totalSteps || 0) + ' steps · ref ' + fmtUsd(s.totalUsd);
  }

  const pacingParts = [];
  if (cyc.nextResetLabel) {
    pacingParts.push(lang === 'zh' ? '距 ' + cyc.nextResetLabel + ' 重置剩 ' + cyc.daysRemaining + ' 天' : cyc.daysRemaining + 'd until ' + cyc.nextResetLabel + ' reset');
  }
  if (isPoolMode && cyc.projectedCyclePoolPct !== null && cyc.projectedCyclePoolPct !== undefined && cyc.projectedCyclePoolPct > 0) {
    pacingParts.push((lang === 'zh' ? '预计本周期消耗总池 ' : 'Est. cycle pool ') + cyc.projectedCyclePoolPct + '%');
  }
  if (s.totalUsd > 0 && (tb.desktopSharePct > 0 || tb.cliSharePct > 0)) {
    pacingParts.push((lang === 'zh' ? '桌面 IDE ' : 'IDE ') + (tb.desktopSharePct || 0) + '% · CLI ' + (tb.cliSharePct || 0) + '%');
  }
  if (Number(d.rules?.monthlyPlanCost || 0) > 0) {
    pacingParts.push((lang === 'zh' ? '月费分摊基准 ' : 'Plan ') + fmtMoney(d.rules.monthlyPlanCost, d.rules.monthlyPlanCurrency));
  }
  if (cyc.dailyAvgUsd > 0) {
    pacingParts.push((lang === 'zh' ? '日均参考 ' : 'Avg ref ') + fmtUsd(cyc.dailyAvgUsd) + (lang === 'zh' ? '/天' : '/day'));
  }
  document.getElementById('heroPacing').innerHTML = pacingParts.map((p) => '<span>' + esc(p) + '</span>').join('<span class="pacing-sep">·</span>');

  const overCnt = Number(s.overQuotaCount) || 0;
  const warnCnt = Number(s.warnQuotaCount) || 0;
  const quotaTagCls = overCnt > 0 ? 'ntag-over' : warnCnt > 0 ? 'ntag-warn' : 'ntag-good';
  const quotaSummary = overCnt > 0
    ? (lang === 'zh' ? overCnt + ' 人超份额' : overCnt + ' over share')
    : warnCnt > 0
      ? (lang === 'zh' ? warnCnt + ' 人偏高' : warnCnt + ' above share')
      : (lang === 'zh' ? '份额均衡' : 'Balanced');
  const hasCustomQuota = (d.members || []).some((m) => !m.isAutoQuota);
  const equalShareLbl = s.memberCount > 0 ? (Math.round((100 / s.memberCount) * 10) / 10) + '%' : '100%';
  const quotaSub = hasCustomQuota
    ? (lang === 'zh' ? '按自定义比例核算' : 'Custom quota split')
    : (lang === 'zh' ? '自动均分 · 每人 ' + equalShareLbl : 'Equal split · ' + equalShareLbl + ' each');

  const creditsSub = rec.estimatedDaysLeft !== null && rec.estimatedDaysLeft !== undefined
    ? (lang === 'zh' ? '预计可撑 ' + rec.estimatedDaysLeft + ' 天' : '~' + rec.estimatedDaysLeft + 'd left')
    : rec.latest
      ? (rec.latest.note || fmtAgo(rec.latest.recorded_at))
      : (lang === 'zh' ? '点击登记对账 →' : 'Log balance →');

  document.getElementById('heroStats').innerHTML =
    '<div class="prop-cell">' +
      '<span class="prop-k">' + esc(lang === 'zh' ? '配额状态' : 'Quota status') + '</span>' +
      '<span class="prop-v"><span class="ntag ' + quotaTagCls + '">' + esc(quotaSummary) + '</span></span>' +
      '<span class="prop-s num">' + esc(quotaSub) + '</span>' +
    '</div>' +
    '<div class="prop-cell">' +
      '<span class="prop-k">' + esc(lang === 'zh' ? '缓存命中' : 'Cache hit') + '</span>' +
      '<span class="prop-v num">' + (tb.totalTokens > 0 ? (tb.cacheHitPct || 0) + '%' : '—') + '</span>' +
      '<span class="prop-s num">' + (tb.cacheSavedUsd > 0 ? (lang === 'zh' ? '省约参考 ' : 'Saved ref ') + fmtUsd(tb.cacheSavedUsd) : (lang === 'zh' ? '暂无缓存读' : 'No cache yet')) + '</span>' +
    '</div>' +
    '<div class="prop-cell">' +
      '<span class="prop-k">' + esc(lang === 'zh' ? '在线成员' : 'Online') + '</span>' +
      '<span class="prop-v num">' + s.onlineCount + ' / ' + s.memberCount + '</span>' +
      '<span class="prop-s">' + esc(lang === 'zh' ? d.rules.offlineAlertHours + 'h 内同步' : 'within ' + d.rules.offlineAlertHours + 'h') + '</span>' +
    '</div>' +
    '<button type="button" class="prop-cell clickable" id="creditsPropBtn" title="' + esc(lang === 'zh' ? '点击打开共享池对账面板' : 'Open Credits reconciliation') + '">' +
      '<span class="prop-k">' + esc(lang === 'zh' ? '共享 Credits' : 'Shared Credits') + '</span>' +
      '<span class="prop-v num">' + (rec.latest ? esc(String(rec.latest.balance)) : (s.poolTotalCredits > 0 ? esc(String(s.poolTotalCredits)) : '—')) + '</span>' +
      '<span class="prop-s" style="' + (rec.runsOutBeforeReset ? 'color:var(--warn)' : '') + '">' + esc(creditsSub) + '</span>' +
    '</button>';

  document.getElementById('creditsPropBtn')?.addEventListener('click', () => {
    pendingAdminTab = 'credits';
    document.getElementById('adminBtn').click();
    if (adminKey) activateAdminTab('credits');
  });

  // Proportional Share Ribbon
  const ribbon = document.getElementById('shareRibbon');
  const legend = document.getElementById('shareLegend');
  const activeSpenders = (d.members || []).filter((m) => m.usedUsd > 0);
  if (!activeSpenders.length) {
    ribbon.innerHTML = '';
    legend.innerHTML = '<span style="color:var(--ink-3)">' + (lang === 'zh' ? '当前窗口暂无用量分布' : 'No usage recorded in this window yet') + '</span>';
  } else {
    ribbon.innerHTML = activeSpenders.map((m) =>
      '<div class="ribbon-seg" data-jump-member="' + esc(m.id) + '" style="width:' + Math.max(1.5, m.sharePct) + '%;background:' + esc(m.color) + '" title="' + esc(m.name) + ' · ' + fmtPct(m.sharePct, m.usedUsd) + ' / ' + (lang === 'zh' ? '份额 ' : 'quota ') + (m.quotaPct ?? 100) + '% (' + (lang === 'zh' ? '参考 ' : 'ref ') + fmtUsd(m.usedUsd) + ')"></div>'
    ).join('');
    legend.innerHTML = activeSpenders.slice(0, 6).map((m) =>
      '<span class="legend-item"><span class="dot" style="background:' + esc(m.color) + '"></span><span>' + esc(m.name) + '</span><strong class="num" style="color:var(--ink);font-weight:600">' + fmtPct(m.sharePct, m.usedUsd) + '</strong>' +
      (s.memberCount > 1 ? '<span class="num" style="color:var(--ink-3)">(' + (lang === 'zh' ? '份额 ' : 'quota ') + (m.quotaPct ?? 0) + '%)</span>' : '') +
      '</span>'
    ).join('');
  }

  // Cache member metadata & render sortable table
  lastBoardMembers = {};
  (d.members || []).forEach((m) => { lastBoardMembers[m.id] = m; });
  renderMemberRows(d);

  // Synced SVG Activity / Daily Trend Chart
  renderActivityChart(d);

  // Model Mix Breakdown (Percentage primary, USD secondary reference)
  const ml = document.getElementById('modelList');
  const estTip = lang === 'zh' ? '未知新模型枚举，按保守参考单价估算' : 'Unmapped model enum priced at conservative fallback rate';
  if (!d.modelBreakdown || d.modelBreakdown.length === 0) {
    ml.innerHTML = '<div style="color:var(--ink-3);font-size:13px">' + (lang === 'zh' ? '当前窗口暂无模型使用记录' : 'No model usage in this window yet') + '</div>';
  } else {
    ml.innerHTML = d.modelBreakdown.slice(0, 6).map((m, i) => {
      const c = NOTION_MODEL_COLORS[i % NOTION_MODEL_COLORS.length];
      const barPct = m.usd > 0 ? Math.max(1.5, Math.min(100, m.sharePct)) : 0;
      return '<div>' +
        '<div class="model-row">' +
          '<span class="model-name"><span class="dot" style="width:7px;height:7px;background:' + c + '"></span>' + esc(m.model) + (m.isEstimated ? ' <span class="ntag ntag-gray" title="' + esc(estTip) + '">est.</span>' : '') + '</span>' +
          '<span class="num" style="font-size:12.5px"><strong style="color:var(--ink)">' + fmtPct(m.sharePct, m.usd) + '</strong> <span style="color:var(--ink-3)">(' + (lang === 'zh' ? '参考 ' : 'ref ') + fmtUsd(m.usd) + ')</span></span>' +
        '</div>' +
        '<div class="meter-track"><div class="meter-fill" style="width:' + barPct + '%;background:' + c + ';opacity:0.85"></div></div>' +
      '</div>';
    }).join('');
  }

  // Compact Token Composition Strip inside Model Mix box
  const tokEl = document.getElementById('tokenMixBar');
  if (tb.totalTokens > 0) {
    const inPct = Math.round((tb.inputTokens / tb.totalTokens) * 1000) / 10;
    const outPct = Math.round((tb.outputTokens / tb.totalTokens) * 1000) / 10;
    const cachePct = Math.max(0, Math.round((tb.cacheReadTokens / tb.totalTokens) * 1000) / 10);
    tokEl.innerHTML =
      '<div class="tok-strip">' +
        '<div class="tok-strip-head">' +
          '<span style="font-weight:500;color:var(--ink-2)">' + esc(lang === 'zh' ? 'Token 构成与缓存效率' : 'Token mix & cache efficiency') + '</span>' +
          '<span class="num" style="color:var(--good);font-weight:600">' + (tb.cacheHitPct || 0) + '% ' + esc(lang === 'zh' ? '缓存命中' : 'cache hit') + '</span>' +
        '</div>' +
        '<div class="tok-bar">' +
          (tb.cacheReadTokens > 0 ? '<span style="width:' + Math.max(1, cachePct) + '%;background:#448361;opacity:0.85" title="Cache Read ' + fmtTok(tb.cacheReadTokens) + '"></span>' : '') +
          (tb.inputTokens > 0 ? '<span style="width:' + Math.max(1, inPct) + '%;background:#2383e2;opacity:0.85" title="Input ' + fmtTok(tb.inputTokens) + '"></span>' : '') +
          (tb.outputTokens > 0 ? '<span style="width:' + Math.max(1, outPct) + '%;background:#d9730d;opacity:0.85" title="Output ' + fmtTok(tb.outputTokens) + '"></span>' : '') +
        '</div>' +
        '<div class="tok-legend num">' +
          '<span class="legend-item"><span class="dot" style="width:6px;height:6px;background:#448361"></span>Cache ' + fmtTok(tb.cacheReadTokens) + '</span>' +
          '<span class="legend-item"><span class="dot" style="width:6px;height:6px;background:#2383e2"></span>In ' + fmtTok(tb.inputTokens) + '</span>' +
          '<span class="legend-item"><span class="dot" style="width:6px;height:6px;background:#d9730d"></span>Out ' + fmtTok(tb.outputTokens) + '</span>' +
        '</div>' +
      '</div>';
  } else {
    tokEl.innerHTML = '';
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
  const cliOneLiner = 'npm i -g agy-family && agy-family join "' + uri + '" --daemon';
  const box = document.getElementById('newInviteOut');
  box.style.display = 'block';
  box.innerHTML =
    '<div style="margin-bottom:6px;color:var(--ink);font-family:inherit;font-weight:600">' + esc(name) + ' — ' +
    (lang === 'zh' ? '专属邀请码（仅显示一次）' : 'Personal invite (shown once)') + '</div>' +
    '<div id="inviteUriText" style="color:var(--ink-2)">' + esc(uri) + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn btn-sm btn-primary" id="copyCliCmdBtn">' + esc(lang === 'zh' ? '复制一行接入命令 (IDE+CLI)' : 'Copy 1-line setup (IDE+CLI)') + '</button>' +
      '<button class="btn btn-sm" id="copyInviteBtn">' + esc(t('copyInvite')) + '</button>' +
      '<button class="btn btn-sm" id="copyIdeLinkBtn">' + esc(lang === 'zh' ? '复制 IDE 扩展链接' : 'Copy IDE extension link') + '</button>' +
    '</div>';
  document.getElementById('copyCliCmdBtn').addEventListener('click', async (ev) => {
    try {
      await copyText(cliOneLiner);
      ev.currentTarget.textContent = t('copied');
    } catch {
      ev.currentTarget.textContent = 'Select & Copy';
    }
  });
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
  document.getElementById('adminContent').style.display = 'flex';
  document.getElementById('adminLockBtn').style.display = 'inline-flex';

  document.getElementById('setBoardTitle').value = data.settings.boardTitle || '';
  document.getElementById('setPoolTotalCredits').value = data.settings.poolTotalCredits ?? 0;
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
  document.getElementById('setPlanCost').value = data.settings.monthlyPlanCost || '';
  document.getElementById('setPlanCurrency').value = data.settings.monthlyPlanCurrency || 'USD';
  document.getElementById('setViewKey').value = data.settings.boardViewKey || '';
  document.getElementById('setWebhookType').value = data.settings.webhookType || 'auto';
  document.getElementById('setWebhookUrl').value = data.settings.webhookUrl || '';
  if (pendingAdminTab) {
    activateAdminTab(pendingAdminTab);
    pendingAdminTab = '';
  }

  adminMembersCache = data.members || [];
  const maxMembers = data.maxMembers || 6;
  const seatsHint = document.getElementById('memberSeatsHint');
  if (seatsHint) {
    seatsHint.textContent = lang === 'zh'
      ? adminMembersCache.length + ' / ' + maxMembers + ' 位（Google 家庭组上限）'
      : adminMembersCache.length + ' / ' + maxMembers + ' (Google Family limit)';
  }
  const activeAdminMembers = adminMembersCache.filter((m) => m.active);
  const pinnedSum = activeAdminMembers.reduce((s, m) => s + (m.quota_pct != null ? Number(m.quota_pct) || 0 : 0), 0);
  const allocHint = document.getElementById('quotaAllocHint');
  if (allocHint) {
    if (!activeAdminMembers.length) {
      allocHint.textContent = '';
    } else if (pinnedSum <= 0) {
      const eq = Math.round((100 / activeAdminMembers.length) * 10) / 10;
      allocHint.textContent = lang === 'zh' ? '当前全员自动均分（每人 ' + eq + '%）' : 'Auto-equal (' + eq + '% each)';
    } else {
      allocHint.textContent = lang === 'zh'
        ? '已指定 ' + Math.round(pinnedSum * 10) / 10 + '%，留空成员自动均分剩余份额'
        : Math.round(pinnedSum * 10) / 10 + '% pinned; blank members split remainder';
    }
  }
  const createBtn = document.getElementById('createMemberBtn');
  if (createBtn) createBtn.disabled = adminMembersCache.length >= maxMembers;
  const hasManager = adminMembersCache.some((m) => m.role === 'manager');
  const newRoleSel = document.getElementById('newMemberRole');
  if (newRoleSel && !hasManager) newRoleSel.value = 'manager';
  else if (newRoleSel) newRoleSel.value = 'member';

  const list = document.getElementById('adminMemberList');
  if (!adminMembersCache.length) {
    list.innerHTML = '<div style="color:var(--ink-3);font-size:12.5px">' + (lang === 'zh' ? '暂无家庭成员' : 'No family members yet') + '</div>';
  } else {
    list.innerHTML = adminMembersCache.map((m) => {
      const paused = !m.active;
      const isMgr = m.role === 'manager';
      const effPct = m.effective_quota_pct ?? (m.quota_pct ?? 0);
      const qHint = m.active
        ? (lang === 'zh'
            ? '份额 ' + effPct + '%' + (m.is_auto_quota ? '（均分）' : '（自定义）')
            : 'Quota ' + effPct + '%' + (m.is_auto_quota ? ' (equal)' : ' (custom)'))
        : '';
      return '<div class="member-admin-card" data-mid="' + esc(m.id) + '">' +
        '<div class="member-admin-row">' +
          '<div style="display:flex;align-items:center;gap:9px">' +
            '<span class="dot" style="background:' + esc(m.color) + '"></span>' +
            '<div><strong style="font-weight:600">' + esc(m.name) + '</strong>' +
              (isMgr ? ' <span class="ntag ntag-gray">' + esc(t('roleManagerShort')) + '</span>' : '') +
              (paused ? ' <span class="ntag ntag-warn">' + esc(t('pausedTag')) + '</span>' : '') +
              '<div style="font-size:11.5px;color:var(--ink-3)" class="num">' + esc(fmtAgo(m.last_seen_at)) + (qHint ? ' · ' + esc(qHint) : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;gap:3px;flex-wrap:wrap">' +
            '<button class="btn btn-sm btn-ghost" data-act="edit" data-id="' + esc(m.id) + '">' + esc(t('edit')) + '</button>' +
            '<button class="btn btn-sm btn-ghost" data-act="toggle" data-id="' + esc(m.id) + '" data-active="' + (m.active ? '1' : '0') + '">' + esc(paused ? t('resume') : t('pause')) + '</button>' +
            '<button class="btn btn-sm btn-ghost" data-act="rotate" data-id="' + esc(m.id) + '">' + esc(t('rotate')) + '</button>' +
            '<button class="btn btn-sm btn-danger" data-act="delete" data-id="' + esc(m.id) + '">' + esc(t('del')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="member-edit-form" id="edit-form-' + esc(m.id) + '">' +
          '<div class="row-2">' +
            '<div class="field"><label>' + esc(t('name')) + '</label><input data-f="name" value="' + esc(m.name) + '" /></div>' +
            '<div class="field"><label>' + esc(t('roleLbl')) + '</label><select data-f="role"><option value="member"' + (!isMgr ? ' selected' : '') + '>' + esc(t('roleMember')) + '</option><option value="manager"' + (isMgr ? ' selected' : '') + '>' + esc(t('roleManager')) + '</option></select></div>' +
          '</div>' +
          '<div class="row-2">' +
            '<div class="field"><label>' + esc(t('quotaPctLbl')) + '</label><input data-f="quotaPct" type="number" min="1" max="100" step="0.5" placeholder="' + esc(lang === 'zh' ? '留空 = 自动均分剩余份额' : 'Blank = auto-equal split') + '" value="' + (m.quota_pct ?? '') + '" /></div>' +
            '<div class="field"><label>' + esc(t('color')) + '</label><input data-f="color" type="color" value="' + esc(m.color || '#2383e2') + '" style="height:34px;padding:3px;" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:6px">' +
            '<button class="btn btn-sm btn-primary" data-act="save-edit" data-id="' + esc(m.id) + '">' + esc(t('saveMember')) + '</button>' +
            '<button class="btn btn-sm" data-act="cancel-edit" data-id="' + esc(m.id) + '">' + esc(t('cancel')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // Credits snapshots
  const snaps = data.snapshots || [];
  const snapEl = document.getElementById('adminSnapshotsList');
  if (!snaps.length) {
    snapEl.innerHTML = '<div style="font-size:12.5px;color:var(--ink-3)">' + (lang === 'zh' ? '暂无水位记录' : 'No snapshots yet') + '</div>';
  } else {
    snapEl.innerHTML = snaps.slice(0, 10).map((s) =>
      '<div class="log-row"><div><strong class="num">' + esc(s.balance) + ' Credits</strong>' + (s.note ? ' — ' + esc(s.note) : '') +
      '<div style="font-size:11px;color:var(--ink-3)">' + esc(new Date(s.recorded_at).toLocaleString()) + '</div></div>' +
      '<button class="btn btn-sm btn-danger" data-del-snap="' + esc(s.id) + '">✕</button></div>'
    ).join('');
  }

  // Integrity events
  const intEvents = data.integrityEvents || [];
  const intEl = document.getElementById('adminIntegrityList');
  const intKindLabel = (k) => {
    const map = lang === 'zh'
      ? { 'odometer.shrink': '本地库回退', 'bucket.rollback': '数据回退', 'ghost.online': '幽灵在线' }
      : { 'odometer.shrink': 'DB shrink', 'bucket.rollback': 'Rollback', 'ghost.online': 'Ghost online' };
    return map[k] || k;
  };
  if (!intEvents.length) {
    intEl.innerHTML = '<div style="font-size:12.5px;color:var(--good)">' + (lang === 'zh' ? '暂无异常记录，服务端高水位单调锁运行中。' : 'No integrity anomalies detected. High-water lock active.') + '</div>';
  } else {
    intEl.innerHTML = intEvents.slice(0, 15).map((ev) =>
      '<div class="log-row"><div><span class="ntag ' + (ev.severity === 'high' ? 'ntag-over' : 'ntag-warn') + '" title="' + esc(ev.kind) + '">' + esc(intKindLabel(ev.kind)) + '</span> ' + esc(ev.summary) +
      '<div style="font-size:11px;color:var(--ink-3);margin-top:3px">' + esc(new Date(ev.detected_at).toLocaleString()) + '</div></div>' +
      '<button class="btn btn-sm btn-danger" data-del-int="' + esc(ev.id) + '">✕</button></div>'
    ).join('');
  }

  // Alert log
  const alerts = data.alerts || [];
  const alertEl = document.getElementById('adminAlertsList');
  if (!alerts.length) {
    alertEl.innerHTML = '<div style="font-size:12.5px;color:var(--ink-3)">' + (lang === 'zh' ? '暂无通知记录' : 'No alerts sent yet') + '</div>';
  } else {
    alertEl.innerHTML = alerts.slice(0, 12).map((a) =>
      '<div class="log-row"><div><div style="font-weight:500">' + esc(a.summary) + '</div><div style="font-size:11px;color:var(--ink-3);margin-top:2px">' + esc(a.kind) + ' · ' + esc(new Date(a.sent_at).toLocaleString()) + '</div></div></div>'
    ).join('');
  }
}

// Color preset dots for new member
function syncColorPresetRing(hex) {
  const norm = String(hex || '').toLowerCase();
  document.querySelectorAll('#colorPresets button[data-pick-color]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-pick-color').toLowerCase() === norm);
  });
}
document.getElementById('colorPresets').addEventListener('click', (e) => {
  const dot = e.target.closest('button[data-pick-color]');
  if (!dot) return;
  const c = dot.getAttribute('data-pick-color');
  document.getElementById('newMemberColor').value = c;
  syncColorPresetRing(c);
});
document.getElementById('newMemberColor').addEventListener('input', (e) => {
  syncColorPresetRing(e.target.value);
});

// Side Peek tab switching
function activateAdminTab(tab) {
  document.querySelectorAll('#adminTabs button').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
  document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === 'pane-' + tab));
}
document.getElementById('adminTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  activateAdminTab(btn.getAttribute('data-tab'));
});

// Click ribbon segment to expand member row
document.getElementById('shareRibbon').addEventListener('click', (e) => {
  const seg = e.target.closest('.ribbon-seg');
  if (!seg) return;
  const id = seg.getAttribute('data-jump-member');
  if (!id) return;
  expandedMemberId = expandedMemberId === id ? null : id;
  fetchBoard();
});

// Leaderboard row drill-down
document.getElementById('memberRows').addEventListener('click', (e) => {
  const row = e.target.closest('tr.member-row');
  if (!row) return;
  const id = row.getAttribute('data-member-id');
  if (!id) return;
  expandedMemberId = expandedMemberId === id ? null : id;
  fetchBoard();
});

// Admin member actions
document.getElementById('adminMemberList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const act = btn.getAttribute('data-act');
  const id = btn.getAttribute('data-id');
  if (!id) return;

  if (act === 'edit') {
    document.getElementById('edit-form-' + id)?.classList.toggle('open');
    return;
  }
  if (act === 'cancel-edit') {
    document.getElementById('edit-form-' + id)?.classList.remove('open');
    return;
  }
  if (act === 'save-edit') {
    const form = document.getElementById('edit-form-' + id);
    if (!form) return;
    const val = (f) => form.querySelector('[data-f="' + f + '"]').value;
    const numOrNull = (f) => { const v = val(f).trim(); return v === '' ? null : Number(v); };
    await adminReq('/api/admin/members/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({
        name: val('name').trim(),
        role: val('role'),
        color: val('color'),
        quotaPct: numOrNull('quotaPct'),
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
    if (!confirm(lang === 'zh' ? '确认移除该成员并清空其统计数据？' : 'Remove this member and their usage records?')) return;
    await adminReq('/api/admin/members/' + encodeURIComponent(id), { method: 'DELETE' });
    if (expandedMemberId === id) expandedMemberId = null;
    await loadAdmin();
    await fetchBoard();
  }
});

document.getElementById('adminSnapshotsList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-del-snap]');
  if (!btn) return;
  const id = btn.getAttribute('data-del-snap');
  if (!confirm(lang === 'zh' ? '删除这条水位记录？' : 'Delete this snapshot?')) return;
  await adminReq('/api/admin/credits/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadAdmin();
  await fetchBoard();
});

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
    msg.textContent = lang === 'zh' ? '全员在线（均在 ' + res.thresholdHours + 'h 阈值内）' : 'All members online within ' + res.thresholdHours + 'h';
  } else {
    msg.style.color = 'var(--warn)';
    const names = (res.offlineMembers || []).map((m) => m.name + '(' + m.offlineHours + 'h)').join('、');
    msg.textContent = lang === 'zh'
      ? '发现 ' + res.offlineCount + ' 人离线：' + names + (res.alertedMembers?.length ? '（已发送提醒）' : '（今日已提醒过）')
      : res.offlineCount + ' offline: ' + names;
  }
  await loadAdmin();
});

// View tabs, source filter, chart mode, manual refresh & table sorting
document.getElementById('refreshBtn')?.addEventListener('click', () => {
  fetchBoard();
});

document.querySelectorAll('#periodTabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#periodTabs button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    period = btn.dataset.p;
    if (!chartModeManual) {
      chartMode = period === 'today' ? 'hourly' : 'daily';
    }
    fetchBoard();
  });
});

document.querySelectorAll('#sourceFilter button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#sourceFilter button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    sourceFilter = btn.getAttribute('data-src') || 'all';
    fetchBoard();
  });
});

document.querySelectorAll('#chartModeTabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    chartMode = btn.getAttribute('data-mode') || 'hourly';
    chartModeManual = true;
    if (lastBoardData) renderActivityChart(lastBoardData);
  });
});

document.getElementById('memberTableHead')?.addEventListener('click', (e) => {
  const th = e.target.closest('th.sortable');
  if (!th) return;
  const key = th.getAttribute('data-sort');
  if (!key) return;
  if (sortKey === key) {
    sortDir = sortDir === 'desc' ? 'asc' : 'desc';
  } else {
    sortKey = key;
    sortDir = 'desc';
  }
  if (lastBoardData) {
    renderMemberRows(lastBoardData);
    if (expandedMemberId) loadMemberDetail(expandedMemberId);
  }
});

document.getElementById('exportCsvBtn').addEventListener('click', async () => {
  const qs = new URLSearchParams({ period });
  if (sourceFilter !== 'all') qs.set('source', sourceFilter);
  try {
    const res = await fetch('/api/board/export.csv?' + qs.toString(), { headers: viewHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = 'agy-family-' + period + (sourceFilter !== 'all' ? '-' + sourceFilter : '') + '.csv';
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
  applyTheme();
});
document.getElementById('adminBtn').addEventListener('click', () => {
  document.getElementById('adminOverlay').classList.add('open');
  if (adminKey) loadAdmin().catch(() => { adminKey = ''; });
});
document.getElementById('closeAdmin').addEventListener('click', () => {
  document.getElementById('adminOverlay').classList.remove('open');
});
document.getElementById('adminOverlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) document.getElementById('adminOverlay').classList.remove('open');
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
document.getElementById('poolPresets')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-pool-preset]');
  if (!btn) return;
  document.getElementById('setPoolTotalCredits').value = btn.getAttribute('data-pool-preset') || '0';
});

document.getElementById('createMemberBtn').addEventListener('click', async () => {
  const name = document.getElementById('newMemberName').value.trim();
  const errEl = document.getElementById('createMemberErr');
  if (errEl) errEl.textContent = '';
  if (!name) return;
  const rawQuota = document.getElementById('newQuotaPct').value.trim();
  const quotaPct = rawQuota === '' ? null : Number(rawQuota);
  try {
    const res = await adminReq('/api/admin/members', {
      method: 'POST',
      body: JSON.stringify({
        name,
        role: document.getElementById('newMemberRole').value,
        color: document.getElementById('newMemberColor').value,
        quotaPct,
      }),
    });
    document.getElementById('newMemberName').value = '';
    document.getElementById('newQuotaPct').value = '';
    showInvite(res.inviteUri, res.member.name);
    await loadAdmin();
    await fetchBoard();
  } catch (e) {
    if (errEl) errEl.textContent = e.message;
  }
});
document.getElementById('recordCreditsBtn').addEventListener('click', async () => {
  const balance = Number(document.getElementById('creditsBalance').value);
  if (!Number.isFinite(balance)) return;
  const note = document.getElementById('creditsNote').value.trim();
  await adminReq('/api/admin/credits', { method: 'POST', body: JSON.stringify({ balance, note }) });
  document.getElementById('creditsBalance').value = '';
  document.getElementById('creditsNote').value = '';
  document.getElementById('creditsMsg').textContent = lang === 'zh' ? '已记录并完成对账' : 'Snapshot recorded';
  await loadAdmin();
  await fetchBoard();
});
document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
  const nextViewKey = document.getElementById('setViewKey').value.trim();
  const msg = document.getElementById('settingsMsg');
  try {
    await adminReq('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        boardTitle: document.getElementById('setBoardTitle').value.trim(),
        poolTotalCredits: Math.max(0, Number(document.getElementById('setPoolTotalCredits').value) || 0),
        defaultDailyCapUsd: 0,
        defaultWeeklyCapUsd: 0,
        defaultCycleCapUsd: 0,
        cycleResetDay: Number(document.getElementById('setResetDay').value),
        warnPct: Number(document.getElementById('setWarnPct').value),
        offlineAlertHours: Number(document.getElementById('setOfflineHrs').value),
        timezoneOffsetMin: Number(document.getElementById('setTimezone').value),
        creditsPerUsd: Number(document.getElementById('setCreditsPerUsd').value),
        monthlyPlanCost: Number(document.getElementById('setPlanCost').value) || 0,
        monthlyPlanCurrency: document.getElementById('setPlanCurrency').value || 'USD',
        boardViewKey: nextViewKey,
        webhookType: document.getElementById('setWebhookType').value,
        webhookUrl: document.getElementById('setWebhookUrl').value.trim(),
      }),
    });
    if (nextViewKey) {
      urlKey = nextViewKey;
      localStorage.setItem('agf_view_key', nextViewKey);
    }
    msg.style.color = 'var(--good)';
    msg.textContent = lang === 'zh' ? '已保存' : 'Saved';
    await fetchBoard();
  } catch (e) {
    msg.style.color = 'var(--danger)';
    msg.textContent = e.message;
  }
});
document.getElementById('testWebhookBtn').addEventListener('click', async () => {
  const res = await adminReq('/api/admin/webhook-test', { method: 'POST' });
  const msg = document.getElementById('settingsMsg');
  msg.style.color = res.sent ? 'var(--good)' : 'var(--danger)';
  msg.textContent = res.sent ? (lang === 'zh' ? '测试通知已发送' : 'Test alert sent') : (res.error || res.reason || 'Failed');
});

applyI18n();
fetchBoard();
setInterval(fetchBoard, 60000);
</script>
</body>
</html>`;
}
