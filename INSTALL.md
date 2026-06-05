# Sandtable v0.4.0 安装使用手册

> AI 编程项目可视化指挥面板 — 双视图 dashboard，多源数据融合

---

## 1. 概述

Sandtable 是一套 AI 编程项目的**可视化指挥面板工具包**，核心功能：

- **双视图仪表盘**：左侧静态 doc 树（8 大分类）+ 右侧动态事件流（7 大类时间轴）
- **多源数据融合**：git log + docs/*.md SUMMARY 块 + conventions + 手动事件记录
- **多种驱动方式**：手动命令 / serve + watch 自动 rebuild / git hooks 触发
- **事件日志系统**：7 种事件类型、3 级优先级、线程关联、审计日志
- **Token 用量追踪**：按技能、按日期统计 AI 调用成本

---

## 2. 安装

**前置条件**：Node.js >= 18.0.0，Git（可选，用于 git log 事件流）

### 方式 A：全局安装（推荐）

```bash
npm install -g sandtable

# 验证
sandtable version   # → v0.3.0
```

### 方式 B：项目内安装

```bash
npm install --save-dev sandtable

# 使用 npx 运行
npx sandtable version
```

### 方式 C：npx 免安装

```bash
npx sandtable init              # dry-run 先预览，不加 --apply
npx sandtable build
npx sandtable serve
```

---

## 3. 快速上手

```bash
# 1. 进入你的项目根目录
cd my-project/

# 2. 初始化 sandtable（扫描环境 + 生成规则文件）
sandtable init

# 3. 查看 dry-run 报告后，确认无误则执行写入
sandtable init --apply

# 4. 管道对齐检查（确保项目日志框架与蒸馏管道一致）
sandtable align

# 5. 确认对齐后应用规则模板
sandtable align --apply

# 6. 生成数据
sandtable build

# 7. 启动仪表盘
sandtable serve

# 浏览器自动打开 http://localhost:5199
```

---

## 4. 完整命令参考

### 4.1 `sandtable init` — 环境初始化

```bash
sandtable init              # dry-run，仅预览
sandtable init --apply      # 实际写入
sandtable init --apply --lang en              # 英文规则
sandtable init --apply --hooks                # 附带安装 Claude Code SessionStart hook
sandtable init --apply --inject-agents-md     # 注入事件日志规则到主文档
```

**功能**：
- 自动检测当前项目的 IDE 环境（Cursor / Claude Code / Trae / Cline / GitHub Copilot）
- 在匹配的目录下创建 `sandtable-event-log` 规则文件
- 创建 `.sandtable/config.json` + `.sandtable/event-log.jsonl`（空容器）
- 创建项目级 `.sandtable.json` 配置模板
- **自动追加 `.gitignore` 条目**（`data/`、`.sandtable/token-log.jsonl`、`.sandtable/audit.log`），用 `# sandtable:begin/end` 标记包裹，`uninstall` 时自动擦除
- `--hooks` 安装 Claude Code SessionStart 强提醒 hook
- `--inject-agents-md`（可选）注入事件日志规则到 `CLAUDE.md` / `AGENTS.md`

**关于 `--inject-agents-md`**：
- 默认不注入主文档，需显式加此参数
- 注入内容用 `<!-- sandtable:begin -->...<!-- sandtable:end -->` 标记包裹
- dry-run 时会展示 diff 预览
- `sandtable uninstall --apply` 可识别标记精确擦除，不留残渣

### 4.2 `sandtable scan` — 扫描文档

```bash
sandtable scan [projectRoot]
```

扫描 `docs/` 目录下的所有 .md 文件，提取 SUMMARY 块、标题、分类等元数据。

### 4.3 `sandtable build` — 构建数据

```bash
sandtable build [projectRoot]
```

生成以下文件到 `data/` 目录：

| 文件 | 内容 |
|------|------|
| `timeline.json` | 完整时间轴（elements + events + filterTypes） |
| `conventions.json` | 缩写/术语对照表 |
| `agents.json` | Agent 角色定义 |
| `brief.json` | 项目简报 |
| `roadmap.json` | 路线图（v1 兼容） |
| `journal-index.json` | 日志索引（v1 兼容） |
| `token-summary.json` | Token 用量汇总 |

### 4.4 `sandtable serve` — 启动仪表盘

```bash
sandtable serve [port] [--watch] [--host <ip>] [--token <token>]

# 示例
sandtable serve                        # 默认 127.0.0.1:5199（仅本机访问）
sandtable serve 8080                   # 自定义端口
sandtable serve 5199 --watch           # 启动 watch 模式
sandtable serve 5199 --host 0.0.0.0    # 暴露公网（自动生成 token）
sandtable serve 5199 --host 0.0.0.0 --token my-secret  # 指定 token
```

**安全设计**：
- **默认绑定 `127.0.0.1`**，仅本机可访问，不会暴露到网络
- `--host 0.0.0.0` 暴露公网时，**强制要求 token 认证**（未指定 `--token` 则自动生成随机 token）
- token 需作为查询参数传递：`http://host:5199/?token=<your-token>`
- token 自动持久化到 `.sandtable/.token`，重启不变；`init --apply` 会自动将其加入 `.gitignore`
- ⚠️ token 出现在 URL 中，请勿截图或分享含 token 的 URL

**watch 模式**：自动监控以下目录/文件的变更，变更后 300ms 自动 rebuild：
- `docs/` 目录（递归）
- `.sandtable/` 目录（递归）
- `.sandtable.json`

### 4.5 `sandtable event-log` — 记录事件

```bash
sandtable event-log --type <slug> --title "标题" [options]

# 必选参数
--type    事件类型 slug（见下表）
--title   一句话标题

# 可选参数
--subtype     子类型 (如 code-done, review-pass, alignment)
--impact      影响级别: high | medium | low (默认 medium)
--actor       执行角色: @AI | @user (默认 @AI)
--tags        逗号分隔标签
--ref         关联文档路径
--thread      线程ID（关联同一线程事件）
--tokens-in   输入 token 数
--tokens-out  输出 token 数
--project     项目根目录 (默认当前目录)
```

**--type slug（7 种事件类型）**：

| slug | 类型 | 典型场景 |
|------|------|---------|
| `alignment` | 对齐与拍板 | 需求确认、方案决策、用户拍板 |
| `spec` | 规格演进 | spec 变更、字段修改 |
| `code-change` | 代码变更 | 编码完成、审查通过/驳回、git merge |
| `test` | 测试与质量 | 测试通过/失败 |
| `approval` | 审批与交接 | 审查审批、任务交接 |
| `ops` | 运维与基建 | 部署、配置变更、数据库迁移 |
| `lesson` | 教训沉淀 | 坑位记录、反模式新增 |

**impact**：`high`（必记）、`medium`（应记）、`low`（可记）

**actor**：`@AI` 或 `@user`

**示例**：

```bash
# 记录代码变更
sandtable event-log --type code-change --title "完成用户登录接口" --subtype code-done --impact medium --actor @AI --tags "登录,API"

# 记录决策拍板
sandtable event-log --type alignment --title "确定使用 JWT 认证方案" --impact high --actor @user --tags "认证"

# 记录教训
sandtable event-log --type lesson --title "批量操作前必须备份，防止数据丢失" --impact high --actor @AI --tags "备份,流程"

# 关联到同一线程
sandtable event-log --type code-change --title "开始实现登录功能" --subtype code-start --impact medium --actor @AI --tags "登录" --thread login-dev
sandtable event-log --type code-change --title "登录实现完成" --subtype code-done --impact medium --actor @AI --tags "登录" --thread login-dev

# 同时记录 token 用量
sandtable event-log --type code-change --title "审查完成" --subtype review-pass --impact medium --actor @user --tokens-in 1234 --tokens-out 567
```

### 4.6 `sandtable token-log` — 记录 Token 消耗

```bash
sandtable token-log <skill> <tokensIn> <tokensOut> [note] [projectRoot]
```

**示例**：

```bash
sandtable token-log build 1500 300 "v0.3 rebuild"
```

Token 消耗自动汇总到 `data/token-summary.json`，可在仪表盘 header 区域查看。

### 4.7 `sandtable summarize` — 检查缺失摘要

```bash
sandtable summarize [projectRoot]
```

列出 `docs/` 中没有 SUMMARY 块的文件，方便批量补充。

### 4.8 `sandtable uninstall` — 清理

```bash
sandtable uninstall              # dry-run，预览将删除的文件 + 注入标记位置
sandtable uninstall --apply      # 实际删除 + 精确擦除注入块
```

**标记擦除**：如果 `init --inject-agents-md` 向 `CLAUDE.md` / `AGENTS.md` 注入了事件日志规则，`uninstall --apply` 会识别 `<!-- sandtable:begin -->...<!-- sandtable:end -->` 标记并精确擦除，不留残渣。手动添加的内容不会被误删。

### 4.9 其他命令

```bash
sandtable version   # 显示版本
sandtable help      # 显示帮助
```

---

## 5. 目录结构

### 安装后的项目结构

```
my-project/
  docs/                         ← 你的项目文档（手动维护）
  data/                         ← sandtable build 自动生成（不要手动编辑）
    timeline.json
    conventions.json
    agents.json
    brief.json
    roadmap.json
    journal-index.json
    token-summary.json
  .sandtable/                   ← sandtable 内部数据
    config.json
    event-log.jsonl             ← 手动事件记录（JSONL）
    token-log.jsonl             ← token 消耗日志
    audit.log                   ← 操作审计日志
  .sandtable.json               ← sandtable 配置（可选，可自定义分类规则）
```

---

## 6. Git Hooks 自动化

在 git 仓库中安装 hooks，每次 commit / merge 后自动触发 sandtable build：

```bash
# 找到 sandtable 包的 harness 目录
# 全局安装：/usr/local/lib/node_modules/sandtable/harness/
# 项目安装：node_modules/sandtable/harness/

# 安装 hooks
sh harness/install-hooks.sh /path/to/your/project

# 如果已有非 sandtable hook，脚本会拒绝覆盖
# 手动合并后或确认覆盖：
sh harness/install-hooks.sh /path/to/your/project --force
```

**冲突检测**：如果 `.git/hooks/post-commit` 或 `post-merge` 已存在且不包含 sandtable，脚本默认拒绝覆盖并显示已有 hook 内容预览。使用 `--force` 可强制追加。

安装后：
- `post-commit` → 每次 commit 后自动 rebuild
- `post-merge` → 每次 pull/merge 后自动 rebuild

---

## 7. 仪表盘 UI 指南

### 左侧面板 — 静态 Doc 树（8 大分类）

| # | 分类 | 内容 | 数据来源 |
|---|------|------|---------|
| 1 | 路线图与进度 | 里程碑、任务、分支优化、bug 修复 | `phase/milestone/task/optimization` 类型文件 + git log |
| 2 | 待办清单 | 已发现但未排入计划的优化点 | 仪表盘虚拟节点（聚合未关联 roadmap 的事件） |
| 3 | 决策记录 | 为什么这么做 | 日期前缀文件 `YYYY-MM-DD-*.md` + refactor spec |
| 4 | 业务规格 | 系统长什么样 | 全大写文件 `API_SPEC.md` + 小写_下划线文件 + prompt |
| 5 | 协作纪律 | 怎么协作 | `docs/convention/` + SUMMARY `convention` 类型 |
| 6 | 运维与基建 | 跑哪里/怎么部署 | 数字前缀文件 `01-deploy.md` + agent/runbook 类型 |
| 7 | 历史档案 | 走过什么路 | `docs/archive/`、`docs/journal/` + handover 类型 |
| 8 | 工具模板 | 模板与脚手架 | `_` 前缀 .md 文件（如 `_template.md`） |

- 点击树节点 → 右侧事件流自动筛选关联事件
- 节点卡片显示数量徽标

### 右侧面板 — 动态事件流（7 大类时间轴）

- **3 级优先级**：必记（默认显示，不可折叠）、应记（默认显示，可按类折叠）、可记（默认折叠）
- **时态底色**：历史（灰蓝）、现阶段（橙/暖黄）、未来（浅灰）
- **线程分组**：同一 `threadId` 的事件合并为线程卡片
- **浮层预览**：点击源文件引用 → 右侧滑出浮层面板展示 .md 内容
- **标签栏**：按标签筛选事件

### 顶部 Header

- 项目简报自动生成
- Token 用量浮层（悬停展示今日消耗）

---

## 8. 配置参考（.sandtable.json）

```json
{
  "version": "0.4.0",
  "paths": {
    "convention": "docs/convention",
    "spec": "docs/specs",
    "archive": "docs/archive"
  },
  "display": {
    "maxBriefLength": 200,
    "secondaryTypesDefaultOff": false,
    "conventionsManualOnly": false
  },
  "timeRules": {
    "classifyBy": "status",
    "pastStatus": ["completed", "cancelled"],
    "currentStatus": ["in_progress", "pending"]
  },
  "events": {
    "gitLog": true,
    "maxGitLogEntries": 100
  }
}
```

---

## 9. 兼容的 IDE 环境

| 环境 | 规则文件位置 |
|------|------------|
| Cursor | `.cursor/rules/sandtable-event-log.mdc` |
| Claude Code | `.claude/skills/sandtable-event-log/SKILL.md` |
| Trae | `.trae/rules/sandtable-event-log.md` |
| Cline | `.clinerules/sandtable-event-log.md` |
| GitHub Copilot | `.github/instructions/sandtable-event-log.instructions.md` |
| 通用 | `.sandtable/rules.md` + `AGENTS.md` / `CLAUDE.md` |

---

## 10. 安全边界与宿主项目声明

Sandtable 运行在你的项目目录中，它如何对待你的代码和数据：

### 10.1 只读边界

Sandtable **只读取**以下内容，**绝不修改**你的项目文件（`init --apply` / `uninstall --apply` 除外）：

| 读取对象 | 用途 |
|---------|------|
| `docs/*.md` | 提取 SUMMARY 块、标题、分类元数据 |
| `.git/` | 读取 git log 生成事件时间轴（可选） |
| `.sandtable/event-log.jsonl` | 手动事件记录 |
| `.sandtable.json` | 项目配置 |

### 10.2 绝不外泄

- `serve` 仅暴露 `dashboard/` + `data/` + `docs/` 三个目录和根级文档文件（如 `CLAUDE.md`），拒绝访问 `.git`、`.env`、`node_modules`、`src/`、密钥文件（`.pem`、`.pfx`、`credentials`）
- **不联网**：不向任何外部服务器发送数据，无遥测，无分析追踪
- **不写项目文件**：所有生成物写入 `data/` 和 `.sandtable/` 目录

### 10.3 serve 网络安全

- **默认绑定 `127.0.0.1`**：仅本机可访问，不暴露到局域网或公网
- **公网暴露需 token**：`--host 0.0.0.0` 时强制要求 `--token`（未指定则自动生成随机 32 位 hex token）
- token 通过 URL 查询参数传递：`?token=<your-token>`
- 生产环境建议在 nginx/Caddy 反代层做认证，而非直接暴露 sandtable 端口

### 10.4 注入标记可逆

- `init --inject-agents-md` 使用 `<!-- sandtable:begin -->...<!-- sandtable:end -->` 标记包裹
- `uninstall --apply` 精确识别并擦除，不残留
- 手动添加的内容不会被误删

---

## 11. 常见问题

**Q: build 后 data 目录为空或统计为 0？**
确保 `docs/` 目录下有 .md 文件，且文件包含 SUMMARY 块（HTML 注释格式）。

**Q: git log 事件不显示？**
确保项目是 git 仓库（有 `.git` 目录），且 `.sandtable.json` 中 `events.gitLog` 不为 `false`。

**Q: 事件重复？**
双轨合并机制自动去重：JSONL 手动事件优先，同 ref 的 git 事件不会重复生成。

**Q: 如何修改事件优先级？**
优先级由 `classifyEventPriority()` 自动计算，规则：high → 必记、medium → 应记、low → 可记。手动事件可通过 `--impact` 参数控制。

---

## 12. 版本迁移说明

### v0.3.x → v0.4.0 分类体系变更

v0.4.0 将 doc 树分类从 9 类缩减为 8 类（"分支优化"合并入"路线图与进度"），elementType 映射有变更：

| 变更 | 旧值 (v0.3.1) | 新值 (v0.4.0) |
|------|-------------|-------------|
| `optimization` 分类 | `optimize`（独立分类） | `roadmap`（路线图与进度） |
| `backlog` 分类 | `todo` | `roadmap` |
| `todo` 分类 | `todo`（独立分类） | `roadmap`（待办清单作为虚拟节点保留在仪表盘） |
| 分类总数 | 9 类 | 8 类 |

**影响**：
- `data/timeline.json` 中 element 的 `category` 字段值会变化（`optimize`、`todo` → `roadmap`）
- 如有外部脚本消费 `category` 字段，请更新匹配逻辑
- 仪表盘筛选栏"分支"按钮已移除，使用"路线图"筛选可覆盖原分支优化条目
- v0.3.x 的 `data/` 目录建议删除后重新 `sandtable build`
