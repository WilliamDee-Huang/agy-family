// Antigravity Desktop IDE / VS Code Extension for agy-family.
// Zero-friction onboarding for non-CLI family members:
// - Paste 1-line agyfam:// invite code (stored encrypted in VS Code SecretStorage)
// - Reads ONLY numeric SQLite step metadata via bundled WASM sql.js (cross-platform, zero native deps)
// - Live bottom-right budget status bar + 80%/100% soft fair-use alerts + 1-click privacy payload inspector

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';
import * as vscode from 'vscode';
import {
  buildSyncPayload,
  createSqlJsReader,
  decodeInviteInput,
  deriveAnonymousDeviceId,
  pushSyncPayload,
} from '../../core/src/index.mjs';

const SECRET_TOKEN_KEY = 'agyFamily.memberToken';
const STATE_BOARD_URL = 'agyFamily.boardUrl';
const STATE_MEMBER_NAME = 'agyFamily.memberName';
const STATE_BOARD_TITLE = 'agyFamily.boardTitle';
const STATE_DEVICE_ID = 'agyFamily.deviceId';
const STATE_LAST_PAYLOAD = 'agyFamily.lastPayload';
const STATE_LAST_RESULT = 'agyFamily.lastResult';
const STATE_ALERTED_KEYS = 'agyFamily.alertedKeys';

let sqlReaderPromise = null;
let syncTimer = null;
let fileScanCache = {};

async function getWasmReader() {
  if (!sqlReaderPromise) {
    sqlReaderPromise = (async () => {
      const wasmPath = join(__dirname, 'sql-wasm.wasm');
      const wasmBinary = readFileSync(wasmPath);
      const SQL = await initSqlJs({ wasmBinary });
      return createSqlJsReader(SQL);
    })();
  }
  return sqlReaderPromise;
}

function getOrCreateDeviceId(context) {
  let id = context.globalState.get(STATE_DEVICE_ID);
  if (!id) {
    id = deriveAnonymousDeviceId();
    context.globalState.update(STATE_DEVICE_ID, id);
  }
  return id;
}

function renderStatusBar(item, context) {
  const url = context.globalState.get(STATE_BOARD_URL);
  const lastRes = context.globalState.get(STATE_LAST_RESULT);

  if (!url) {
    item.text = '$(organization) Join agy-family';
    item.tooltip = 'Click to paste your family invite code (agyfam://join?...)';
    item.backgroundColor = undefined;
    item.show();
    return;
  }

  if (!lastRes || !lastRes.member) {
    const name = context.globalState.get(STATE_MEMBER_NAME) || 'Family';
    item.text = `$(sync) ${name} · syncing`;
    item.tooltip = `Connected to ${url}. Click for menu or to open the transparent board.`;
    item.backgroundColor = undefined;
    item.show();
    return;
  }

  const m = lastRes.member;
  const pool = lastRes.pool || {};
  const used = Number(m.dailyUsedUsd || 0).toFixed(2);
  const cap = Number(m.dailyCapUsd || 0);
  const poolUsd = Number(pool.todayUsd || 0).toFixed(2);
  const capStr = cap > 0 ? `/$${cap.toFixed(0)}` : '';
  const icon = m.capStatus === 'over' ? '$(warning)' : m.capStatus === 'warn' ? '$(bell)' : '$(pulse)';

  item.text = `${icon} $${used}${capStr} · Pool $${poolUsd}`;
  item.tooltip = new vscode.MarkdownString(
    `**${context.globalState.get(STATE_BOARD_TITLE) || 'agy-family'}**\n\n` +
      `- Member: **${m.name}**\n` +
      `- Today: **$${used}** / $${cap.toFixed(2)} (${m.dailyPct ?? 0}%)\n` +
      `- Cycle: **$${Number(m.cycleUsedUsd || 0).toFixed(2)}** / $${Number(m.cycleCapUsd || 0).toFixed(2)} (${m.cyclePct ?? 0}%)\n` +
      `- Family Today: **$${poolUsd}** (${pool.onlineCount ?? 0}/${pool.memberCount ?? 0} online)\n\n` +
      `_Click to open dashboard, sync now, or inspect the exact zero-privacy JSON payload._`,
  );

  if (m.capStatus === 'over') {
    item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
  } else if (m.capStatus === 'warn') {
    item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
  } else {
    item.backgroundColor = undefined;
  }
  item.show();
}

async function maybeNotifyCap(context, res) {
  const cfg = vscode.workspace.getConfiguration('agyFamily');
  if (!cfg.get('capNotifications', true)) return;
  const m = res?.member;
  if (!m || (m.capStatus !== 'warn' && m.capStatus !== 'over')) return;

  const alertKey = `${m.dateKey}:${m.capStatus}`;
  const alerted = context.globalState.get(STATE_ALERTED_KEYS, []);
  if (Array.isArray(alerted) && alerted.includes(alertKey)) return;

  const nextAlerted = [...(Array.isArray(alerted) ? alerted.slice(-14) : []), alertKey];
  await context.globalState.update(STATE_ALERTED_KEYS, nextAlerted);

  const openAction = 'Open Family Board';
  if (m.capStatus === 'over') {
    const choice = await vscode.window.showWarningMessage(
      `agy-family: You have reached your agreed daily/cycle cap ($${Number(m.dailyUsedUsd || 0).toFixed(2)} / $${Number(m.dailyCapUsd || 0).toFixed(2)}). Please leave room for family members.`,
      openAction,
    );
    if (choice === openAction && res.boardUrl) {
      vscode.env.openExternal(vscode.Uri.parse(res.boardUrl));
    }
  } else {
    const choice = await vscode.window.showInformationMessage(
      `agy-family: You have used ${m.dailyPct}% ($${Number(m.dailyUsedUsd || 0).toFixed(2)} / $${Number(m.dailyCapUsd || 0).toFixed(2)}) of your agreed daily family cap.`,
      openAction,
    );
    if (choice === openAction && res.boardUrl) {
      vscode.env.openExternal(vscode.Uri.parse(res.boardUrl));
    }
  }
}

async function runSync(context, statusBarItem, { interactive = false } = {}) {
  const url = context.globalState.get(STATE_BOARD_URL);
  const token = await context.secrets.get(SECRET_TOKEN_KEY);
  if (!url || !token) {
    renderStatusBar(statusBarItem, context);
    return null;
  }

  try {
    const reader = await getWasmReader();
    const cfg = vscode.workspace.getConfiguration('agyFamily');
    const lookbackDays = Math.max(1, Math.min(90, Number(cfg.get('lookbackDays', 31)) || 31));

    const { payload, scan } = await buildSyncPayload({
      deviceId: getOrCreateDeviceId(context),
      clientKind: 'extension',
      clientVersion: '0.1.0',
      reader,
      fileCache: fileScanCache,
      lookbackDays,
    });
    fileScanCache = scan.nextCache;
    await context.globalState.update(STATE_LAST_PAYLOAD, payload);

    const res = await pushSyncPayload({ url, token, payload });
    await context.globalState.update(STATE_LAST_RESULT, res);
    if (res?.member?.name) {
      await context.globalState.update(STATE_MEMBER_NAME, res.member.name);
    }
    renderStatusBar(statusBarItem, context);
    await maybeNotifyCap(context, res);

    if (interactive) {
      vscode.window.showInformationMessage(
        `agy-family synced (${res.acceptedBuckets} buckets) · Today $${Number(res.member?.dailyUsedUsd || 0).toFixed(2)} / $${Number(res.member?.dailyCapUsd || 0).toFixed(2)}`,
      );
    }
    return res;
  } catch (err) {
    if (interactive) {
      vscode.window.showErrorMessage(`agy-family sync failed: ${err?.message || err}`);
    }
    return null;
  }
}

function scheduleTimer(context, statusBarItem) {
  if (syncTimer) clearInterval(syncTimer);
  const cfg = vscode.workspace.getConfiguration('agyFamily');
  const sec = Math.max(60, Math.min(3600, Number(cfg.get('syncIntervalSeconds', 180)) || 180));
  syncTimer = setInterval(() => {
    runSync(context, statusBarItem, { interactive: false });
  }, sec * 1000);
}

export function activate(context) {
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 95);
  statusBarItem.command = 'agy-family.menu';
  context.subscriptions.push(statusBarItem);

  const cmdJoin = vscode.commands.registerCommand('agy-family.join', async () => {
    const raw = await vscode.window.showInputBox({
      title: 'Join Antigravity Family Board (agy-family)',
      prompt: 'Paste the agyfam://join?... invite code sent by your family manager',
      placeHolder: 'agyfam://join?d=...',
      ignoreFocusOut: true,
    });
    if (!raw) return;
    try {
      const parsed = decodeInviteInput(raw);
      await context.globalState.update(STATE_BOARD_URL, parsed.url);
      await context.globalState.update(STATE_MEMBER_NAME, parsed.memberName || '');
      await context.globalState.update(STATE_BOARD_TITLE, parsed.boardTitle || 'agy-family');
      await context.secrets.store(SECRET_TOKEN_KEY, parsed.token);
      renderStatusBar(statusBarItem, context);
      await runSync(context, statusBarItem, { interactive: true });
    } catch (err) {
      vscode.window.showErrorMessage(`Invalid invite code: ${err?.message || err}`);
    }
  });

  const cmdSync = vscode.commands.registerCommand('agy-family.syncNow', async () => {
    await runSync(context, statusBarItem, { interactive: true });
  });

  const cmdOpen = vscode.commands.registerCommand('agy-family.openDashboard', async () => {
    const url = context.globalState.get(STATE_BOARD_URL);
    if (!url) {
      vscode.commands.executeCommand('agy-family.join');
      return;
    }
    vscode.env.openExternal(vscode.Uri.parse(url));
  });

  const cmdInspect = vscode.commands.registerCommand('agy-family.inspectPayload', async () => {
    const last = context.globalState.get(STATE_LAST_PAYLOAD);
    const content = last
      ? JSON.stringify(last, null, 2)
      : '// No payload synced yet. Run "agy-family: Sync Usage Now" first.\n// Privacy guarantee: only numeric hourly buckets (model, token counts, est. USD) are ever sent.';
    const doc = await vscode.workspace.openTextDocument({ language: 'json', content });
    await vscode.window.showTextDocument(doc, { preview: true });
  });

  const cmdLeave = vscode.commands.registerCommand('agy-family.leave', async () => {
    const confirm = await vscode.window.showWarningMessage(
      'Disconnect from the current family board and clear your local invite token?',
      { modal: true },
      'Disconnect',
    );
    if (confirm !== 'Disconnect') return;
    await context.secrets.delete(SECRET_TOKEN_KEY);
    await context.globalState.update(STATE_BOARD_URL, undefined);
    await context.globalState.update(STATE_MEMBER_NAME, undefined);
    await context.globalState.update(STATE_LAST_RESULT, undefined);
    renderStatusBar(statusBarItem, context);
    vscode.window.showInformationMessage('Disconnected from agy-family.');
  });

  const cmdMenu = vscode.commands.registerCommand('agy-family.menu', async () => {
    const url = context.globalState.get(STATE_BOARD_URL);
    if (!url) {
      vscode.commands.executeCommand('agy-family.join');
      return;
    }
    const picked = await vscode.window.showQuickPick(
      [
        { label: '$(globe) Open Public Family Dashboard', detail: url, cmd: 'agy-family.openDashboard' },
        { label: '$(sync) Sync Usage Now', detail: 'Scan local Desktop + CLI numeric SQLite stats', cmd: 'agy-family.syncNow' },
        { label: '$(shield) Inspect Last Sync Payload (Privacy Audit)', detail: 'Verify zero prompts, code, or credentials leave your machine', cmd: 'agy-family.inspectPayload' },
        { label: '$(key) Switch / Paste New Invite Code', detail: 'Replace current board or rotated token', cmd: 'agy-family.join' },
        { label: '$(sign-out) Leave Family Board', detail: 'Remove token from SecretStorage', cmd: 'agy-family.leave' },
      ],
      { title: 'agy-family — Transparent Family Usage Board' },
    );
    if (picked) vscode.commands.executeCommand(picked.cmd);
  });

  context.subscriptions.push(cmdJoin, cmdSync, cmdOpen, cmdInspect, cmdLeave, cmdMenu);
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('agyFamily.syncIntervalSeconds')) {
        scheduleTimer(context, statusBarItem);
      }
    }),
  );

  renderStatusBar(statusBarItem, context);
  scheduleTimer(context, statusBarItem);
  // Kick off initial background sync shortly after IDE startup.
  setTimeout(() => {
    runSync(context, statusBarItem, { interactive: false });
  }, 4_000);
}

export function deactivate() {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}
