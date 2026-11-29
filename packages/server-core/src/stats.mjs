// Transparent family board aggregation, period windows, cap evaluation,
// 24h activity timeline, member drill-down, CSV settlement export, and shared AI Credits reconciliation.

import { estimateCacheSavedUsd, isKnownModelRate } from '../../core/src/pricing.mjs';
import { DEFAULT_SETTINGS, MAX_FAMILY_MEMBERS } from './schema.mjs';
import { sendDedupedAlert } from './webhooks.mjs';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function roundUsd(n) {
  return Math.round((Number(n) || 0) * 10_000) / 10_000;
}

export function computeCycleInfo({ now = Date.now(), timezoneOffsetMin = 480, cycleResetDay = 1 } = {}) {
  const offsetMs = (Number(timezoneOffsetMin) || 0) * 60 * 1000;
  const localNow = new Date(now + offsetMs);
  const y = localNow.getUTCFullYear();
  const m = localNow.getUTCMonth();
  const d = localNow.getUTCDate();
  const resetDay = Math.max(1, Math.min(28, Math.floor(Number(cycleResetDay) || 1)));

  let cy = y;
  let cm = m;
  if (d < resetDay) {
    cm -= 1;
    if (cm < 0) {
      cm = 11;
      cy -= 1;
    }
  }
  let ny = cy;
  let nm = cm + 1;
  if (nm > 11) {
    nm = 0;
    ny += 1;
  }

  const cycleStartMs = Date.UTC(cy, cm, resetDay, 0, 0, 0) - offsetMs;
  const nextResetMs = Date.UTC(ny, nm, resetDay, 0, 0, 0) - offsetMs;
  const daysTotal = Math.max(28, Math.round((nextResetMs - cycleStartMs) / DAY_MS));
  const daysElapsedExact = Math.max(0.05, (now - cycleStartMs) / DAY_MS);
  const daysRemainingExact = Math.max(0, (nextResetMs - now) / DAY_MS);
  const daysRemaining = Math.max(0, Math.ceil(daysRemainingExact));
  const nextResetLabel = `${nm + 1}/${resetDay}`;

  return {
    resetDay,
    cycleStartMs,
    nextResetMs,
    nextResetLabel,
    daysTotal,
    daysElapsed: Math.max(1, Math.floor(daysElapsedExact) + 1),
    daysElapsedExact: Math.round(daysElapsedExact * 100) / 100,
    daysRemaining,
    daysRemainingExact: Math.round(daysRemainingExact * 10) / 10,
  };
}

export function getPeriodWindow(period, { now = Date.now(), timezoneOffsetMin = 480, cycleResetDay = 1 } = {}) {
  const offsetMs = (Number(timezoneOffsetMin) || 0) * 60 * 1000;
  const localNow = new Date(now + offsetMs);
  const y = localNow.getUTCFullYear();
  const m = localNow.getUTCMonth();
  const d = localNow.getUTCDate();

  const localDayStartUtc = Date.UTC(y, m, d, 0, 0, 0) - offsetMs;
  const dateKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  if (period === '7d') {
    // ISO week key for alert deduplication (Monday-start local week)
    const dow = (localNow.getUTCDay() + 6) % 7;
    const weekStartDate = new Date(Date.UTC(y, m, d - dow, 0, 0, 0));
    const weekKey = `${weekStartDate.getUTCFullYear()}-${String(weekStartDate.getUTCMonth() + 1).padStart(2, '0')}-${String(weekStartDate.getUTCDate()).padStart(2, '0')}`;
    return {
      period: '7d',
      startMs: localDayStartUtc - 6 * DAY_MS,
      endMs: now,
      dateKey,
      weekKey,
      windowKey: `7d:${weekKey}`,
    };
  }

  if (period === '30d') {
    return {
      period: '30d',
      startMs: localDayStartUtc - 29 * DAY_MS,
      endMs: now,
      dateKey,
      windowKey: `30d:${dateKey}`,
    };
  }

  if (period === 'cycle') {
    const resetDay = Math.max(1, Math.min(28, Math.floor(Number(cycleResetDay) || 1)));
    let cy = y;
    let cm = m;
    if (d < resetDay) {
      cm -= 1;
      if (cm < 0) {
        cm = 11;
        cy -= 1;
      }
    }
    const startMs = Date.UTC(cy, cm, resetDay, 0, 0, 0) - offsetMs;
    const cycleKey = `${cy}-${String(cm + 1).padStart(2, '0')}-${String(resetDay).padStart(2, '0')}`;
    return {
      period: 'cycle',
      startMs,
      endMs: now,
      dateKey,
      windowKey: `cycle:${cycleKey}`,
    };
  }

  return {
    period: 'today',
    startMs: localDayStartUtc,
    endMs: now,
    dateKey,
    windowKey: `today:${dateKey}`,
  };
}

export async function loadSettings(db, envDefaults = {}) {
  const rows = await db.all('SELECT key, value FROM settings');
  const merged = { ...DEFAULT_SETTINGS, ...envDefaults };
  for (const row of rows || []) {
    if (!row || !row.key) continue;
    try {
      merged[row.key] = JSON.parse(row.value);
    } catch {
      merged[row.key] = row.value;
    }
  }
  return merged;
}

export function resolveMemberCap(member, period, settings) {
  if (period === 'today') {
    return member.daily_cap_usd !== null && member.daily_cap_usd !== undefined
      ? Number(member.daily_cap_usd)
      : Number(settings.defaultDailyCapUsd || 0);
  }
  if (period === '7d') {
    return member.weekly_cap_usd !== null && member.weekly_cap_usd !== undefined
      ? Number(member.weekly_cap_usd)
      : Number(settings.defaultWeeklyCapUsd || 0);
  }
  return member.cycle_cap_usd !== null && member.cycle_cap_usd !== undefined
    ? Number(member.cycle_cap_usd)
    : Number(settings.defaultCycleCapUsd || 0);
}

export function evaluateCapStatus(usedUsd, capUsd, warnPct = 80) {
  if (!capUsd || capUsd <= 0) return { pct: 0, status: 'ok' };
  const pct = Math.round((usedUsd / capUsd) * 1000) / 10;
  if (pct >= 100) return { pct, status: 'over' };
  if (pct >= warnPct) return { pct, status: 'warn' };
  return { pct, status: 'ok' };
}

export async function computeMemberCapsSnapshot(db, member, settings, now = Date.now()) {
  const dailyWin = getPeriodWindow('today', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });
  const weeklyWin = getPeriodWindow('7d', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });
  const cycleWin = getPeriodWindow('cycle', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });

  const earliest = Math.min(dailyWin.startMs, weeklyWin.startMs, cycleWin.startMs);
  const rows = await db.all(
    'SELECT bucket_hour_ms, est_usd, input_tokens, output_tokens, cache_read_tokens FROM usage_buckets WHERE member_id = ? AND bucket_hour_ms >= ?',
    [member.id, earliest],
  );

  let dailyUsedUsd = 0;
  let weeklyUsedUsd = 0;
  let cycleUsedUsd = 0;
  for (const r of rows || []) {
    const usd = Number(r.est_usd) || 0;
    if (r.bucket_hour_ms >= dailyWin.startMs) dailyUsedUsd += usd;
    if (r.bucket_hour_ms >= weeklyWin.startMs) weeklyUsedUsd += usd;
    if (r.bucket_hour_ms >= cycleWin.startMs) cycleUsedUsd += usd;
  }

  dailyUsedUsd = roundUsd(dailyUsedUsd);
  weeklyUsedUsd = roundUsd(weeklyUsedUsd);
  cycleUsedUsd = roundUsd(cycleUsedUsd);

  const dailyCapUsd = resolveMemberCap(member, 'today', settings);
  const weeklyCapUsd = resolveMemberCap(member, '7d', settings);
  const cycleCapUsd = resolveMemberCap(member, 'cycle', settings);

  const dailyEval = evaluateCapStatus(dailyUsedUsd, dailyCapUsd, settings.warnPct);
  const weeklyEval = evaluateCapStatus(weeklyUsedUsd, weeklyCapUsd, settings.warnPct);
  const cycleEval = evaluateCapStatus(cycleUsedUsd, cycleCapUsd, settings.warnPct);

  const statusOrder = { ok: 0, warn: 1, over: 2 };
  const candidates = [
    { scope: 'daily', status: dailyEval.status, pct: dailyEval.pct },
    { scope: 'weekly', status: weeklyEval.status, pct: weeklyEval.pct },
    { scope: 'cycle', status: cycleEval.status, pct: cycleEval.pct },
  ].sort((a, b) => statusOrder[b.status] - statusOrder[a.status] || b.pct - a.pct);

  const worst = candidates[0] || { scope: null, status: 'ok' };
  const worstStatus = worst.status;
  const capReason = worstStatus === 'ok' ? null : worst.scope;

  return {
    dateKey: dailyWin.dateKey,
    weekKey: weeklyWin.windowKey,
    cycleKey: cycleWin.windowKey,
    dailyUsedUsd,
    dailyCapUsd,
    dailyPct: dailyEval.pct,
    dailyStatus: dailyEval.status,
    weeklyUsedUsd,
    weeklyCapUsd,
    weeklyPct: weeklyEval.pct,
    weeklyStatus: weeklyEval.status,
    cycleUsedUsd,
    cycleCapUsd,
    cyclePct: cycleEval.pct,
    cycleStatus: cycleEval.status,
    capStatus: worstStatus,
    capReason,
  };
}

export async function computeCreditsReconciliation(db, members, settings, cycleInfo = null) {
  const snapshots = await db.all(
    'SELECT id, balance, note, recorded_at FROM credit_snapshots ORDER BY recorded_at DESC LIMIT 12',
  );
  if (!snapshots || snapshots.length === 0) {
    return {
      hasSnapshots: false,
      latest: null,
      previous: null,
      snapshots: [],
      deltaCredits: null,
      reportedUsd: null,
      reportedSteps: null,
      expectedUsdFromDrop: null,
      dailyBurnCredits: null,
      estimatedDaysLeft: null,
      runsOutBeforeReset: false,
      unattributedWarning: false,
      offlineDuringWindow: [],
      zeroReportedOnlineDuringWindow: [],
    };
  }

  const latest = snapshots[0];
  const previous = snapshots[1] || null;
  if (!previous) {
    return {
      hasSnapshots: true,
      latest,
      previous: null,
      snapshots,
      deltaCredits: 0,
      reportedUsd: 0,
      reportedSteps: 0,
      expectedUsdFromDrop: 0,
      dailyBurnCredits: null,
      estimatedDaysLeft: null,
      runsOutBeforeReset: false,
      unattributedWarning: false,
      offlineDuringWindow: [],
      zeroReportedOnlineDuringWindow: [],
    };
  }

  const winStartHour = Math.floor(previous.recorded_at / HOUR_MS) * HOUR_MS;
  const winEndHour = Math.floor(latest.recorded_at / HOUR_MS) * HOUR_MS + HOUR_MS;
  const perMemberAgg = await db.all(
    'SELECT member_id, COALESCE(SUM(est_usd), 0) AS usd, COALESCE(SUM(steps), 0) AS steps FROM usage_buckets WHERE bucket_hour_ms >= ? AND bucket_hour_ms <= ? GROUP BY member_id',
    [winStartHour, winEndHour],
  );

  let reportedUsd = 0;
  let reportedSteps = 0;
  const reportedByMember = new Map();
  for (const r of perMemberAgg || []) {
    const usd = Number(r.usd) || 0;
    const steps = Number(r.steps) || 0;
    reportedUsd += usd;
    reportedSteps += steps;
    reportedByMember.set(r.member_id, { usd, steps });
  }
  reportedUsd = roundUsd(reportedUsd);

  const deltaCredits = Math.round((Number(previous.balance) - Number(latest.balance)) * 100) / 100;
  const creditsPerUsd = Math.max(1, Number(settings.creditsPerUsd) || 100);
  const expectedUsdFromDrop = deltaCredits > 0 ? roundUsd(deltaCredits / creditsPerUsd) : 0;

  const windowDays = Math.max(0.05, (Number(latest.recorded_at) - Number(previous.recorded_at)) / DAY_MS);
  const dailyBurnCredits = deltaCredits > 0 ? Math.round(deltaCredits / windowDays) : null;
  const latestBalance = Math.max(0, Number(latest.balance) || 0);
  const estimatedDaysLeft =
    dailyBurnCredits && dailyBurnCredits > 0
      ? Math.round((latestBalance / dailyBurnCredits) * 10) / 10
      : null;
  const runsOutBeforeReset = Boolean(
    estimatedDaysLeft !== null &&
      cycleInfo &&
      Number.isFinite(cycleInfo.daysRemainingExact) &&
      estimatedDaysLeft < cycleInfo.daysRemainingExact,
  );

  // Flag unattributed drop when credits clearly decreased (>= 50 credits) yet almost no usage was reported.
  const unattributedWarning =
    deltaCredits >= 50 && (reportedSteps === 0 || (expectedUsdFromDrop >= 0.5 && reportedUsd < expectedUsdFromDrop * 0.25));

  const offlineDuringWindow = (members || [])
    .filter((m) => m.active && (!m.last_seen_at || m.last_seen_at < previous.recorded_at))
    .map((m) => ({ id: m.id, name: m.name, lastSeenAt: m.last_seen_at || null }));

  // Also surface "Ghost Online" members: sent heartbeats during the window yet reported 0 steps / $0.
  const zeroReportedOnlineDuringWindow = (members || [])
    .filter((m) => {
      if (!m.active || !m.last_seen_at || m.last_seen_at < previous.recorded_at) return false;
      const rep = reportedByMember.get(m.id);
      return !rep || (rep.steps === 0 && rep.usd === 0);
    })
    .map((m) => ({ id: m.id, name: m.name, lastSeenAt: m.last_seen_at || null }));

  return {
    hasSnapshots: true,
    latest,
    previous,
    snapshots,
    deltaCredits,
    reportedUsd,
    reportedSteps,
    expectedUsdFromDrop,
    dailyBurnCredits,
    estimatedDaysLeft,
    runsOutBeforeReset,
    unattributedWarning,
    offlineDuringWindow,
    zeroReportedOnlineDuringWindow,
  };
}

export async function buildBoardPayload(db, { period = 'today', source = 'all', envDefaults = {}, now = Date.now() } = {}) {
  const settings = await loadSettings(db, envDefaults);
  const sourceFilter = ['desktop', 'cli'].includes(source) ? source : 'all';
  const offsetMs = (Number(settings.timezoneOffsetMin) || 0) * 60 * 1000;
  const win = getPeriodWindow(period, {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });
  const cycleInfo = computeCycleInfo({
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });
  const sevenDaysStart = getPeriodWindow('7d', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  }).startMs;
  const todayStartMs = getPeriodWindow('today', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  }).startMs;

  // Daily trend spans 7d for today/7d, 30d for 30d, and cycle start -> today (up to 31d) for cycle.
  const trendStartMs =
    win.period === '30d'
      ? win.startMs
      : win.period === 'cycle'
        ? Math.max(cycleInfo.cycleStartMs, todayStartMs - 30 * DAY_MS)
        : sevenDaysStart;
  const trendDaysCount = Math.max(1, Math.min(31, Math.floor((todayStartMs - trendStartMs) / DAY_MS) + 1));

  const membersRaw = await db.all(
    'SELECT id, name, role, color, daily_cap_usd, weekly_cap_usd, cycle_cap_usd, active, created_at, last_seen_at, last_client_kind, last_client_version FROM members WHERE active = 1 ORDER BY created_at ASC',
  );

  const queryStart = Math.min(win.startMs, trendStartMs, cycleInfo.cycleStartMs, now - 24 * HOUR_MS);
  const buckets = await db.all(
    'SELECT member_id, device_id, bucket_hour_ms, source, model, input_tokens, output_tokens, cache_read_tokens, thinking_tokens, steps, est_usd FROM usage_buckets WHERE bucket_hour_ms >= ?',
    [queryStart],
  );

  const byMember = new Map();
  for (const m of membersRaw || []) {
    byMember.set(m.id, {
      id: m.id,
      name: m.name,
      color: m.color || '#2383e2',
      usedUsd: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheSavedUsd: 0,
      usedTokens: 0,
      steps: 0,
      devices: new Set(),
      models: new Map(),
      sources: { desktop: 0, cli: 0 },
      lastSeenAt: m.last_seen_at || null,
      lastClientKind: m.last_client_kind || null,
    });
  }

  // Build 24h timeline slots
  const curHour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const hourlyMap = new Map();
  for (let i = 23; i >= 0; i--) {
    const h = curHour - i * HOUR_MS;
    hourlyMap.set(h, { hourMs: h, usd: 0, tokens: 0, steps: 0 });
  }

  // Build daily trend slots
  const dailyTrendMap = new Map();
  for (let i = 0; i < trendDaysCount; i++) {
    const dayUtc = trendStartMs + i * DAY_MS;
    const localD = new Date(dayUtc + offsetMs);
    const label = `${String(localD.getUTCMonth() + 1).padStart(2, '0')}-${String(localD.getUTCDate()).padStart(2, '0')}`;
    dailyTrendMap.set(dayUtc, { dayStartMs: dayUtc, label, usd: 0, tokens: 0, steps: 0, desktopUsd: 0, cliUsd: 0 });
  }

  const globalModels = new Map();
  let totalUsd = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalCacheSavedUsd = 0;
  let totalTokens = 0;
  let totalSteps = 0;
  let totalDesktopUsd = 0;
  let totalCliUsd = 0;
  let cycleUsedUsd = 0;

  for (const b of buckets || []) {
    const src = b.source === 'cli' ? 'cli' : 'desktop';
    if (sourceFilter !== 'all' && src !== sourceFilter) continue;

    const inp = Number(b.input_tokens) || 0;
    const out = Number(b.output_tokens) || 0;
    const cached = Number(b.cache_read_tokens) || 0;
    const tok = inp + out + cached;
    const usd = Number(b.est_usd) || 0;
    const steps = Number(b.steps) || 0;
    const savedUsd = estimateCacheSavedUsd({ model: b.model, cacheRead: cached });

    if (hourlyMap.has(b.bucket_hour_ms)) {
      const slot = hourlyMap.get(b.bucket_hour_ms);
      slot.usd = roundUsd(slot.usd + usd);
      slot.tokens += tok;
      slot.steps += steps;
    }

    if (b.bucket_hour_ms >= trendStartMs) {
      const dayIdx = Math.floor((b.bucket_hour_ms - trendStartMs) / DAY_MS);
      const dayKey = trendStartMs + dayIdx * DAY_MS;
      const dSlot = dailyTrendMap.get(dayKey);
      if (dSlot) {
        dSlot.usd = roundUsd(dSlot.usd + usd);
        dSlot.tokens += tok;
        dSlot.steps += steps;
        if (src === 'cli') dSlot.cliUsd = roundUsd(dSlot.cliUsd + usd);
        else dSlot.desktopUsd = roundUsd(dSlot.desktopUsd + usd);
      }
    }

    if (b.bucket_hour_ms >= cycleInfo.cycleStartMs && byMember.has(b.member_id)) {
      cycleUsedUsd += usd;
    }

    if (b.bucket_hour_ms < win.startMs) continue;

    const entry = byMember.get(b.member_id);
    if (!entry) continue;

    entry.usedUsd += usd;
    entry.inputTokens += inp;
    entry.outputTokens += out;
    entry.cacheReadTokens += cached;
    entry.cacheSavedUsd += savedUsd;
    entry.usedTokens += tok;
    entry.steps += steps;
    entry.devices.add(b.device_id);
    if (src === 'cli') {
      entry.sources.cli += usd;
      totalCliUsd += usd;
    } else {
      entry.sources.desktop += usd;
      totalDesktopUsd += usd;
    }

    entry.models.set(b.model, roundUsd((entry.models.get(b.model) || 0) + usd));
    globalModels.set(b.model, roundUsd((globalModels.get(b.model) || 0) + usd));

    totalUsd += usd;
    totalInputTokens += inp;
    totalOutputTokens += out;
    totalCacheReadTokens += cached;
    totalCacheSavedUsd += savedUsd;
    totalTokens += tok;
    totalSteps += steps;
  }

  const integritySince = now - 7 * DAY_MS;
  let integrityRows = [];
  try {
    integrityRows = await db.all(
      'SELECT member_id, kind, severity, detected_at FROM integrity_events WHERE detected_at >= ?',
      [integritySince],
    );
  } catch {
    integrityRows = [];
  }
  const integrityByMember = new Map();
  for (const ev of integrityRows || []) {
    integrityByMember.set(ev.member_id, (integrityByMember.get(ev.member_id) || 0) + 1);
  }

  totalUsd = roundUsd(totalUsd);
  cycleUsedUsd = roundUsd(cycleUsedUsd);
  totalCacheSavedUsd = roundUsd(totalCacheSavedUsd);
  const offlineThresholdMs = Math.max(1, Number(settings.offlineAlertHours) || 48) * HOUR_MS;
  const monthlyPlanCost = Math.max(0, Number(settings.monthlyPlanCost) || 0);
  const monthlyPlanCurrency = ['USD', 'CNY', 'EUR', 'JPY'].includes(String(settings.monthlyPlanCurrency || 'USD').toUpperCase())
    ? String(settings.monthlyPlanCurrency || 'USD').toUpperCase()
    : 'USD';

  const members = (membersRaw || []).map((raw) => {
    const agg = byMember.get(raw.id);
    const usedUsd = roundUsd(agg.usedUsd);
    const capUsd = resolveMemberCap(raw, win.period, settings);
    const capEval = evaluateCapStatus(usedUsd, capUsd, settings.warnPct);
    const sharePct = totalUsd > 0 ? Math.round((usedUsd / totalUsd) * 1000) / 10 : 0;
    const isOffline = !agg.lastSeenAt || now - agg.lastSeenAt > offlineThresholdMs;
    const cacheDenom = agg.inputTokens + agg.cacheReadTokens;
    const cacheHitPct = cacheDenom > 0 ? Math.round((agg.cacheReadTokens / cacheDenom) * 1000) / 10 : 0;
    const estPlanSplit = monthlyPlanCost > 0 && totalUsd > 0 ? Math.round((monthlyPlanCost * (usedUsd / totalUsd)) * 100) / 100 : 0;

    const topModels = Array.from(agg.models.entries())
      .map(([model, usd]) => ({ model, usd, isEstimated: !isKnownModelRate(model) }))
      .sort((a, b) => b.usd - a.usd)
      .slice(0, 4);

    return {
      id: raw.id,
      name: raw.name,
      role: raw.role === 'manager' ? 'manager' : 'member',
      color: raw.color || '#2383e2',
      usedUsd,
      usedTokens: agg.usedTokens,
      inputTokens: agg.inputTokens,
      outputTokens: agg.outputTokens,
      cacheReadTokens: agg.cacheReadTokens,
      cacheHitPct,
      cacheSavedUsd: roundUsd(agg.cacheSavedUsd),
      estPlanSplit,
      steps: agg.steps,
      capUsd,
      capPct: capEval.pct,
      capStatus: capEval.status,
      sharePct,
      deviceCount: agg.devices.size,
      sources: {
        desktopUsd: roundUsd(agg.sources.desktop),
        cliUsd: roundUsd(agg.sources.cli),
      },
      topModels,
      lastSeenAt: agg.lastSeenAt,
      lastClientKind: agg.lastClientKind,
      online: !isOffline,
      integrityFlags7d: integrityByMember.get(raw.id) || 0,
    };
  });

  members.sort((a, b) => b.usedUsd - a.usedUsd || b.usedTokens - a.usedTokens || a.name.localeCompare(b.name));

  const totalCapUsd = roundUsd(members.reduce((sum, m) => sum + (m.capUsd > 0 ? m.capUsd : 0), 0));
  const overCapCount = members.filter((m) => m.capStatus === 'over').length;
  const warnCapCount = members.filter((m) => m.capStatus === 'warn').length;
  const onlineCount = members.filter((m) => m.online).length;

  const modelBreakdown = Array.from(globalModels.entries())
    .map(([model, usd]) => ({
      model,
      usd,
      isEstimated: !isKnownModelRate(model),
      sharePct: totalUsd > 0 ? Math.round((usd / totalUsd) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.usd - a.usd);

  const globalCacheDenom = totalInputTokens + totalCacheReadTokens;
  const globalCacheHitPct = globalCacheDenom > 0 ? Math.round((totalCacheReadTokens / globalCacheDenom) * 1000) / 10 : 0;

  const windowDaysForAvg =
    win.period === 'today' ? 1 : win.period === '7d' ? 7 : win.period === '30d' ? 30 : Math.max(1, cycleInfo.daysElapsedExact);
  const dailyAvgUsd = roundUsd(totalUsd / windowDaysForAvg);
  const projectedCycleUsd = roundUsd((cycleUsedUsd / Math.max(0.25, cycleInfo.daysElapsedExact)) * cycleInfo.daysTotal);

  const creditsReconciliation = await computeCreditsReconciliation(db, membersRaw, settings, cycleInfo);

  return {
    boardTitle: settings.boardTitle,
    period: win.period,
    source: sourceFilter,
    windowStartMs: win.startMs,
    generatedAt: now,
    rules: {
      maxMembers: MAX_FAMILY_MEMBERS,
      defaultDailyCapUsd: Number(settings.defaultDailyCapUsd) || 0,
      defaultWeeklyCapUsd: Number(settings.defaultWeeklyCapUsd) || 0,
      defaultCycleCapUsd: Number(settings.defaultCycleCapUsd) || 0,
      cycleResetDay: Number(settings.cycleResetDay) || 1,
      warnPct: Number(settings.warnPct) || 80,
      offlineAlertHours: Number(settings.offlineAlertHours) || 48,
      timezoneOffsetMin: Number(settings.timezoneOffsetMin) || 480,
      monthlyPlanCost,
      monthlyPlanCurrency,
    },
    cycleInfo: {
      ...cycleInfo,
      cycleUsedUsd,
      dailyAvgUsd,
      projectedCycleUsd,
    },
    summary: {
      totalUsd,
      totalCapUsd,
      totalTokens,
      totalSteps,
      memberCount: members.length,
      maxMembers: MAX_FAMILY_MEMBERS,
      onlineCount,
      warnCapCount,
      overCapCount,
      integrityFlags7d: (integrityRows || []).length,
    },
    tokensBreakdown: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      cacheReadTokens: totalCacheReadTokens,
      totalTokens,
      cacheHitPct: globalCacheHitPct,
      cacheSavedUsd: totalCacheSavedUsd,
      desktopUsd: roundUsd(totalDesktopUsd),
      cliUsd: roundUsd(totalCliUsd),
    },
    members,
    hourly: Array.from(hourlyMap.values()),
    dailyTrend: Array.from(dailyTrendMap.values()),
    modelBreakdown,
    creditsReconciliation,
  };
}

export async function checkOfflineMembersAndAlert(
  db,
  { envDefaults = {}, now = Date.now(), fetchFn = globalThis.fetch } = {},
) {
  const settings = await loadSettings(db, envDefaults);
  const thresholdHours = Math.max(1, Number(settings.offlineAlertHours) || 48);
  const thresholdMs = thresholdHours * HOUR_MS;
  const dailyWin = getPeriodWindow('today', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });

  const activeMembers = await db.all(
    'SELECT id, name, created_at, last_seen_at FROM members WHERE active = 1 ORDER BY created_at ASC',
  );

  const offlineMembers = [];
  const alertedMembers = [];

  for (const m of activeMembers || []) {
    const refTs = m.last_seen_at || m.created_at || now;
    const elapsedMs = now - refTs;
    if (elapsedMs <= thresholdMs) continue;

    const offlineHours = Math.floor(elapsedMs / HOUR_MS);
    offlineMembers.push({
      id: m.id,
      name: m.name,
      lastSeenAt: m.last_seen_at || null,
      offlineHours,
    });

    const res = await sendDedupedAlert({
      db,
      alertKey: `offline:${m.id}:${dailyWin.dateKey}`,
      kind: 'member.offline',
      title: `[${settings.boardTitle}] 成员采集端离线提醒`,
      message: m.last_seen_at
        ? `${m.name} 已连续 ${offlineHours} 小时未同步用量（超过约定阈值 ${thresholdHours}h），请确认插件/CLI 是否正常运行。`
        : `${m.name} 加入已满 ${offlineHours} 小时但尚未完成首次同步，请确认插件是否已粘贴邀请码。`,
      settings,
      payload: { memberId: m.id, memberName: m.name, offlineHours, thresholdHours },
      now,
      fetchFn,
    });
    if (!res.deduped) {
      alertedMembers.push(m.name);
    }
  }

  return {
    checkedAt: now,
    thresholdHours,
    offlineCount: offlineMembers.length,
    offlineMembers,
    alertedMembers,
  };
}

export async function buildMemberDetailPayload(db, memberId, { period = 'today', envDefaults = {}, now = Date.now() } = {}) {
  const member = await db.get(
    'SELECT id, name, role, color, daily_cap_usd, weekly_cap_usd, cycle_cap_usd, active, created_at, last_seen_at, last_client_kind, last_client_version FROM members WHERE id = ? AND active = 1',
    [memberId],
  );
  if (!member) return null;

  const settings = await loadSettings(db, envDefaults);
  const win = getPeriodWindow(period, {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  });
  const caps = await computeMemberCapsSnapshot(db, member, settings, now);

  const offsetMs = (Number(settings.timezoneOffsetMin) || 0) * 60 * 1000;
  const sevenDaysStart = getPeriodWindow('7d', {
    now,
    timezoneOffsetMin: settings.timezoneOffsetMin,
    cycleResetDay: settings.cycleResetDay,
  }).startMs;
  const queryStart = Math.min(win.startMs, sevenDaysStart, now - 24 * HOUR_MS);

  const rows = await db.all(
    'SELECT device_id, bucket_hour_ms, source, model, input_tokens, output_tokens, cache_read_tokens, thinking_tokens, steps, est_usd, updated_at FROM usage_buckets WHERE member_id = ? AND bucket_hour_ms >= ?',
    [member.id, queryStart],
  );

  const curHour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const hourlyMap = new Map();
  for (let i = 23; i >= 0; i--) {
    const h = curHour - i * HOUR_MS;
    hourlyMap.set(h, { hourMs: h, usd: 0, tokens: 0, steps: 0 });
  }

  const dailyMap = new Map();
  for (let i = 6; i >= 0; i--) {
    const dayUtc = sevenDaysStart + (6 - i) * DAY_MS;
    const localD = new Date(dayUtc + offsetMs);
    const label = `${String(localD.getUTCMonth() + 1).padStart(2, '0')}-${String(localD.getUTCDate()).padStart(2, '0')}`;
    dailyMap.set(dayUtc, { dayStartMs: dayUtc, label, usd: 0, steps: 0 });
  }

  const models = new Map();
  const deviceMap = new Map();
  const sources = { desktopUsd: 0, cliUsd: 0 };
  let periodUsd = 0;
  let periodInputTokens = 0;
  let periodOutputTokens = 0;
  let periodCacheReadTokens = 0;
  let periodCacheSavedUsd = 0;
  let periodTokens = 0;
  let periodSteps = 0;

  for (const b of rows || []) {
    const inp = Number(b.input_tokens) || 0;
    const out = Number(b.output_tokens) || 0;
    const cached = Number(b.cache_read_tokens) || 0;
    const tok = inp + out + cached;
    const usd = Number(b.est_usd) || 0;
    const steps = Number(b.steps) || 0;
    const savedUsd = estimateCacheSavedUsd({ model: b.model, cacheRead: cached });

    if (hourlyMap.has(b.bucket_hour_ms)) {
      const slot = hourlyMap.get(b.bucket_hour_ms);
      slot.usd = roundUsd(slot.usd + usd);
      slot.tokens += tok;
      slot.steps += steps;
    }

    if (b.bucket_hour_ms >= sevenDaysStart) {
      const dayIdx = Math.floor((b.bucket_hour_ms - sevenDaysStart) / DAY_MS);
      const dayKey = sevenDaysStart + dayIdx * DAY_MS;
      if (dailyMap.has(dayKey)) {
        const dSlot = dailyMap.get(dayKey);
        dSlot.usd = roundUsd(dSlot.usd + usd);
        dSlot.steps += steps;
      }
    }

    if (b.bucket_hour_ms < win.startMs) continue;
    const devId = String(b.device_id || 'unknown');
    const dev = deviceMap.get(devId) || {
      deviceId: devId,
      desktopUsd: 0,
      cliUsd: 0,
      totalUsd: 0,
      tokens: 0,
      steps: 0,
      lastUpdatedAt: 0,
    };
    if (b.source === 'cli') {
      sources.cliUsd = roundUsd(sources.cliUsd + usd);
      dev.cliUsd = roundUsd(dev.cliUsd + usd);
    } else {
      sources.desktopUsd = roundUsd(sources.desktopUsd + usd);
      dev.desktopUsd = roundUsd(dev.desktopUsd + usd);
    }
    dev.totalUsd = roundUsd(dev.totalUsd + usd);
    dev.tokens += tok;
    dev.steps += steps;
    dev.lastUpdatedAt = Math.max(dev.lastUpdatedAt, Number(b.updated_at) || b.bucket_hour_ms);
    deviceMap.set(devId, dev);

    periodUsd = roundUsd(periodUsd + usd);
    periodInputTokens += inp;
    periodOutputTokens += out;
    periodCacheReadTokens += cached;
    periodCacheSavedUsd = roundUsd(periodCacheSavedUsd + savedUsd);
    periodTokens += tok;
    periodSteps += steps;

    const prev = models.get(b.model) || { model: b.model, usd: 0, tokens: 0, steps: 0, isEstimated: !isKnownModelRate(b.model) };
    prev.usd = roundUsd(prev.usd + usd);
    prev.tokens += tok;
    prev.steps += steps;
    models.set(b.model, prev);
  }

  const modelBreakdown = Array.from(models.values())
    .map((m) => ({
      ...m,
      sharePct: periodUsd > 0 ? Math.round((m.usd / periodUsd) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.usd - a.usd);

  const devices = Array.from(deviceMap.values()).sort((a, b) => b.totalUsd - a.totalUsd || b.lastUpdatedAt - a.lastUpdatedAt);
  const cacheDenom = periodInputTokens + periodCacheReadTokens;
  const cacheHitPct = cacheDenom > 0 ? Math.round((periodCacheReadTokens / cacheDenom) * 1000) / 10 : 0;

  let recentIntegrityEvents = [];
  try {
    recentIntegrityEvents = await db.all(
      'SELECT id, kind, severity, summary, detected_at FROM integrity_events WHERE member_id = ? ORDER BY detected_at DESC LIMIT 5',
      [member.id],
    );
  } catch {
    recentIntegrityEvents = [];
  }

  const offlineThresholdMs = Math.max(1, Number(settings.offlineAlertHours) || 48) * HOUR_MS;
  const online = Boolean(member.last_seen_at && now - member.last_seen_at <= offlineThresholdMs);

  return {
    id: member.id,
    name: member.name,
    role: member.role === 'manager' ? 'manager' : 'member',
    color: member.color || '#2383e2',
    period: win.period,
    online,
    lastSeenAt: member.last_seen_at || null,
    lastClientKind: member.last_client_kind || null,
    lastClientVersion: member.last_client_version || null,
    deviceCount: devices.length,
    devices,
    periodUsd,
    periodTokens,
    periodSteps,
    tokensBreakdown: {
      inputTokens: periodInputTokens,
      outputTokens: periodOutputTokens,
      cacheReadTokens: periodCacheReadTokens,
      totalTokens: periodTokens,
      cacheHitPct,
      cacheSavedUsd: periodCacheSavedUsd,
    },
    sources,
    caps,
    hourly: Array.from(hourlyMap.values()),
    daily7d: Array.from(dailyMap.values()),
    modelBreakdown,
    recentIntegrityEvents,
  };
}

function csvCell(val) {
  let s = String(val ?? '');
  // Neutralize Excel / Sheets formula injection (DDE / = + - @ prefixes)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

export function buildBoardCsv(board) {
  const hasPlanSplit = Number(board.rules?.monthlyPlanCost || 0) > 0;
  const cur = board.rules?.monthlyPlanCurrency || 'USD';
  const header = [
    'Member',
    'Online',
    'Period',
    'Est. USD',
    'Cap USD',
    'Cap %',
    'Cap Status',
    'Share %',
    'Tokens',
    'Steps',
    'Desktop IDE USD',
    'CLI USD',
    'Devices',
    'Top Models',
    'Cache Hit %',
    ...(hasPlanSplit ? [`Plan Split (${cur})`] : []),
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const m of board.members || []) {
    const modelsStr = (m.topModels || []).map((x) => `${x.model} ($${Number(x.usd).toFixed(2)})`).join('; ');
    lines.push(
      [
        m.name,
        m.online ? 'online' : 'offline',
        board.period,
        Number(m.usedUsd || 0).toFixed(4),
        Number(m.capUsd || 0).toFixed(2),
        Number(m.capPct || 0).toFixed(1),
        m.capStatus,
        Number(m.sharePct || 0).toFixed(1),
        m.usedTokens || 0,
        m.steps || 0,
        Number(m.sources?.desktopUsd || 0).toFixed(4),
        Number(m.sources?.cliUsd || 0).toFixed(4),
        m.deviceCount || 0,
        modelsStr,
        Number(m.cacheHitPct || 0).toFixed(1),
        ...(hasPlanSplit ? [Number(m.estPlanSplit || 0).toFixed(2)] : []),
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
