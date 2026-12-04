# agy-family

**零隐私泄露的 Antigravity Google 家庭组透明用量看板 & 共享额度公平使用工具**

<p>
  <a href="https://www.npmjs.com/package/agy-family"><img alt="npm version" src="https://img.shields.io/npm/v/agy-family?style=flat-square&color=E85D04"></a>
  <img alt="Node 22.13+" src="https://img.shields.io/badge/node-%E2%89%A522.13-0EA5E9?style=flat-square">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-10B981?style=flat-square">
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-6366F1?style=flat-square"></a>
  <a href="https://linux.do/"><img alt="LINUX DO" src="https://img.shields.io/badge/LINUX_DO-Community-1677FF?style=flat-square"></a>
</p>

[English](./README.md) · **简体中文**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

![Antigravity 家庭组透明看板预览](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-preview.png)

<details>
<summary><strong>更多界面截图（成员详情展开 · 暗色模式 · 防篡改实时对账 · 规则与版本门禁）</strong></summary>

| 成员详情抽屉（本轮限额 · 7 天走势 · 设备水位） | 暗色模式 &amp; 24 小时用量节律 |
| :---: | :---: |
| ![成员详情](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/member-detail.png) | ![暗色模式](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-dark.png) |

| 防篡改审计与跨时段掉额相关性排查 | 配额规则 · 三级动态定价 · 最低版本门禁 |
| :---: | :---: |
| ![防篡改审计](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-audit.png) | ![配额与规则](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-rules.png) |

</details>

---

## 30 秒快速上手（需 Node.js ≥ 22.13）

只需安装一个零依赖 CLI，即可全平台（Windows / macOS / Linux，免 `git clone`）完成**云端部署、主号共享额度同步、成员接入、零密码打开网页看板**，同时覆盖 **Antigravity 桌面 IDE** 与 **`agy` CLI**。

### 1. 家庭组管理员：一键部署看板（两种方式任选）

#### 方式一：Cloudflare Workers + D1 永久免费层（推荐 · 免服务器）

```sh
npm i -g agy-family
agy-family deploy
```

首次运行会自动弹出 **`↑/↓` 交互向导**：自动列出本机检测到的 Antigravity 账号（也可手动输入其他家庭组主号邮箱，或跳过不加入本机），一条龙完成 **创建免费 D1 与 Worker 部署 → 把自己加为管理员 → 绑定主号共享额度 → 免密打开看板**。

#### 方式二：Docker / VPS 自托管（预构建 `amd64/arm64` 多架构镜像 · 内置 SQLite）

- **一行脚本部署**（推荐，自动通过 `umask 077` 生成随机管理员密钥、默认绑定 `127.0.0.1:8787` 并拉起 `ghcr.io/xy-tuoren/agy-family:latest`）：
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
  ```
- **Docker Compose 部署**（方便配合 `.env` 管理域名与反代参数）：
  ```sh
  git clone https://github.com/xy-tuoren/agy-family.git && cd agy-family
  cp .env.example .env
  # 在 .env 填入随机 AGY_FAMILY_ADMIN_KEY（可用 openssl rand -hex 32 生成）
  # 反代部署时建议一并设置 PUBLIC_BASE_URL=https://family.example.com 与 TRUST_PROXY=1
  docker compose up -d
  ```
- **直接 `docker run`**：
  ```sh
  export AGY_FAMILY_ADMIN_KEY="$(openssl rand -hex 32)"
  docker run -d --name agy-family --restart unless-stopped \
    --cap-drop ALL --security-opt no-new-privileges \
    -p 127.0.0.1:8787:8787 \
    -e AGY_FAMILY_ADMIN_KEY \
    -e BOARD_TITLE="Antigravity 家庭组" \
    -e PUBLIC_BASE_URL="https://family.example.com" \
    -e TRUST_PROXY=1 \
    -v agy_family_data:/data \
    ghcr.io/xy-tuoren/agy-family:latest
  ```

> **反代、安全与升级说明**：
> - 容器默认以最小权限（`cap_drop: ALL`、`no-new-privileges`）运行且仅绑定 `127.0.0.1:8787`。推荐前置 **Caddy / Nginx / Cloudflare Tunnel** 并在 `.env` 中设置 `TRUST_PROXY=1`（Cloudflare Tunnel 可设为 `TRUST_PROXY=cloudflare`）以准确识别真实 IP 和限流；仅在确认直接暴露公网端口时才设置 `BIND_HOST=0.0.0.0`。
> - 部署完成后，可在自己电脑关联本地 CLI（用于发邀请和免密开看板）：`agy-family host link --url https://family.example.com --admin-key <AGY_FAMILY_ADMIN_KEY>`。
> - 后续升级只需 `docker compose pull && docker compose up -d`，历史数据保存在 `agy_family_data` 卷（`/data/agy-family.db`）不会丢失。

#### 生成成员邀请

```sh
agy-family invite "Alice" --email "alice@gmail.com" --quota 20
```

（同时输出**发给成员直接粘进 Antigravity / AI 聊天框的一句话**，以及终端一行命令。）

### 2. 家庭成员：一行加入，自动同步

把管理员发来的命令粘贴运行（或直接把邀请话术发给 Antigravity 对话框让 AI 帮你装）：

```sh
npm i -g agy-family
agy-family join "agyfam://join?d=..."
```

装好后每轮对话自动增量同步，并会自动在 **Antigravity IDE 与 `agy` CLI** 中注册内部斜杠指令 `/family`（通过 `~/.gemini/skills/family/SKILL.md` + `PreInvocation` 钩子本地 **0 Token** 执行；如需手动启用或刷新可执行 `agy-family hook on`）：
- `/family` · `/family 7d` · `/family cycle` · `/family 30d` — 行内查看家庭组排行与个人进度（**0 Token**）
- `/family ls` · `/family open`（或终端 `agy-family open`）— 查看已托管/加入的家庭组，或一键免密打开网页看板
- `/family sync` · `/family audit` · `/family join` · `/family leave` — 立即手动同步、逐字节审查上报 JSON 或切换家庭组
- `agy-family update` — 一键升级 CLI 并刷新 Hook 与 Skill（管理员加 `--server` 可同时升级云端看板）
- `agy-family uninstall` — 一键清理本地 Hook、Skill 与成员凭据（默认保留托管看板密钥，加 `--purge-hosts` 可一并清除）

### 3. AI Agent Skill（直接让 AI 帮你部署、邀请与排障）

仓库内置标准 Agent Skill（[`skills/agy-family/SKILL.md`](./skills/agy-family/SKILL.md) + [`REFERENCE.md`](./skills/agy-family/REFERENCE.md)），一行安装到 Antigravity / Claude Code / Codex / Cursor：

```sh
npx skills add xy-tuoren/agy-family
```

---

## 核心特性与隐私承诺

1. **零隐私泄露（随时可查）**：仅以 `readOnly` 读取本机 `conversations/*.db`（含 `.db-wal` 实时事务帧与上下文压缩后的历史步）中的**纯数值统计**（小时桶、模型名、Token 计数、参考金额），**绝不上传任何 Prompt、回复内容、代码或文件路径**；Google 凭据仅在本机用于向 Google 官方接口查询 5h/周额度百分比，绝不上传至看板。随时可用 `agy-family audit` 审查原始上报 JSON。
2. **同分母共享周池 + 切号自动免计**：自动协同汇总 Google AI Pro / Ultra 家庭组 5h 与周池剩余额度，清晰展示 `估算 56.2% / 限额 20%`（超额标示 `超出 2.8×`）；支持按成员 Gmail 做 SHA-256 绑定，本机切到其他个人/工作号时自动暂停上报（`非家庭组号 · 免计`）。
3. **多层防篡改与异常定位**：服务端单调高水位 `MAX()` 保护绝不少算；提供**匿名会话级里程表**（即使删大对话再补空对话也能抓出 `session.wipe`）、**14 天跨时段掉额交集相关性归因**、协同额度离群拦截（`quota.outlier`）、缩水画像与版本回退检测，以及后台可配**最低客户端版本门禁**（`426` 拒收旧版）；支持脱敏设备尾号 `#xxxx`、飞书 / 钉钉 / 企微 / Telegram / Discord 群通知与一键导出 CSV。
4. **Cloudflare 永久免费层友好**：增量脏桶同步 + D1 批量事务写入，将 D1 写入量压缩 **98%+**，满员 6 人家庭组可稳稳跑在 Cloudflare Workers + D1 免费额度内（也支持 Docker / Node.js SQLite 自托管）。

---

## 更多部署与进阶用法

<details>
<summary><strong>方式 A：Cloudflare 网页一键点按钮部署（零命令行）</strong></summary>

点击下方按钮，Cloudflare 会自动在你的账号创建免费 D1、提示设置管理员密钥 `AGY_FAMILY_ADMIN_KEY` 并完成上线：

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

部署后如需从本地 CLI 管邀请和升级，运行：

```sh
agy-family host link --url https://你的看板.workers.dev --admin-key adm_...
```

</details>

<details>
<summary><strong>方式 B：Node.js 22 裸机直跑（免 Docker · 内置 SQLite）</strong></summary>

无需安装任何外部数据库，直接用 Node.js 22 内置 `node:sqlite` 启动：

```sh
npm i -g agy-family
agy-family serve --port 8787
```

</details>

<details>
<summary><strong>方式 C：非交互部署、多家庭组管理与 macOS/Linux 脚本安装</strong></summary>

- **非交互参数部署**（适合脚本/CI）：
  ```sh
  agy-family deploy --self --member "你的名字" --email "主号@gmail.com"
  ```
- **多家庭组与主号管理**：
  ```sh
  agy-family ls                      # 查看全部托管/加入的家庭组、网址与账号状态
  agy-family host show [--reveal-key]# 查看当前托管看板信息（默认脱敏隐藏 Admin Key）
  agy-family host use <组名或序号>    # 切换当前默认托管的家庭组
  agy-family open <组名或序号>        # 免密打开指定家庭组看板
  agy-family open --link             # 生成 5 分钟单次手机临时链接
  agy-family master bind             # ↑/↓ 重新选择并绑定主号额度来源
  ```
- **macOS / Linux 免 npm 脚本安装**（强制 HTTPS TLS 1.2+，支持 `AGY_FAMILY_VERSION=v0.6.40` 指定版本与 `AGY_FAMILY_SHA256=<hex>` 校验）：
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/install.sh | bash -s -- "agyfam://join?d=..."
  ```

</details>

---

## 项目结构与本地开发

```text
packages/
├── core/          # 零依赖只读 SQLite+Protobuf 解析、三级动态定价、小时桶聚合、Cloud Code 额度
├── server-core/   # 共享服务端核心（API + 明/暗中英看板 + 家庭组管理后台 + Webhook）
├── worker/        # Cloudflare Workers + D1 适配层
├── server-node/   # Node.js >=22.13 内置 SQLite 服务端
└── cli/           # 统一零依赖 CLI（deploy / update / invite / join / sync / status / audit / open / serve）
skills/
└── agy-family/    # 标准 Agent Skill（SKILL.md + REFERENCE.md）
```

```sh
npm test                 # 运行全量核心 / 服务端 / Cloudflare D1 适配测试
HOST=127.0.0.1 npm run serve
```

## 反馈、鸣谢与开源协议

- 遇到 bug 或有功能建议欢迎[提 Issue](https://github.com/xy-tuoren/agy-family/issues)，如果对你的家庭组有帮助欢迎点个 ⭐ Star！
- 感谢 [LINUX DO](https://linux.do/) 社区各位佬友的反馈、交流与支持。
- **开源协议**：采用 [MIT](./LICENSE) 完整开源，无任何闭源部分。

## Star History

<a href="https://www.star-history.com/#xy-tuoren/agy-family&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
 </picture>
</a>
