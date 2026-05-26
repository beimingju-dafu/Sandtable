# 沙盘 Sandtable MVP 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建成沙盘 MVP v0.1 — 完整的项目脚手架 + scanner/builder 脚本 + dashboard.html 指挥面板，用沙盘自身项目作为试跑物料

**Architecture:** Scripts + Skills 混合驱动。scanner 遍历 docs/ 生成目录索引 JSON → parser 解析 .md 提取摘要块 → builder 合并为 data/*.json → dashboard.html 纯前端读取渲染。MVP 不涉及 LLM 总结，全部走纯脚本路径。

**Tech Stack:** Node.js (原生，无第三方依赖) · HTML5 + CSS3 + Vanilla JS (ES6) · JSON 中间格式

---

## 文件结构总览

```
sandtable/                            ← 项目根 = D:/AppMaker2026/CC
├── AGENTS.md                         ← T2 创建
├── docs/
│   ├── scaffold.md                   ← T3 创建
│   ├── agents/                       ← T4 创建
│   │   ├── 01-pm-router.md
│   │   ├── 02-architect.md
│   │   ├── 03-coder.md
│   │   ├── 04-tester.md
│   │   └── MODEL_ASSIGNMENT.md
│   ├── plan/                         ← T5 创建
│   │   ├── roadmap.md
│   │   ├── milestones.md
│   │   └── task-board.md
│   ├── conventions/                  ← T7 创建
│   │   ├── terms.md
│   │   ├── anchors.md
│   │   └── abbreviations.md
│   ├── journal/
│   │   └── README.md                 ← T7 创建
│   ├── runbooks/                     ← (空目录，T1)
│   └── skills/                       ← (空目录，T1)
├── skills/                           ← T10 创建
│   ├── scan-docs.md
│   └── build-json.md
├── templates/                        ← T8 创建
│   ├── summary-block.md
│   └── journal-entry.md
├── src/
│   ├── cli/
│   │   └── sandtable.js              ← T11 创建
│   ├── scanner/
│   │   └── scan.js                   ← T9 创建
│   └── builder/
│       └── build.js                  ← T9 创建
├── dashboard/                        ← T12-16 创建
│   ├── dashboard.html
│   ├── css/
│   │   └── dashboard.css
│   └── js/
│       ├── data-loader.js
│       ├── roadmap-renderer.js
│       ├── journal-timeline.js
│       └── conventions-viewer.js
├── data/                             ← T1 创建 + .gitkeep
├── harness/
│   └── summary-hook.md               ← T8 创建
└── README.md                         ← T17 创建
```

---

### Task 1: 创建项目骨架目录结构

**Files:**
- Create: 所有空目录 + `data/.gitkeep`

- [ ] **Step 1: 批量创建所有目录**

```bash
cd D:/AppMaker2026/CC
mkdir -p docs/agents docs/plan docs/specs docs/journal/2026-05 docs/conventions docs/runbooks docs/skills
mkdir -p skills templates
mkdir -p src/cli src/scanner src/builder
mkdir -p dashboard/css dashboard/js
mkdir -p data harness
```

- [ ] **Step 2: 创建 data/.gitkeep 确保 data/ 目录被 git 追踪**

```bash
touch data/.gitkeep
```

- [ ] **Step 3: 验证目录结构**

```bash
ls -R D:/AppMaker2026/CC
```

Expected: 所有目录存在，data/.gitkeep 存在

---

### Task 2: 创建 AGENTS.md — 沙盘协作宪法

**Files:**
- Create: `AGENTS.md`

- [ ] **Step 1: 创建 AGENTS.md**

写入 `D:/AppMaker2026/CC/AGENTS.md`：

```markdown
# AGENTS.md — 沙盘 Sandtable 协作宪法（v1）

适用范围：本仓库所有 AI 协作
最后更新：2026-05-22

> 本文放框架级规则。具体细则见 `docs/agents/`、`docs/specs/`。

---

## 1) 协作基本原则

1. **先对齐再动手**：改动前必须能回答"要解决什么 / 怎么验证 / 不做什么"。
2. **以可用为先**：优先主链路，不做与目标无关的优雅化。
3. **可逆优先**：默认选可回滚的最小步骤。
4. **少费 token**：能用脚本解决的，不上模型硬推。

---

## 2) 任务定级（S / M / L）

- **S**：1–2 个文件的局部修复；直接执行 + 验证。
- **M**：3–5 个文件的功能改动；极简 Plan → 执行。
- **L**：契约改动 / 跨 5+ 文件 / 新增子系统；必须走五阶段流程。

---

## 3) 五阶段协作流程（L 必走）

1. 需求与场景对齐 → 复述目标 + 场景 + 不做清单
2. 高算力规划 → 输出可落盘 Plan
3. Plan 对齐与分工 → 人类逐条确认
4. 多 agent 落地 → 脑/手解耦执行
5. 测试与审批 → 对照验收口径逐条核验

---

## 4) 红线

1. 不动 .env* / 密钥 / 证书
2. 不引入新依赖（优先 Node 原生）
3. 不出范围
4. 连续 3 次失败刹车
5. 禁 git push --force

---

## 5) 角色入口

- `docs/agents/01-pm-router.md` — @PM：定级 / Plan-and-Solve
- `docs/agents/02-architect.md` — @Architect：架构与影响面
- `docs/agents/03-coder.md` — @Coder：代码与回归
- `docs/agents/04-tester.md` — @Tester：测试与验收

---

## 6) 复盘日志

- 写在哪：`docs/journal/YYYY-MM/YYYY-MM-DD-<slug>.md`
- 必含 5 字段：场景 / 卡点 / 尝试 / 解法 / harness 建议
- Review 节奏：月度
```

---

### Task 3: 创建 docs/scaffold.md — 脚手架说明书

**Files:**
- Create: `docs/scaffold.md`

- [ ] **Step 1: 创建脚手架说明书**

写入 `D:/AppMaker2026/CC/docs/scaffold.md`：

```markdown
# 沙盘项目脚手架说明书

> 本文档说明沙盘项目的目录结构和各目录/文件的用途。

## 目录总览

| 目录 | 用途 | 维护方式 |
|------|------|---------|
| `AGENTS.md` | 协作宪法，AI 行为框架规则 | 人工 |
| `docs/agents/` | Agent 角色定义（PM/Architect/Coder/Tester） | 人工 |
| `docs/plan/` | Roadmap 地图源：里程碑、任务板、分工 | 人工 |
| `docs/specs/` | 设计决策记录（YYYY-MM-DD-topic.md） | AI + 人工 |
| `docs/journal/` | 卡点/错误/解法日志（一卡一文） | AI + 人工 |
| `docs/conventions/` | 约定简称对照表 | 人工 + AI 提取 |
| `docs/runbooks/` | 操作手册（部署/回滚等） | 人工 |
| `docs/skills/` | 跨 IDE 可复用流程定义 | 人工 |
| `skills/` | 沙盘工具 skills（AI 调用入口） | 人工 + AI |
| `templates/` | 摘要块/日志模板 | 人工 |
| `src/cli/` | CLI 入口脚本 | 手 agent |
| `src/scanner/` | 目录遍历 + 文件分类 | 手 agent |
| `src/builder/` | JSON 生成器 | 手 agent |
| `dashboard/` | 指挥面板 HTML/CSS/JS | 手 agent |
| `data/` | 结构化 JSON（AI 脚本生成） | AI 脚本 |
| `harness/` | Harness 系统指令片段 | 人工 |

## 数据流

```
人工维护 docs/plan/*.md + docs/conventions/*.md
        ↓
AI 或脚本: src/scanner 扫描 docs/ → 输出扫描结果
        ↓
AI 或脚本: src/builder 生成 data/*.json
        ↓
用户: 打开 dashboard/dashboard.html
        ↓
JS 读取 data/*.json → 渲染 Roadmap 地图 + 瀑布流
```

## 文件命名规律

| 类型 | 命名规则 | 示例 |
|------|---------|------|
| 决策记录 | `YYYY-MM-DD-<topic>.md` | `2026-05-22-sandtable-design.md` |
| Journal | `YYYY-MM-DD-<slug>.md` | `2026-05-22-scanner-bug.md` |
| Agent 角色 | `NN-role-name.md` | `01-pm-router.md` |
| Runbook | `NN-topic.md` | `30-deploy.md` |

## 摘要块格式

每个 .md 文件头部可包含摘要块（供沙盘提取）：

```markdown
<!-- SUMMARY
{
  "type": "decision | journal | milestone | spec",
  "status": "completed | in_progress | pending",
  "tags": ["tag1", "tag2"],
  "related": ["ref1", "ref2"],
  "summary": "一句话摘要"
}
-->
```
```

---

### Task 4: 创建 docs/agents/ 角色定义文件

**Files:**
- Create: `docs/agents/01-pm-router.md`, `docs/agents/02-architect.md`, `docs/agents/03-coder.md`, `docs/agents/04-tester.md`, `docs/agents/MODEL_ASSIGNMENT.md`

- [ ] **Step 1: 创建 01-pm-router.md**

写入 `D:/AppMaker2026/CC/docs/agents/01-pm-router.md`：

```markdown
# @PM — 定级 / Plan-and-Solve

## 职责
- 接收需求，定级 S/M/L
- L 级任务走五阶段流程
- 产出 Plan 文档并维护 `docs/plan/`

## 定级规则
- S：1-2 文件局部修复，无状态变更
- M：3-5 文件功能改动，不改契约
- L：契约变更 / 跨 5+ 文件 / 新增子系统

## 输出物
- 定级结论
- Plan 文档（L 级必出）
- 分工表（脑/手/人）
```

- [ ] **Step 2: 创建 02-architect.md**

写入 `D:/AppMaker2026/CC/docs/agents/02-architect.md`：

```markdown
# @Architect — 架构与影响面

## 职责
- 评估改动对系统的影响范围
- 产出架构方案 spec
- 方案对比（≥ 2 个候选）

## 输出物
- 架构影响面评估
- 候选方案对比表
- 选定方案的 spec 文档
```

- [ ] **Step 3: 创建 03-coder.md**

写入 `D:/AppMaker2026/CC/docs/agents/03-coder.md`：

```markdown
# @Coder — 代码与回归

## 职责
- 按 spec/Plan 实现代码
- 不自行设计，不扩大范围
- 遇阻塞回流脑 agent

## 红线
- 不改 spec / 协议
- 不引入新依赖（除非 spec 显式列出 + 人类授权）
- 不自行 commit/push
```

- [ ] **Step 4: 创建 04-tester.md**

写入 `D:/AppMaker2026/CC/docs/agents/04-tester.md`：

```markdown
# @Tester — 测试与验收

## 职责
- 跑 fixture / 集成 / 手工剧本
- 输出可读测试报告
- 对照验收口径逐条核验

## 输出物
- 测试报告（通过/失败/偏差/阻塞）
- 回归结果
```

- [ ] **Step 5: 创建 MODEL_ASSIGNMENT.md**

写入 `D:/AppMaker2026/CC/docs/agents/MODEL_ASSIGNMENT.md`：

```markdown
# 模型档位与脑/手分工

## 三档定义

| 档位 | 角色 | 模型 | 职责 |
|------|------|------|------|
| 脑 | @PM / @Architect | Opus 4.7 / GPT 5.5 / Gemini 3.1 Pro | 设计/决策/调度 |
| 手 | @Coder | Sonnet 4.6 / Codex / DeepSeek V4 Flash | 按 spec 实现 |
| 测试 | @Tester | 中档位 | 测试与验收 |

## A/B 编排决策

- A（单会话自演）：S/M 任务，同一会话内角色切换
- B（多会话脑/手）：L 任务，脑出启动包 → 手/测试独立会话执行
```

---

### Task 5: 创建 docs/plan/ Roadmap 文件

**Files:**
- Create: `docs/plan/roadmap.md`, `docs/plan/milestones.md`, `docs/plan/task-board.md`

- [ ] **Step 1: 创建 roadmap.md（沙盘自身的路线图）**

写入 `D:/AppMaker2026/CC/docs/plan/roadmap.md`：

```markdown
# 沙盘 Sandtable · 产品 Roadmap

> 最后更新：2026-05-22

## v0.1 MVP — 脚手架 + 核心管线（当前）

**目标**：建成项目骨架 + scanner/builder 脚本 + dashboard.html 渲染

**范围**：
- [ ] 目录结构落盘
- [ ] AGENTS.md + 角色定义
- [ ] scanner 脚本（目录遍历 → 分类）
- [ ] builder 脚本（扫描结果 → JSON）
- [ ] dashboard.html 渲染 Roadmap + 瀑布流

**不做**：
- LLM 总结无摘要块
- .sandtable.json 配置发现
- git hook / CI 集成

## v0.2 — LLM 总结 + 配置发现

**目标**：AI 能总结无摘要块的 .md

## v0.3 — 工具包发布

**目标**：可安装到其他项目的 npm 包
```

- [ ] **Step 2: 创建 milestones.md**

写入 `D:/AppMaker2026/CC/docs/plan/milestones.md`：

```markdown
# 里程碑

| 里程碑 | 版本 | 验收信号 | 状态 |
|--------|------|---------|------|
| M1: 骨架落盘 | v0.1 | 所有目录 + 核心 .md 文件存在 | pending |
| M2: scanner 跑通 | v0.1 | `node src/cli/sandtable.js scan` 输出 JSON | pending |
| M3: builder 跑通 | v0.1 | `data/` 下生成 5 个 JSON 文件 | pending |
| M4: dashboard 渲染 | v0.1 | 浏览器打开 dashboard.html 看到 Roadmap + 瀑布流 | pending |
| M5: 全流程集成 | v0.1 | scan → build → 刷新 dashboard 全链路通 | pending |
```

- [ ] **Step 3: 创建 task-board.md**

写入 `D:/AppMaker2026/CC/docs/plan/task-board.md`：

```markdown
# 任务板

## v0.1 MVP 任务

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T1 | 创建骨架目录 | @Coder | hand | [ ] | - |
| T2 | AGENTS.md | @PM | brain | [ ] | T1 |
| T3 | docs/scaffold.md | @PM | brain | [ ] | T1 |
| T4 | docs/agents/*.md | @PM | brain | [ ] | T1 |
| T5 | docs/plan/*.md | @PM | brain | [ ] | T1 |
| T6 | docs/conventions/*.md | @PM | brain | [ ] | T1 |
| T7 | docs/journal/README.md | @PM | brain | [ ] | T1 |
| T8 | templates/*.md | @PM | brain | [ ] | T1 |
| T9 | src/scanner + builder | @Coder | hand | [ ] | T1 |
| T10 | skills/*.md | @PM | brain | [ ] | T9 |
| T11 | CLI 入口 | @Coder | hand | [ ] | T9 |
| T12-16 | dashboard/* | @Coder | hand | [ ] | T9 |
| T17 | README.md | @PM | brain | [ ] | T12-16 |
| T18 | 全流程验证 | @Tester | test | [ ] | T11, T16 |
```

---

### Task 6: 创建 docs/conventions/ 约定文件

**Files:**
- Create: `docs/conventions/terms.md`, `docs/conventions/anchors.md`, `docs/conventions/abbreviations.md`

- [ ] **Step 1: 创建 terms.md**

写入 `D:/AppMaker2026/CC/docs/conventions/terms.md`：

```markdown
# 术语表

| 术语 | 定义 | 来源 |
|------|------|------|
| 沙盘 (Sandtable) | AI 编程项目的可视化指挥面板工具包 | 本项目 |
| 指挥面板 | dashboard.html，展示 Roadmap + 历史瀑布流 | 本项目 |
| 摘要块 | .md 文件头部的结构化元数据（SUMMARY HTML 注释） | 本项目 |
| Roadmap 地图 | 阶段→里程碑→子任务的树形可视化 | 本项目 |
| 瀑布流 | 按时间倒序排列的项目事件/决策/日志 | 本项目 |
| 脑 agent | 高算力 AI，负责设计/决策/调度 | AGENTS.md |
| 手 agent | 低/中算力 AI，按 spec 机械执行 | AGENTS.md |
| 5 层对齐 | 需求→心智→原则→刚性→规格化 五阶段对齐流程 | AGENTS.md |
| R 编号 | Roadmap 大件任务编号（R1-R12） | 参考项目 |
| OP 编号 | Operation 小件候选池编号 | 参考项目 |
```

- [ ] **Step 2: 创建 anchors.md**

写入 `D:/AppMaker2026/CC/docs/conventions/anchors.md`：

```markdown
# 锚点编号对照表

| 锚点 | 文件 | 说明 |
|------|------|------|
| §1 | docs/specs/2026-05-22-sandtable-design.md | 产品定位 |
| §3 | docs/specs/2026-05-22-sandtable-design.md | 架构方案 |
| §4 | docs/specs/2026-05-22-sandtable-design.md | 项目脚手架 |
| §5 | docs/specs/2026-05-22-sandtable-design.md | 数据 Schema |
| §10 | docs/specs/2026-05-22-sandtable-design.md | MVP 范围 |

> 锚点格式：`§N` 对应文档中的第 N 节。
```

- [ ] **Step 3: 创建 abbreviations.md**

写入 `D:/AppMaker2026/CC/docs/conventions/abbreviations.md`：

```markdown
# 简称对照表

| 简称 | 全称 | 说明 |
|------|------|------|
| MVP | Minimum Viable Product | 最小可行产品 |
| TDD | Test-Driven Development | 测试驱动开发 |
| CI | Continuous Integration | 持续集成 |
| CLI | Command Line Interface | 命令行接口 |
| DRY | Don't Repeat Yourself | 不重复原则 |
| YAGNI | You Ain't Gonna Need It | 不做多余的事 |
```

---

### Task 7: 创建 docs/journal/README.md

**Files:**
- Create: `docs/journal/README.md`

- [ ] **Step 1: 创建 journal README**

写入 `D:/AppMaker2026/CC/docs/journal/README.md`：

```markdown
# Journal 日志规范

## 何时写一条

- 连续失败刹车触发后
- 阶段审批完成后（即使顺利）
- 人类口头标记"AI 行为不对"时
- 单次 session 关闭前

## 写在哪

`docs/journal/YYYY-MM/YYYY-MM-DD-<slug>.md`（一卡一文）

## 必含 5 字段

1. **场景**：任务名 / 定级 / 哪个阶段
2. **卡点或错误**：发生了什么
3. **尝试过的方向**：什么有效、什么无效
4. **最终解法**：commit / PR / 文档链接
5. **harness 改进建议**：规则不清楚？模型档位错？工具缺失？

## Review 节奏

月度，人类主导 + AI 协助汇总，输出 ≤ 3 条 actionable。
```

---

### Task 8: 创建 templates/ 模板文件

**Files:**
- Create: `templates/summary-block.md`, `templates/journal-entry.md`, `harness/summary-hook.md`

- [ ] **Step 1: 创建 summary-block.md（摘要块模板）**

写入 `D:/AppMaker2026/CC/templates/summary-block.md`：

```markdown
# 摘要块模板

每个 .md 文件头部可包含以下 HTML 注释块，供沙盘 scanner 自动提取：

```html
<!-- SUMMARY
{
  "type": "decision | journal | milestone | spec | convention",
  "status": "completed | in_progress | pending | blocked | cancelled",
  "tags": ["tag1", "tag2"],
  "related": ["R1", "docs/specs/xxx.md"],
  "summary": "一句话描述本文档内容和当前状态"
}
-->
```

## 字段说明

| 字段 | 必填 | 说明 |
|------|------|------|
| type | ✅ | 文档类型 |
| status | ✅ | 当前状态 |
| tags | ✅ | 标签列表，用于分类检索 |
| related | ❌ | 关联的 R 编号或文档路径 |
| summary | ✅ | 一句话摘要 |
```

- [ ] **Step 2: 创建 journal-entry.md（日志模板）**

写入 `D:/AppMaker2026/CC/templates/journal-entry.md`：

```markdown
# Journal 条目模板

```markdown
# YYYY-MM-DD · <slug>

## 1) 场景
- 任务名：
- 定级（S/M/L）：
- 阶段：

## 2) 卡点或错误
<!-- 发生了什么 -->

## 3) 尝试过的方向
<!-- 有效/无效 -->

## 4) 最终解法
<!-- commit / PR / 文档 -->

## 5) harness 改进建议
<!-- 规则 / 档位 / 工具 / 文档 -->
```
```

- [ ] **Step 3: 创建 harness/summary-hook.md**

写入 `D:/AppMaker2026/CC/harness/summary-hook.md`：

```markdown
# 摘要块 Harness 预埋指令

将以下指令添加到项目的 Claude Code settings.local.json 的 hooks 中：

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "",
        "command": "echo '本会话如有产出 .md 文档，请在文件头部添加 SUMMARY 摘要块（格式见 templates/summary-block.md）'"
      }
    ]
  }
}
```

> MVP 阶段不自动执行，作为手动参考。
```

---

### Task 9: 创建 scanner + builder 脚本

**Files:**
- Create: `src/scanner/scan.js`, `src/builder/build.js`

- [ ] **Step 1: 创建 scanner — 通用模式匹配分类（不依赖目录结构）**

写入 `D:/AppMaker2026/CC/src/scanner/scan.js`：

```javascript
#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

// ---- File Naming Pattern Matchers ----
// Each returns { category, type } or null if no match

const PATTERNS = [
  // Decisions: 2026-05-22-timer-v1.0-mvp.md
  {
    name: 'decision',
    test: (filename) => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(filename),
    categorize: () => ({ category: 'spec', type: 'decision' }),
  },
  // Agents: 01-pm-router.md, 02-architect.md
  {
    name: 'agent',
    test: (filename) => /^\d{2}-.+\.md$/.test(filename),
    categorize: () => ({ category: 'agent', type: 'agent' }),
  },
  // Runbooks: 30-deploy.md, 90-rollback.md
  {
    name: 'runbook',
    test: (filename) => /^\d{2}-[a-z]+(-[a-z]+)*\.md$/.test(filename),
    categorize: () => ({ category: 'runbook', type: 'runbook' }),
  },
  // Prompts: SUPERVISOR.md, PLAN_MASTER.md, STOP_TIMER_ANOMALY_FOLLOWUP.md
  {
    name: 'prompt',
    test: (filename) => /^[A-Z][A-Z_]+\.md$/.test(filename),
    categorize: () => ({ category: 'spec', type: 'prompt' }),
  },
  // Templates: _template.md
  {
    name: 'template',
    test: (filename) => filename.startsWith('_') && filename.endsWith('.md'),
    categorize: () => ({ category: 'meta', type: 'template' }),
  },
  // Intents / specs: timer.md, record.md, add_task.md
  {
    name: 'intent',
    test: (filename) => /^[a-z][a-z_]+\.md$/.test(filename),
    categorize: () => ({ category: 'spec', type: 'intent' }),
  },
];

// ---- Content-based refinements ----

/**
 * Refine category/type based on content signals when filename pattern is ambiguous.
 * Scans the first 500 chars for key patterns.
 */
function refineByContent(content, current) {
  // Check for SUMMARY block type field (strongest signal)
  const summaryMatch = content.match(/<!--\s*SUMMARY\s*([\s\S]*?)\s*-->/);
  if (summaryMatch) {
    try {
      const s = JSON.parse(summaryMatch[1]);
      if (s.type) {
        return { category: mapTypeToCategory(s.type), type: s.type };
      }
    } catch { /* ignore parse errors */ }
  }

  // Check first heading for role markers
  const h1Match = content.match(/^#\s+(.+)$/m);
  if (h1Match) {
    const h1 = h1Match[1];
    if (/@(PM|Architect|Coder|Tester|CloudOps|PromptAuthor)/.test(h1)) {
      return { category: 'agent', type: 'agent' };
    }
    if (/\bR\d+\b/.test(h1) && /\b(roadmap|实施|计划|Plan)\b/i.test(h1)) {
      return { category: 'plan', type: 'roadmap' };
    }
    if (/\bR\d+\b/.test(h1) && /\b(OP-\d+|spec|重构)\b/i.test(h1)) {
      return { category: 'spec', type: 'refactor' };
    }
  }

  // Check for journal 5-field structure
  const has5Fields =
    /场景|卡点|错误/.test(content.substring(0, 500)) &&
    /尝试/.test(content.substring(0, 500)) &&
    /解法/.test(content.substring(0, 500)) &&
    /harness.*建议/.test(content.substring(0, 500));
  if (has5Fields) {
    return { category: 'journal', type: 'journal' };
  }

  return current;
}

function mapTypeToCategory(type) {
  const map = {
    decision: 'spec', milestone: 'plan', journal: 'journal',
    spec: 'spec', convention: 'convention', agent: 'agent',
    roadmap: 'plan', refactor: 'spec',
  };
  return map[type] || 'docs';
}

// ---- Config Loader ----

/**
 * Load .sandtable.json if present, providing path→category overrides.
 */
function loadConfig(projectRoot) {
  const configPath = path.join(projectRoot, '.sandtable.json');
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch { /* ignore */ }
  }
  return null;
}

// ---- Core Functions ----

function walkMd(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMd(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

function extractSummary(content) {
  const match = content.match(/<!--\s*SUMMARY\s*([\s\S]*?)\s*-->/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function categorizeByPattern(filename) {
  for (const pattern of PATTERNS) {
    if (pattern.test(filename)) {
      return pattern.categorize();
    }
  }
  return { category: 'docs', type: 'unknown' };
}

function categorize(filePath, projectRoot, config) {
  const relative = path.relative(projectRoot, filePath).replace(/\\/g, '/');
  const filename = path.basename(filePath);

  // 1. Check .sandtable.json path overrides first
  if (config && config.paths) {
    for (const [cat, cfgPath] of Object.entries(config.paths)) {
      const normalizedCfg = cfgPath.replace(/\\/g, '/');
      if (relative.startsWith(normalizedCfg) || relative === normalizedCfg) {
        return { relative, category: cat, type: cat };
      }
    }
  }

  // 2. Match by filename pattern (primary: naming convention)
  const patternResult = categorizeByPattern(filename);

  return { relative, category: patternResult.category, type: patternResult.type };
}

function scan(projectRoot) {
  const config = loadConfig(projectRoot);

  // Walk entire project for .md files (not just docs/)
  const mdFiles = walkMd(projectRoot);

  const files = mdFiles.map(f => {
    const relative = path.relative(projectRoot, f).replace(/\\/g, '/');
    const filename = path.basename(f);
    const stat = fs.statSync(f);
    const content = fs.readFileSync(f, 'utf-8');
    const summary = extractSummary(content);

    // Category from naming pattern first
    let { category, type } = categorizeByPattern(filename);

    // Then refine by content
    const refined = refineByContent(content, { category, type });
    category = refined.category;
    type = refined.type;

    // Override with SUMMARY block type if present
    if (summary && summary.type) {
      type = summary.type;
      category = mapTypeToCategory(summary.type);
    }

    // .sandtable.json paths override everything
    if (config && config.paths) {
      for (const [cat, cfgPath] of Object.entries(config.paths)) {
        const normalizedCfg = cfgPath.replace(/\\/g, '/');
        if (relative.startsWith(normalizedCfg) || relative === normalizedCfg) {
          category = cat;
          break;
        }
      }
    }

    const titleMatch = content.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1] : filename.replace(/\.md$/, '');

    return {
      path: relative,
      category,
      type,
      title,
      size: stat.size,
      modified: stat.mtime.toISOString(),
      hasSummary: summary !== null,
      summary: summary || null,
    };
  });

  return {
    scannedAt: new Date().toISOString(),
    projectRoot,
    totalFiles: files.length,
    filesWithSummary: files.filter(f => f.hasSummary).length,
    categories: [...new Set(files.map(f => f.category))],
    files,
  };
}

module.exports = { scan, walkMd, categorizeByPattern, refineByContent, extractSummary, loadConfig };

if (require.main === module) {
  const root = process.argv[2] || process.cwd();
  const result = scan(root);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
```

- [ ] **Step 2: 验证 scanner 可以运行**

```bash
node D:/AppMaker2026/CC/src/scanner/scan.js D:/AppMaker2026/CC
```

Expected: 输出 JSON，包含 `scannedAt`、`totalFiles`、`files` 数组

- [ ] **Step 3: 创建 builder — 泛型分类聚合（不依赖具体文件路径）**

写入 `D:/AppMaker2026/CC/src/builder/build.js`：

```javascript
#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { scan } = require('../scanner/scan');

/**
 * Parse markdown tables from file content.
 * Returns array of objects keyed by header row.
 */
function parseMarkdownTables(content) {
  const results = [];
  const lines = content.split('\n');
  let header = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^\|.+\|$/.test(line) && !/^\|[-| ]+\|$/.test(line)) {
      if (!header) {
        header = line.split('|').map(c => c.trim()).filter(Boolean);
      } else {
        const cols = line.split('|').map(c => c.trim()).filter(Boolean);
        if (cols.length >= 2) {
          const row = {};
          header.forEach((h, idx) => { row[h] = cols[idx] || ''; });
          results.push(row);
        }
      }
    } else if (!/^\|[-| ]+\|$/.test(line)) {
      header = null;
    }
  }
  return results;
}

/**
 * Build phases from files categorized as 'plan' or with type 'roadmap'/'milestone'.
 * Groups by SUMMARY block, falls back to extracting markdown tables.
 */
function buildRoadmap(files, projectRoot) {
  const planFiles = files.filter(f =>
    f.category === 'plan' || f.type === 'roadmap' || f.type === 'milestone'
  );

  // Try to build phases from milestone-type files with SUMMARY blocks
  const milestoneFiles = planFiles.filter(f =>
    f.type === 'milestone' || (f.summary && f.summary.type === 'milestone')
  );

  const phases = [];
  if (milestoneFiles.length > 0) {
    const phaseMap = new Map();
    for (const mf of milestoneFiles) {
      const phaseName = mf.summary ? (mf.summary.summary || mf.title) : mf.title;
      if (!phaseMap.has(phaseName)) {
        phaseMap.set(phaseName, {
          id: 'phase-' + (phaseMap.size + 1),
          name: phaseName,
          status: mf.summary ? mf.summary.status : 'pending',
          order: phaseMap.size + 1,
          milestones: [],
        });
      }
      phaseMap.get(phaseName).milestones.push({
        id: mf.title.replace(/^#\s*/, '').substring(0, 30),
        name: mf.title,
        status: mf.summary ? mf.summary.status : 'pending',
        owner: mf.summary && mf.summary.tags ? mf.summary.tags.join(', ') : '',
        subtasks: [],
      });
    }
    phases.push(...phaseMap.values());
  }

  // If no milestone files, create a default phase from all plan-category files
  if (phases.length === 0 && planFiles.length > 0) {
    const tasks = planFiles
      .filter(f => f.summary)
      .map(f => ({
        id: f.path,
        name: f.summary.summary,
        status: f.summary.status,
        type: f.summary.type || f.type,
      }));
    phases.push({
      id: 'phase-default',
      name: '当前阶段',
      status: 'in_progress',
      order: 1,
      milestones: [{
        id: 'current',
        name: '进行中',
        status: 'in_progress',
        owner: '',
        subtasks: tasks,
      }],
    });
  }

  // Generate brief from recent summaries
  const recentSummaries = files
    .filter(f => f.summary && f.summary.summary)
    .sort((a, b) => new Date(b.modified) - new Date(a.modified))
    .slice(0, 10);

  const brief = recentSummaries.length > 0
    ? recentSummaries.map(f => f.summary.summary).join('；')
    : '项目初始化中，尚未有摘要块数据。运行 `node src/cli/sandtable.js build` 来更新。';

  return {
    project: path.basename(projectRoot),
    updated: new Date().toISOString(),
    brief: brief.substring(0, 200),
    phases,
  };
}

/**
 * Build timeline events from ALL files with summaries or dates in filenames.
 * No category filter — any .md with a SUMMARY block contributes to the timeline.
 */
function buildJournalIndex(files, projectRoot) {
  // Include files that have a SUMMARY block, OR have date-prefixed filenames
  const eventFiles = files.filter(f => {
    if (f.summary) return true;
    const dateMatch = f.path.match(/(\d{4}-\d{2}-\d{2})/);
    return dateMatch !== null;
  });

  const events = eventFiles
    .sort((a, b) => new Date(b.modified) - new Date(a.modified))
    .map(f => {
      // Extract date from filename if available, else use modified time
      const dateMatch = f.path.match(/(\d{4}-\d{2}-\d{2})/);
      const date = dateMatch ? dateMatch[1] : f.modified.substring(0, 10);

      return {
        date,
        type: f.summary ? f.summary.type : f.type,
        title: f.title,
        source: f.path,
        tags: f.summary ? (f.summary.tags || []) : [],
        summary: f.summary ? (f.summary.summary || '') : '',
        status: f.summary ? (f.summary.status || 'unknown') : 'unknown',
        related: f.summary ? (f.summary.related || []) : [],
      };
    });

  return { events };
}

/**
 * Build conventions from files categorized as 'convention'.
 * Parses markdown tables generically — first 2 columns become short/full or term/def.
 */
function buildConventions(files, projectRoot) {
  const abbreviations = [];
  const terms = [];

  const conventionFiles = files.filter(f => f.category === 'convention');
  for (const cf of conventionFiles) {
    const filePath = path.join(projectRoot, cf.path);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf-8');
    const rows = parseMarkdownTables(content);

    for (const row of rows) {
      const keys = Object.keys(row);
      if (keys.length < 2) continue;
      const col1 = row[keys[0]];
      const col2 = row[keys[1]];

      // Heuristic: if col1 looks like an abbreviation (short, no spaces, uppercase) → abbreviations
      if (/^[A-Z0-9][A-Za-z0-9.-]*$/.test(col1) && col1.length < 20) {
        abbreviations.push({ short: col1, full: col2 });
      } else {
        terms.push({ term: col1, def: col2 });
      }
    }
  }

  return { abbreviations, terms };
}

/**
 * Build agent roles from files categorized as 'agent'.
 * Detects @Role markers in titles.
 */
function buildAgents(files, projectRoot) {
  const agentFiles = files.filter(f => f.category === 'agent');
  if (agentFiles.length === 0) {
    return { roles: [] };
  }

  const roles = agentFiles.map(f => {
    // Extract @Role from title or filename
    const roleMatch = f.title.match(/@(\w+)/) || f.path.match(/@(\w+)/);
    const name = roleMatch ? `@${roleMatch[1]}` : f.title;

    // Infer model tier from content keywords
    const filePath = path.join(projectRoot, f.path);
    let modelTier = 'unknown';
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8').substring(0, 500);
      if (/脑|brain|高算力/.test(content)) modelTier = 'brain';
      else if (/手|hand|coder|实现/.test(content)) modelTier = 'hand';
      else if (/测试|test|验收/.test(content)) modelTier = 'test';
    }

    return {
      name,
      file: f.path,
      responsibility: f.summary ? f.summary.summary : '',
      modelTier,
      tasks: f.summary ? (f.summary.related || []) : [],
    };
  });

  return { roles };
}

function build(projectRoot) {
  const scanResult = scan(projectRoot);
  const { files } = scanResult;

  const roadmap = buildRoadmap(files, projectRoot);
  const journalIndex = buildJournalIndex(files, projectRoot);
  const conventions = buildConventions(files, projectRoot);
  const agents = buildAgents(files, projectRoot);
  const brief = {
    updated: new Date().toISOString(),
    text: roadmap.brief,
  };

  const dataDir = path.join(projectRoot, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  fs.writeFileSync(path.join(dataDir, 'roadmap.json'), JSON.stringify(roadmap, null, 2));
  fs.writeFileSync(path.join(dataDir, 'journal-index.json'), JSON.stringify(journalIndex, null, 2));
  fs.writeFileSync(path.join(dataDir, 'conventions.json'), JSON.stringify(conventions, null, 2));
  fs.writeFileSync(path.join(dataDir, 'agents.json'), JSON.stringify(agents, null, 2));
  fs.writeFileSync(path.join(dataDir, 'brief.json'), JSON.stringify(brief, null, 2));

  return {
    builtAt: new Date().toISOString(),
    outputs: [
      'data/roadmap.json',
      'data/journal-index.json',
      'data/conventions.json',
      'data/agents.json',
      'data/brief.json',
    ],
    stats: {
      totalFiles: files.length,
      filesWithSummary: files.filter(f => f.hasSummary).length,
      roadmapPhases: roadmap.phases.length,
      journalEvents: journalIndex.events.length,
      conventions: conventions.abbreviations.length + conventions.terms.length,
      agents: agents.roles.length,
    },
  };
}

module.exports = { build, buildRoadmap, buildJournalIndex, buildConventions, buildAgents };

// CLI: node src/builder/build.js <projectRoot>
if (require.main === module) {
  const root = process.argv[2] || process.cwd();
  const result = build(root);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
```

- [ ] **Step 4: 验证 builder 可以运行**

```bash
node D:/AppMaker2026/CC/src/builder/build.js D:/AppMaker2026/CC
```

Expected: 输出 JSON 含 `builtAt`、`outputs`、`stats`，`data/` 下生成 5 个 JSON 文件

- [ ] **Step 5: 检查生成的 JSON 文件内容**

```bash
ls -la D:/AppMaker2026/CC/data/
cat D:/AppMaker2026/CC/data/brief.json
```

Expected: 5 个 JSON 文件存在，内容为有效 JSON

---

### Task 10: 创建 skills/ — AI 调用入口

**Files:**
- Create: `skills/scan-docs.md`, `skills/build-json.md`

- [ ] **Step 1: 创建 scan-docs.md**

写入 `D:/AppMaker2026/CC/skills/scan-docs.md`：

```markdown
# scan-docs — 扫描项目文档目录

## 用途
遍历项目的 `docs/` 目录，识别所有 .md 文件，按类别归类，提取摘要块。

## 调用方式
在 Claude Code 对话中说：
- `/sandtable scan` — 扫描并输出结果到终端
- 或直接让 AI 运行：`node src/scanner/scan.js`

## 执行
```bash
node src/scanner/scan.js
```

## 输出
JSON 格式的扫描结果，包含：
- `scannedAt`: 扫描时间
- `totalFiles`: 文件总数
- `files[]`: 每个文件的 path / category / type / title / hasSummary / summary

## 下一步
运行 `build-json` skill 将扫描结果转为 data/*.json
```

- [ ] **Step 2: 创建 build-json.md**

写入 `D:/AppMaker2026/CC/skills/build-json.md`：

```markdown
# build-json — 生成 data/*.json

## 用途
读取扫描结果，生成 dashboard.html 所需的 5 个 JSON 数据文件。

## 调用方式
在 Claude Code 对话中说：
- `/sandtable build` — 扫描 + 生成 JSON
- 或直接让 AI 运行：`node src/builder/build.js`

## 执行
```bash
node src/builder/build.js
```

## 输出
在 `data/` 目录下生成：
- `roadmap.json` — Roadmap 地图数据
- `journal-index.json` — 瀑布流时间线
- `conventions.json` — 约定简称对照
- `agents.json` — 角色分工
- `brief.json` — 200 字简报

## 刷新
生成 JSON 后，刷新 dashboard/dashboard.html 即可看到最新数据。
```

---

### Task 11: 创建 CLI 入口脚本

**Files:**
- Create: `src/cli/sandtable.js`

- [ ] **Step 1: 创建 CLI 统一入口**

写入 `D:/AppMaker2026/CC/src/cli/sandtable.js`：

```javascript
#!/usr/bin/env node
'use strict';

const { scan } = require('../scanner/scan');
const { build } = require('../builder/build');

const command = process.argv[2] || 'help';
const root = process.argv[3] || process.cwd();

switch (command) {
  case 'scan':
    console.log(JSON.stringify(scan(root), null, 2));
    break;
  case 'build':
    console.log(JSON.stringify(build(root), null, 2));
    break;
  case 'help':
  default:
    console.log(`sandtable — AI 编程项目可视化指挥面板

用法:
  node src/cli/sandtable.js scan  [projectRoot]    扫描文档目录
  node src/cli/sandtable.js build [projectRoot]    生成 data/*.json
  node src/cli/sandtable.js help                   显示帮助
`);
    break;
}
```

- [ ] **Step 2: 验证 CLI**

```bash
node D:/AppMaker2026/CC/src/cli/sandtable.js help
node D:/AppMaker2026/CC/src/cli/sandtable.js scan D:/AppMaker2026/CC
node D:/AppMaker2026/CC/src/cli/sandtable.js build D:/AppMaker2026/CC
```

Expected: help 输出帮助信息；scan 输出 JSON；build 输出构建统计

---

### Task 12: 创建 dashboard.html 入口文件

**Files:**
- Create: `dashboard/dashboard.html`

- [ ] **Step 1: 创建 HTML 结构**

写入 `D:/AppMaker2026/CC/dashboard/dashboard.html`：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🏖️ 沙盘 · Sandtable</title>
  <link rel="stylesheet" href="css/dashboard.css">
</head>
<body>

  <!-- Header -->
  <header id="header">
    <div class="header-left">
      <h1>🏖️ 沙盘 · Sandtable</h1>
      <span id="version" class="badge">v0.1 MVP</span>
    </div>
    <div class="header-right">
      <span id="update-time">加载中...</span>
      <span id="status-light" class="status-dot"></span>
    </div>
  </header>

  <!-- Brief Bar -->
  <div id="brief-bar">
    <strong>📋 200 字简报</strong>
    <p id="brief-text">加载中...</p>
  </div>

  <!-- Main Content -->
  <main id="main-content">
    <section id="roadmap-panel">
      <div class="panel-header">
        <h2>🗺️ Roadmap 地图</h2>
        <span id="progress-badge" class="badge">加载中...</span>
      </div>
      <div id="roadmap-container"></div>
    </section>

    <section id="timeline-panel">
      <div class="panel-header">
        <h2>📜 历史瀑布流</h2>
      </div>
      <div id="timeline-container"></div>
    </section>
  </main>

  <!-- Footer / Conventions -->
  <footer id="footer">
    <span>约定简称：</span>
    <span id="conventions-bar">加载中...</span>
    <span class="hint">悬停查看全称</span>
  </footer>

  <script src="js/data-loader.js"></script>
  <script src="js/roadmap-renderer.js"></script>
  <script src="js/journal-timeline.js"></script>
  <script src="js/conventions-viewer.js"></script>
  <script>
    (async function init() {
      try {
        const data = await loadAllData();
        renderRoadmap(data.roadmap);
        renderTimeline(data.journalIndex);
        renderConventions(data.conventions);
        updateHeader(data.roadmap, data.brief);
      } catch (err) {
        document.getElementById('brief-text').textContent = '❌ 加载失败：' + err.message;
        console.error(err);
      }
    })();
  </script>
</body>
</html>
```

---

### Task 13: 创建 dashboard.css

**Files:**
- Create: `dashboard/css/dashboard.css`

- [ ] **Step 1: 创建样式表**

写入 `D:/AppMaker2026/CC/dashboard/css/dashboard.css`：

```css
/* Sandtable Dashboard Styles */
:root {
  --bg: #f8f9fa;
  --header-bg: #1a1a2e;
  --brief-bg: linear-gradient(135deg, #16213e, #0f3460);
  --card-bg: #ffffff;
  --border: #e0e0e0;
  --text: #333333;
  --text-light: #666666;
  --text-muted: #999999;
  --accent: #4EC9B0;
  --completed: #2e7d32;
  --in-progress: #e65100;
  --pending: #999999;
  --blocked: #c62828;
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
}

/* Header */
#header {
  background: var(--header-bg);
  color: #fff;
  padding: 12px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
#header h1 { font-size: 18px; font-weight: 600; }
.header-right { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.badge {
  background: rgba(255,255,255,0.15);
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 11px;
}
.status-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--accent);
  display: inline-block;
}

/* Brief Bar */
#brief-bar {
  background: var(--brief-bg);
  color: #e0e0e0;
  padding: 14px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}
#brief-bar strong { color: var(--accent); font-size: 13px; display: block; margin-bottom: 4px; }
#brief-text { font-size: 13px; line-height: 1.6; }

/* Main */
#main-content {
  display: flex;
  height: calc(100vh - 200px);
}
#roadmap-panel {
  width: 55%;
  border-right: 1px solid var(--border);
  overflow-y: auto;
  padding: 20px;
}
#timeline-panel {
  width: 45%;
  overflow-y: auto;
  padding: 20px;
}

/* Panel Header */
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.panel-header h2 { font-size: 16px; }

/* Phase Card */
.phase-card {
  border: 1px solid var(--border);
  border-radius: 8px;
  margin-bottom: 12px;
  overflow: hidden;
}
.phase-header {
  padding: 10px 14px;
  font-weight: 600;
  font-size: 13px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.phase-header.in-progress { background: #fff3e0; color: var(--in-progress); }
.phase-header.completed  { background: #e8f5e9; color: var(--completed); }
.phase-header.pending    { background: #f5f5f5; color: var(--pending); }
.phase-header.blocked    { background: #ffebee; color: var(--blocked); }
.phase-body { padding: 8px 14px; }

/* Milestone Item */
.milestone-item {
  padding: 5px 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  border-bottom: 1px solid #f5f5f5;
}
.milestone-item:last-child { border-bottom: none; }
.milestone-status {
  font-size: 14px;
  width: 20px;
  text-align: center;
}
.milestone-owner {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-muted);
}

/* Timeline */
.timeline {
  border-left: 2px solid var(--accent);
  padding-left: 16px;
  margin-left: 8px;
}
.timeline-event {
  margin-bottom: 16px;
}
.timeline-date {
  font-size: 11px;
  color: var(--accent);
  margin-bottom: 2px;
  font-weight: 600;
}
.timeline-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 2px;
}
.timeline-status {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
}
.timeline-status.completed { background: #e8f5e9; color: var(--completed); }
.timeline-status.in_progress { background: #fff3e0; color: var(--in-progress); }
.timeline-status.pending { background: #f5f5f5; color: var(--pending); }
.timeline-summary { font-size: 12px; color: var(--text-light); line-height: 1.5; }
.timeline-tags { font-size: 10px; color: var(--text-muted); margin-top: 2px; }

/* Footer */
#footer {
  background: #fafafa;
  border-top: 1px solid var(--border);
  padding: 10px 24px;
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 8px;
}
#conventions-bar { display: flex; gap: 12px; }
.convention-tag {
  color: var(--accent);
  cursor: help;
  font-weight: 500;
}
.convention-tag:hover { text-decoration: underline; }
.hint { font-size: 10px; color: #bbb; }

/* Loading / Error */
.loading { color: var(--text-muted); font-style: italic; padding: 20px; }
.error { color: var(--blocked); padding: 20px; }

/* Empty State */
.empty-state {
  text-align: center;
  padding: 48px 20px;
  color: var(--text-muted);
}
.empty-state h3 { font-size: 18px; margin-bottom: 8px; }
.empty-state p { font-size: 13px; max-width: 400px; margin: 0 auto; line-height: 1.6; }
```

---

### Task 14: 创建 data-loader.js

**Files:**
- Create: `dashboard/js/data-loader.js`

- [ ] **Step 1: 创建数据加载模块**

写入 `D:/AppMaker2026/CC/dashboard/js/data-loader.js`：

```javascript
/**
 * Load all JSON data files from ../data/
 * @returns {Promise<{roadmap: object, journalIndex: object, conventions: object, agents: object, brief: object}>}
 */
async function loadAllData() {
  const paths = {
    roadmap: '../data/roadmap.json',
    journalIndex: '../data/journal-index.json',
    conventions: '../data/conventions.json',
    agents: '../data/agents.json',
    brief: '../data/brief.json',
  };

  const results = {};
  for (const [key, url] of Object.entries(paths)) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      results[key] = await resp.json();
    } catch (err) {
      console.warn(`Failed to load ${url}:`, err.message);
      results[key] = getDefault(key);
    }
  }
  return results;
}

function getDefault(key) {
  const defaults = {
    roadmap: {
      project: 'Unknown',
      updated: new Date().toISOString(),
      brief: '未找到 roadmap.json。运行 npx sandtable build 生成。',
      phases: [],
    },
    journalIndex: { events: [] },
    conventions: { abbreviations: [], terms: [] },
    agents: { roles: [] },
    brief: { updated: new Date().toISOString(), text: '未找到 brief.json。运行 npx sandtable build 生成。' },
  };
  return defaults[key] || {};
}

function updateHeader(roadmap, brief) {
  document.getElementById('update-time').textContent =
    '更新于 ' + new Date(roadmap.updated).toLocaleString('zh-CN');
  document.getElementById('brief-text').textContent = brief.text || roadmap.brief || '暂无简报';
}

const STATUS_ICONS = {
  completed: '✅',
  in_progress: '⏳',
  pending: '⬜',
  blocked: '🚫',
  cancelled: '❌',
};

function statusIcon(status) {
  return STATUS_ICONS[status] || '⬜';
}
```

---

### Task 15: 创建 roadmap-renderer.js

**Files:**
- Create: `dashboard/js/roadmap-renderer.js`

- [ ] **Step 1: 创建 Roadmap 渲染模块**

写入 `D:/AppMaker2026/CC/dashboard/js/roadmap-renderer.js`：

```javascript
function renderRoadmap(roadmap) {
  const container = document.getElementById('roadmap-container');

  if (!roadmap.phases || roadmap.phases.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>暂无 Roadmap 数据</h3>
        <p>请在 docs/plan/ 下创建 roadmap.md、milestones.md、task-board.md，
        然后运行 <code>npx sandtable build</code> 生成数据。</p>
      </div>`;
    updateProgressBadge(roadmap);
    return;
  }

  let html = '';
  for (const phase of roadmap.phases) {
    html += `
      <div class="phase-card">
        <div class="phase-header ${phase.status}">
          <span>${statusIcon(phase.status)} ${phase.name}</span>
          <span>${phase.status}</span>
        </div>
        <div class="phase-body">`;

    for (const ms of (phase.milestones || [])) {
      html += `
          <div style="padding:4px 0; font-weight:600; font-size:13px;">
            ${statusIcon(ms.status)} ${ms.id} · ${ms.name}
            <span class="milestone-owner">${ms.owner || ''}</span>
          </div>`;

      for (const st of (ms.subtasks || [])) {
        html += `
          <div class="milestone-item">
            <span class="milestone-status">${statusIcon(st.status)}</span>
            <span>${st.name}</span>
            <span class="milestone-owner">${st.type || ''}</span>
          </div>`;
      }
    }

    html += `</div></div>`;
  }

  container.innerHTML = html;
  updateProgressBadge(roadmap);
}

function updateProgressBadge(roadmap) {
  const badge = document.getElementById('progress-badge');
  let completed = 0;
  let total = 0;
  for (const phase of roadmap.phases) {
    for (const ms of (phase.milestones || [])) {
      total++;
      if (ms.status === 'completed') completed++;
      for (const st of (ms.subtasks || [])) {
        total++;
        if (st.status === 'completed') completed++;
      }
    }
  }
  if (total > 0) {
    badge.textContent = `${completed}/${total} 完成`;
    badge.style.background = completed === total ? '#e8f5e9' : '#fff3e0';
    badge.style.color = completed === total ? '#2e7d32' : '#e65100';
  } else {
    badge.textContent = '无任务';
    badge.style.background = '#f5f5f5';
    badge.style.color = '#999';
  }
}
```

---

### Task 16: 创建 journal-timeline.js + conventions-viewer.js

**Files:**
- Create: `dashboard/js/journal-timeline.js`, `dashboard/js/conventions-viewer.js`

- [ ] **Step 1: 创建瀑布流渲染模块**

写入 `D:/AppMaker2026/CC/dashboard/js/journal-timeline.js`：

```javascript
function renderTimeline(journalIndex) {
  const container = document.getElementById('timeline-container');

  if (!journalIndex.events || journalIndex.events.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>暂无历史记录</h3>
        <p>当 docs/ 下的 .md 文件包含 SUMMARY 摘要块，且运行 build 后，
        这里会显示按时间排序的项目事件瀑布流。</p>
      </div>`;
    return;
  }

  let html = '<div class="timeline">';
  for (const event of journalIndex.events) {
    html += `
      <div class="timeline-event">
        <div class="timeline-date">${event.date}</div>
        <div class="timeline-title">
          ${event.title}
          <span class="timeline-status ${event.status}">${event.status}</span>
        </div>
        <div class="timeline-summary">${event.summary || ''}</div>
        ${event.tags.length > 0 ? `<div class="timeline-tags">tags: ${event.tags.join(' ')}</div>` : ''}
      </div>`;
  }
  html += '</div>';
  container.innerHTML = html;
}
```

- [ ] **Step 2: 创建约定简称渲染模块**

写入 `D:/AppMaker2026/CC/dashboard/js/conventions-viewer.js`：

```javascript
function renderConventions(conventions) {
  const container = document.getElementById('conventions-bar');

  const items = (conventions.abbreviations || []).slice(0, 8);
  if (items.length === 0) {
    container.innerHTML = '<span style="color:#999;">暂无约定数据</span>';
    return;
  }

  container.innerHTML = items
    .map(item =>
      `<span class="convention-tag" title="${escapeHtml(item.full || '')}">${escapeHtml(item.short)}</span>`
    )
    .join(' · ');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
```

---

### Task 17: 创建 README.md

**Files:**
- Create: `README.md`

- [ ] **Step 1: 创建项目说明**

写入 `D:/AppMaker2026/CC/README.md`：

```markdown
# 沙盘 Sandtable

AI 编程项目的可视化指挥面板工具包。

## 一句话

帮你在 AI coding 时，实时看到项目 roadmap、进度、日志、约定简称对照——
打开 `dashboard/dashboard.html`，刷新即看。

## 安装

1. 将 `sandtable/` 目录放入项目根目录
2. （可选）将 `harness/summary-hook.md` 中的 hook 配置加入 `.claude/settings.local.json`

## 使用

```bash
# 扫描文档目录
node src/cli/sandtable.js scan

# 生成 data/*.json
node src/cli/sandtable.js build

# 打开指挥面板
# 浏览器打开 dashboard/dashboard.html
```

## 让 AI 帮你

在 Claude Code 对话中：
- `/sandtable scan` — AI 扫描项目文档
- `/sandtable build` — AI 生成 JSON 数据

## 项目结构

见 `docs/scaffold.md`。

## 版本

v0.1 MVP — 脚手架 + scanner/builder + dashboard 渲染
```

- [ ] **Step 2: 验证 README 可读**

```bash
head -5 D:/AppMaker2026/CC/README.md
```

---

### Task 18: 全流程集成验证

**Files:** 无新增

- [ ] **Step 1: 运行完整管线**

```bash
cd D:/AppMaker2026/CC
node src/cli/sandtable.js build
```

Expected: 输出构建统计，`data/` 下生成 5 个 JSON

- [ ] **Step 2: 验证 JSON 内容**

```bash
node -e "
const fs = require('fs');
['roadmap','journal-index','conventions','agents','brief'].forEach(f => {
  const data = JSON.parse(fs.readFileSync('D:/AppMaker2026/CC/data/' + f + '.json','utf-8'));
  console.log(f + '.json:', Object.keys(data).join(', '));
});
"
```

Expected: 每个 JSON 都成功解析并输出 key 列表

- [ ] **Step 3: 验证 dashboard.html 加载**

在浏览器打开 `D:/AppMaker2026/CC/dashboard/dashboard.html`

Expected: 看到 Header + 简报 + Roadmap 面板 + 瀑布流面板 + Footer 约定栏。没有报错。

- [ ] **Step 4: 添加 SUMMARY 块到现有 spec 文件，重新 build 验证**

编辑 `D:/AppMaker2026/CC/docs/specs/2026-05-22-sandtable-design.md`，在文件头部添加：

```markdown
<!-- SUMMARY
{
  "type": "spec",
  "status": "completed",
  "tags": ["sandtable", "design", "MVP"],
  "related": ["docs/specs/2026-05-22-sandtable-design.md"],
  "summary": "沙盘产品设计文档 v1.0，架构方案 B（Scripts+Skills 混合驱动），已完成需求对齐"
}
-->
```

然后重新运行 build：

```bash
node D:/AppMaker2026/CC/src/cli/sandtable.js build D:/AppMaker2026/CC
```

刷新 dashboard.html，验证瀑布流中出现该条记录。

---

## 完成标准

全部 18 个 Task 通过后，沙盘 MVP 满足以下验收条件：

1. 完整的脚手架目录结构落盘（见 §文件结构总览）
2. `node src/cli/sandtable.js scan` 输出扫描 JSON
3. `node src/cli/sandtable.js build` 生成 5 个 data/*.json
4. 浏览器打开 `dashboard/dashboard.html` 渲染 Roadmap + 瀑布流 + 约定栏
5. 添加 SUMMARY 摘要块后 rebuild，dashboard 能展示新数据
