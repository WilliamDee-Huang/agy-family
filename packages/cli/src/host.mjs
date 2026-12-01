// Self-hosting & Cloudflare Workers + D1 deployment engine for the unified `agy-family` CLI.
// Lets any user run BOTH "上车" (`agy-family join`) AND "自己开车" (`agy-family deploy` / `invite` / `host` / `serve`)
// from a single global `npm i -g agy-family` installation — zero `git clone` required.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const WORKERS_DEV_URL_RE = /https:\/\/[a-z0-9][a-z0-9.-]*\.workers\.dev\b/i;

export function hostConfigPath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'host.json');
}

export function readHostConfig({ home = homedir() } = {}) {
  const p = hostConfigPath(home);
  try {
    if (!existsSync(p)) return null;
    const parsed = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function writeHostConfig(data, { home = homedir() } = {}) {
  const p = hostConfigPath(home);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(p, 0o600);
  } catch {
    // Ignore on platforms without POSIX chmod semantics.
  }
  return p;
}

export function removeHostConfig({ home = homedir() } = {}) {
  const p = hostConfigPath(home);
  const existed = existsSync(p);
  rmSync(p, { force: true });
  return existed;
}

export function generateAdminKey() {
  return `adm_${randomBytes(16).toString('hex')}`;
}

export function sanitizeWorkerName(rawName, fallback = 'agy-family') {
  const clean = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
  return clean || fallback;
}

export function extractJsonFromCliOutput(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    // Wrangler often prints banners like `▲ [WARNING] Proxy...` before JSON output.
  }
  for (const [open, close] of [
    ['[', ']'],
    ['{', '}'],
  ]) {
    const lastClose = s.lastIndexOf(close);
    if (lastClose < 0) continue;
    let idx = s.indexOf(open);
    while (idx >= 0 && idx < lastClose) {
      try {
        return JSON.parse(s.slice(idx, lastClose + 1));
      } catch {
        idx = s.indexOf(open, idx + 1);
      }
    }
  }
  return null;
}

export function parseUuidFromText(text) {
  const m = String(text || '').match(UUID_RE);
  return m ? m[0].toLowerCase() : '';
}

export function parseDeployedWorkerUrl(text) {
  const m = String(text || '').match(WORKERS_DEV_URL_RE);
  return m ? m[0].replace(/\/+$/, '') : '';
}

export function buildWranglerConfig({
  workerName = 'agy-family',
  databaseName = 'agy-family-db',
  databaseId = '',
  boardTitle = 'Antigravity 家庭组',
  defaultDailyCapUsd = 10,
  defaultWeeklyCapUsd = 50,
  defaultCycleCapUsd = 150,
} = {}) {
  return {
    name: sanitizeWorkerName(workerName),
    main: 'packages/worker/src/index.mjs',
    compatibility_date: '2025-05-01',
    observability: { enabled: true },
    triggers: { crons: ['0 */6 * * *'] },
    d1_databases: [
      {
        binding: 'DB',
        database_name: String(databaseName || 'agy-family-db').trim(),
        database_id: String(databaseId || '').trim(),
        migrations_dir: 'packages/worker/migrations',
      },
    ],
    vars: {
      BOARD_TITLE: String(boardTitle || 'Antigravity 家庭组').trim(),
      DEFAULT_DAILY_CAP_USD: String(defaultDailyCapUsd),
      DEFAULT_WEEKLY_CAP_USD: String(defaultWeeklyCapUsd),
      DEFAULT_CYCLE_CAP_USD: String(defaultCycleCapUsd),
    },
  };
}

export function stageWorkerWorkspace({ packageRoot, stageDir, wranglerConfig }) {
  const root = resolve(packageRoot);
  const requiredDirs = [
    'packages/worker/src',
    'packages/worker/migrations',
    'packages/server-core/src',
    'packages/core/src',
  ];
  for (const rel of requiredDirs) {
    const src = join(root, rel);
    if (!existsSync(src)) {
      throw new Error(
        `Worker bundle files not found at ${src}. Please upgrade agy-family ("npm i -g agy-family@latest").`,
      );
    }
    const dst = join(stageDir, rel);
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst, { recursive: true });
  }
  const configPath = join(stageDir, 'wrangler.json');
  writeFileSync(configPath, `${JSON.stringify(wranglerConfig, null, 2)}\n`, 'utf8');
  return configPath;
}

function resolveNpxCliScript() {
  const execDir = dirname(process.execPath);
  const candidates = [
    join(execDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    join(execDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

export function createDefaultWranglerRunner() {
  const npxCli = resolveNpxCliScript();
  return function runWrangler(wranglerArgs, { cwd, input, inheritStdio = false } = {}) {
    const fullArgs = ['--yes', 'wrangler', ...wranglerArgs];
    const spawnOpts = {
      cwd,
      encoding: 'utf8',
      stdio: inheritStdio ? 'inherit' : 'pipe',
      ...(input !== undefined ? { input } : {}),
    };
    let res;
    if (npxCli) {
      res = spawnSync(process.execPath, [npxCli, ...fullArgs], spawnOpts);
    } else {
      res = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', fullArgs, {
        ...spawnOpts,
        shell: process.platform === 'win32',
      });
    }
    return {
      status: res.status ?? (res.error ? 1 : 0),
      stdout: typeof res.stdout === 'string' ? res.stdout : '',
      stderr: typeof res.stderr === 'string' ? res.stderr : '',
      error: res.error || null,
    };
  };
}

export async function adminApiRequest({
  url,
  adminKey,
  path,
  method = 'GET',
  body = undefined,
  fetchFn = globalThis.fetch,
  timeoutMs = 15_000,
}) {
  const base = String(url || '').trim().replace(/\/+$/, '');
  if (!base) throw new Error('Board URL is required.');
  if (!adminKey) throw new Error('Admin key is required.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${base}${path}`, {
      method,
      headers: {
        'X-Admin-Key': String(adminKey).trim(),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      throw new Error(parsed?.error || `Admin API ${method} ${path} failed (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }
    return parsed ?? { ok: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function createMemberInvite({
  url,
  adminKey,
  name,
  role = 'member',
  email = '',
  quotaPct = null,
  color = '',
  fetchFn = globalThis.fetch,
}) {
  const payload = {
    name: String(name || '').trim(),
    role: role === 'manager' ? 'manager' : 'member',
    ...(email ? { email: String(email).trim() } : {}),
    ...(quotaPct !== null && quotaPct !== undefined && quotaPct !== '' ? { quotaPct: Number(quotaPct) } : {}),
    ...(color ? { color: String(color).trim() } : {}),
  };
  if (!payload.name) throw new Error('Member name is required.');
  const res = await adminApiRequest({
    url,
    adminKey,
    path: '/api/admin/members',
    method: 'POST',
    body: payload,
    fetchFn,
  });
  const inviteUri = res.inviteUri || '';
  const joinCommand = inviteUri ? `npm i -g agy-family && agy-family join "${inviteUri}" --daemon` : '';
  return { ...res, joinCommand };
}

export async function deployToCloudflare({
  packageRoot,
  home = homedir(),
  workerName = '',
  databaseName = '',
  databaseId = '',
  boardTitle = '',
  adminKey = '',
  rotateKey = false,
  dryRun = false,
  version = '0.2.8',
  execFn = createDefaultWranglerRunner(),
  fetchFn = globalThis.fetch,
  log = console.log,
} = {}) {
  const existing = readHostConfig({ home }) || {};
  const finalWorkerName = sanitizeWorkerName(workerName || existing.workerName || 'agy-family');
  const finalDbName = String(
    databaseName || (existing.workerName === finalWorkerName ? existing.databaseName : '') || `${finalWorkerName}-db`,
  ).trim();
  const finalTitle = String(boardTitle || existing.boardTitle || 'Antigravity 家庭组').trim();

  const explicitAdminKey = String(adminKey || '').trim();
  const reusedKey = !rotateKey && !explicitAdminKey && existing.adminKey && (!existing.workerName || existing.workerName === finalWorkerName);
  const finalAdminKey = explicitAdminKey || (reusedKey ? existing.adminKey : generateAdminKey());
  const needSecretPut = Boolean(explicitAdminKey || rotateKey || !reusedKey);

  const initialDbId = String(
    databaseId || (existing.databaseName === finalDbName && existing.databaseId ? existing.databaseId : ''),
  ).trim();

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      workerName: finalWorkerName,
      databaseName: finalDbName,
      databaseId: initialDbId || '<will resolve or create>',
      boardTitle: finalTitle,
      willSetSecret: needSecretPut,
      reusedExistingHost: Boolean(existing.url),
      url: existing.url || `https://${finalWorkerName}.<your-subdomain>.workers.dev`,
    };
  }

  // Step 1/5: Cloudflare login check
  log('1/5 Checking Cloudflare Wrangler login...');
  const whoami = execFn(['whoami'], { cwd: process.cwd() });
  if (whoami.status !== 0) {
    log('    Not logged in yet — opening Cloudflare OAuth in your browser...');
    const loginRes = execFn(['login'], { cwd: process.cwd(), inheritStdio: true });
    if (loginRes.status !== 0) {
      throw new Error('Cloudflare login failed or was cancelled.');
    }
  }

  // Step 2/5: Provision or reuse D1 database
  let resolvedDbId = initialDbId;
  if (resolvedDbId) {
    log(`2/5 Reusing D1 database "${finalDbName}" (${resolvedDbId})...`);
  } else {
    log(`2/5 Provisioning D1 database "${finalDbName}"...`);
    const listRes = execFn(['d1', 'list', '--json'], { cwd: process.cwd() });
    if (listRes.status === 0) {
      const list = extractJsonFromCliOutput(listRes.stdout);
      if (Array.isArray(list)) {
        const hit = list.find((d) => d && d.name === finalDbName && d.uuid);
        if (hit) resolvedDbId = String(hit.uuid).trim();
      }
    }
    if (!resolvedDbId) {
      const createRes = execFn(['d1', 'create', finalDbName], { cwd: process.cwd() });
      const combined = `${createRes.stdout}\n${createRes.stderr}`;
      if (createRes.status !== 0) {
        throw new Error(`Failed to create D1 database "${finalDbName}": ${combined.trim().slice(0, 400)}`);
      }
      resolvedDbId = parseUuidFromText(combined);
    }
    if (!resolvedDbId) {
      throw new Error(`Could not resolve D1 database_id for "${finalDbName}".`);
    }
    log(`    D1 database_id: ${resolvedDbId}`);
  }

  // Step 3/5: Stage Worker workspace in temp directory & apply D1 migrations
  const stageDir = join(tmpdir(), `agy-family-deploy-${randomBytes(6).toString('hex')}`);
  mkdirSync(stageDir, { recursive: true });
  try {
    const wranglerConfig = buildWranglerConfig({
      workerName: finalWorkerName,
      databaseName: finalDbName,
      databaseId: resolvedDbId,
      boardTitle: finalTitle,
    });
    stageWorkerWorkspace({ packageRoot, stageDir, wranglerConfig });

    log('3/5 Applying D1 database migrations...');
    const migRes = execFn(['d1', 'migrations', 'apply', 'DB', '--remote', '--force'], { cwd: stageDir });
    if (migRes.status !== 0) {
      const detail = `${migRes.stdout}\n${migRes.stderr}`.trim().slice(0, 500);
      throw new Error(`D1 migration failed: ${detail}`);
    }

    // Step 4/5: Deploy Worker first (so brand-new Workers exist before `secret put`)
    log(`4/5 Deploying Cloudflare Worker "${finalWorkerName}"...`);
    const deployRes = execFn(['deploy'], { cwd: stageDir });
    const deployOut = `${deployRes.stdout}\n${deployRes.stderr}`;
    if (deployRes.status !== 0) {
      throw new Error(`Wrangler deploy failed: ${deployOut.trim().slice(0, 500)}`);
    }
    const deployedUrl = parseDeployedWorkerUrl(deployOut) || String(existing.url || '').replace(/\/+$/, '');
    if (!deployedUrl) {
      throw new Error('Worker deployed, but could not parse the deployed *.workers.dev URL from Wrangler output.');
    }

    // Step 5/5: Set AGY_FAMILY_ADMIN_KEY secret (on first deploy / explicit key / rotate) + warm up models.dev 3-tier pricing
    if (needSecretPut) {
      log('5/5 Configuring AGY_FAMILY_ADMIN_KEY secret & syncing live models.dev pricing...');
      const secRes = execFn(['secret', 'put', 'AGY_FAMILY_ADMIN_KEY'], {
        cwd: stageDir,
        input: finalAdminKey,
      });
      if (secRes.status !== 0) {
        const detail = `${secRes.stdout}\n${secRes.stderr}`.trim().slice(0, 400);
        throw new Error(`Failed to set AGY_FAMILY_ADMIN_KEY secret: ${detail}`);
      }
    } else {
      log('5/5 Preserving existing AGY_FAMILY_ADMIN_KEY & syncing live models.dev pricing...');
    }

    if (needSecretPut && !existing.url) {
      try {
        await adminApiRequest({
          url: deployedUrl,
          adminKey: finalAdminKey,
          path: '/api/admin/settings',
          method: 'PATCH',
          body: { boardAccessMode: 'cli-only' },
          fetchFn,
          timeoutMs: 10_000,
        });
      } catch {
        // Non-fatal: manager can switch access mode anytime in Admin Console.
      }
    }

    let pricingSync = null;
    try {
      pricingSync = await adminApiRequest({
        url: deployedUrl,
        adminKey: finalAdminKey,
        path: '/api/admin/pricing-sync',
        method: 'POST',
        body: { source: 'auto' },
        fetchFn,
        timeoutMs: 12_000,
      });
    } catch {
      // Non-fatal: Worker falls back to calibrated built-in table and 6h Cron retries automatically.
    }

    const hostRecord = {
      provider: 'cloudflare',
      workerName: finalWorkerName,
      databaseName: finalDbName,
      databaseId: resolvedDbId,
      url: deployedUrl,
      adminKey: finalAdminKey,
      boardTitle: finalTitle,
      version,
      deployedAt: Date.now(),
    };
    const savedPath = writeHostConfig(hostRecord, { home });

    return {
      ok: true,
      ...hostRecord,
      secretUpdated: needSecretPut,
      pricingSync,
      hostConfigPath: savedPath,
    };
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}
