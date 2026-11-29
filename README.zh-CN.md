# agy-family

**零隐私泄露的 Antigravity 家庭组 / 拼车透明用量看板 & 约定上限防刷爆插件**

[English](./README.md) · **简体中文**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

![Antigravity 家庭拼车透明看板预览](./assets/dashboard-preview.png)

---

## 为什么做 `agy-family`？

Google One（AI Pro / AI Ultra）家庭组没有提供官方的“按成员查看 Antigravity 用量”或“按成员设定共享额度上限”后台——对外拼车或合租时，大家用着各自的 Google 账号（Desktop IDE + CLI 混用），经常遇到：
- 谁用了多少、谁用高耗模型（Opus / Neon）完全黑盒，只能互相猜忌；
- 有人开着循环 Agent 忘了关，不知不觉把共享 AI Credits / 共享池烧穿；
- 车友大多只用 **Antigravity 桌面版 IDE**，既不会折腾命令行，也绝对不可能把 Google 密码、OAuth Token 或代码/聊天记录交出来。

`agy-family` 用一套**纯开源、零隐私、30 秒上手**的方案解决这个问题：
1. **桌面 IDE 插件（`.vsix`）为主，CLI 为辅**：车友在 Antigravity IDE 安装扩展后，只需粘贴车主发来的 `agyfam://join?...` 邀请码即可上线，**无需装 Node、无需敲命令、无需登录 Google**。
2. **严格隐私边界（车友随时肉眼可查）**：客户端通过内置 WASM SQLite（`sql.js`）以只读模式仅解析本机 `conversations/*.db` 中的**数值统计字段**（小时时间桶、模型名、Token 计数、估算等值 API 美元），**绝不读取或上传任何 Prompt、回复正文、文件路径或账号凭据**；IDE 内置 **一键查看最近上报原始 JSON** 供随时审计。
3. **纯透明公开看板 + 约定上限提醒**：按模型参考单价归一化成 **等值 API 花费 (`$`)** 公平排行；车友 IDE 右下角实时显示本人进度条，达到约定上限 **80% / 100%** 时温和弹窗提醒，同时可推送飞书 / 钉钉 / 企微 / Telegram / Discord 群通知。
4. **共享 AI Credits 总池对账（防偷跑）**：车主可在后台随时登记家庭组真实共享 AI Credits 余额，系统自动比对「总池实际掉血」与「全车同窗口上报消耗」，出现大额**未归因消耗（Unattributed）**立刻标红并列出期间离线成员。
5. **双部署支持（零成本或自建）**：同一套无框架 Web Standard 服务端同时支持 **Cloudflare Workers + D1（永久免费层）** 与 **Docker 一键自部署（Node 22 + 内置 SQLite）**，数据 100% 落在车主自己手里。

---

## 架构一览

```text
packages/
├── core/          # 零依赖只读 SQLite+Protobuf 数值解析器、定价折算、隐私安全小时桶聚合、agyfam:// 邀请码
├── server-core/   # 共享服务端核心（API + 暗/亮双色中英公开看板 + 车主后台 + Webhook 告警 + 对账）
├── worker/        # Cloudflare Workers + D1 适配层（永久免费层部署）
├── server-node/   # Node.js >=22.13 内置 SQLite 服务端（零第三方运行依赖，Docker 直接运行）
├── extension/     # Antigravity IDE / VS Code 扩展（内置 WASM sql.js，跨平台 .vsix）
└── cli/           # 纯 CLI 车友 & 本地测试用命令行（join / sync --dry-run / audit / status / serve）
```

---

## 一、车主一键部署（3 分钟上线，任选一种）

### 方式 A：Cloudflare Workers + D1 一键网页部署（推荐 · 永久免费层 · 零命令行）

直接点击下方按钮，Cloudflare 会自动在你的账号里创建免费 D1 数据库、弹窗让你填写管理员密码 `AGY_FAMILY_ADMIN_KEY` 并完成上线（首次访问自动建表）：

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

喜欢在本地终端一键部署也可以跑：

```sh
git clone https://github.com/xy-tuoren/agy-family.git
cd agy-family
npm run deploy:cf   # 自动创建 D1、执行迁移、生成/写入 Admin Key 并部署
```

### 方式 B：Docker 一行脚本部署（自动拉取 GHCR 多架构镜像，免 `git clone`）

```sh
curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
```

脚本会自动生成强随机 `AGY_FAMILY_ADMIN_KEY`、写入 `~/agy-family/.env`（`0600` 权限）、拉取官方多架构镜像 `ghcr.io/xy-tuoren/agy-family:latest`（支持 `amd64` / `arm64`）并启动，终端会直接打印看板地址与管理员密码。

也可以直接一条 `docker run` 启动：

```sh
docker run -d --name agy-family --restart unless-stopped \
  -p 8787:8787 \
  -e AGY_FAMILY_ADMIN_KEY="替换成你的强密码" \
  -e BOARD_TITLE="Antigravity 家庭拼车透明看板" \
  -v agy_family_data:/data \
  ghcr.io/xy-tuoren/agy-family:latest
```

打开看板后点右上角 **「车主管理」** 即可：
- 创建最多 6 位车友槽位，一键复制各自的专属邀请码 `agyfam://join?d=...`；
- 随时重置/吊销单个车友的邀请码；
- 配置默认日/周/周期约定上限、重置日、离线判定时长与群 Webhook 告警；
- 定期登记家庭组共享 AI Credits 真实余额，开启自动对账。

### 本地秒级试跑（开发 / 体验）

```sh
AGY_FAMILY_ADMIN_KEY=my-secret npm run serve
# 访问 http://127.0.0.1:8787
```

---

## 二、车友上车（30 秒完成，零隐私顾虑）

### 方式 1：Antigravity 桌面版 IDE 扩展（推荐 · 零命令行）

1. 从 [GitHub Releases](https://github.com/xy-tuoren/agy-family/releases/latest) 下载 `agy-family-*.vsix`；
2. 在 Antigravity IDE（或 VS Code）中安装（命令面板 `Extensions: Install from VSIX...`，或直接拖进扩展面板）；
3. 点击右下角状态栏 **`Join agy-family`**，粘贴车主发来的专属邀请码 `agyfam://join?d=...`，回车即完成！

**车友在 IDE 里随时可做：**
- 右下角状态栏一眼看到 `本人今日 $X / $上限 · 车队今日 $Y`；
- 点击状态栏打开菜单 -> **Inspect Last Sync Payload (Privacy Audit)**，随时审计最近一次上传的原始 JSON 报文；
- 成员 Token 加密存储在系统钥匙串（VS Code `SecretStorage`），随时一键退出清除。

### 方式 2：纯 CLI 车友

```sh
# 1. 先用 --dry-run 本地预览将要上报的脱敏 JSON（不发任何网络请求）
node packages/cli/bin/agy-family.mjs sync --dry-run

# 2. 确认无任何隐私泄露后，粘贴邀请码加入并同步
node packages/cli/bin/agy-family.mjs join "agyfam://join?d=..."

# 3. 后台定时同步 / 随时查看最近上传报文 / 终端看榜
node packages/cli/bin/agy-family.mjs sync --watch
node packages/cli/bin/agy-family.mjs audit
node packages/cli/bin/agy-family.mjs status
```

---

## 三、车友隐私承诺与透明边界

| 问题 | `agy-family` 的做法 |
| :--- | :--- |
| 会读取我的代码、聊天记录或文件路径吗？ | **绝不**。仅以 `readOnly` 读取 `steps` 表中 `step_type = 15` 的数值元数据（时间、模型枚举、Token 计数），按小时桶聚合后丢弃全部会话 ID。 |
| 会碰我的 Google 账号或 OAuth Token 吗？ | **绝不**。客户端全程零 Google 登录、零钥匙串读取、零代理劫持。 |
| 怎么确认没有偷偷上传别的东西？ | 100% MIT 开源，且 IDE 扩展与 CLI 均内置 `Inspect Last Sync Payload` / `audit` 功能，发出前也可用 `--dry-run` 逐字节审查。 |
| 客户端数据能防止恶意篡改或关插件偷跑吗？ | 服务端强制使用可信单价表重算 `$` 金额（不信任客户端上报的美元数）；针对关闭插件/换未装插件设备偷跑，通过**在线心跳 + 车主侧共享 AI Credits 总池对账（标红未归因消耗）**让绕过行为一目了然。 |

---

## 本地开发与打包扩展

```sh
# 运行全部核心 / 服务端 / Cloudflare D1 适配 / WASM SQLite 测试
npm test

# 构建并打包自包含全平台 Antigravity IDE 扩展 (.vsix)
cd packages/extension && npm install && cd ../..
npm run package:vsix
```

## License

MIT
