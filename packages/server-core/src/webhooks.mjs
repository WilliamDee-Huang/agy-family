// Multi-platform webhook dispatcher (Feishu, DingTalk, Telegram, Discord, Generic JSON)
// with SQLite-backed cooldown deduplication via alert_log.

export function detectWebhookType(url, explicitType = 'auto') {
  if (explicitType && explicitType !== 'auto') return explicitType;
  const s = String(url || '').toLowerCase();
  if (s.includes('open.feishu.cn') || s.includes('open.larksuite.com')) return 'feishu';
  if (s.includes('oapi.dingtalk.com')) return 'dingtalk';
  if (s.includes('discord.com/api/webhooks') || s.includes('discordapp.com/api/webhooks')) return 'discord';
  if (s.includes('api.telegram.org')) return 'telegram';
  if (s.includes('qyapi.weixin.qq.com')) return 'wecom';
  return 'generic';
}

export function buildWebhookBody({ type, title, message, payload = {} }) {
  const fullText = `${title}\n${message}`;
  if (type === 'feishu') {
    return {
      msg_type: 'text',
      content: { text: fullText },
    };
  }
  if (type === 'dingtalk') {
    return {
      msgtype: 'text',
      text: { content: fullText },
    };
  }
  if (type === 'wecom') {
    return {
      msgtype: 'text',
      text: { content: fullText },
    };
  }
  if (type === 'discord') {
    return {
      content: `**${title}**\n${message}`,
    };
  }
  if (type === 'telegram') {
    return {
      text: fullText,
    };
  }
  return {
    event: payload.kind || 'agy-family.alert',
    title,
    message,
    ...payload,
  };
}

export async function dispatchWebhook({
  url,
  webhookType = 'auto',
  title,
  message,
  payload = {},
  fetchFn = globalThis.fetch,
  timeoutMs = 8_000,
}) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return { sent: false, reason: 'no_webhook_url' };
  const resolvedType = detectWebhookType(cleanUrl, webhookType);
  const body = buildWebhookBody({ type: resolvedType, title, message, payload });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    return { sent: res.ok, status: res.status, type: resolvedType };
  } catch (err) {
    return { sent: false, error: err?.message || String(err), type: resolvedType };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendDedupedAlert({
  db,
  alertKey,
  kind,
  title,
  message,
  settings,
  payload = {},
  now = Date.now(),
  fetchFn = globalThis.fetch,
}) {
  const existing = await db.get('SELECT alert_key FROM alert_log WHERE alert_key = ?', [alertKey]);
  if (existing) return { deduped: true, sent: false };

  await db.run(
    'INSERT OR IGNORE INTO alert_log (alert_key, kind, summary, sent_at) VALUES (?, ?, ?, ?)',
    [alertKey, kind, `${title} — ${message}`.slice(0, 400), now],
  );

  if (!settings?.webhookUrl) {
    return { deduped: false, sent: false, logged: true };
  }

  const res = await dispatchWebhook({
    url: settings.webhookUrl,
    webhookType: settings.webhookType || 'auto',
    title,
    message,
    payload: { kind, ...payload },
    fetchFn,
  });
  return { deduped: false, logged: true, ...res };
}
