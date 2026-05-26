<!-- SUMMARY
{
  "type": "spec",
  "status": "completed",
  "tags": ["sandtable", "design", "MVP"],
  "related": ["docs/specs/2026-05-22-sandtable-design.md"],
  "summary": "沙盘产品设计文档 v1.0，架构方案 B（Scripts+Skills 混合驱动），已完成需求对齐"
}
-->
# 沙盘 Sandtable · 产品设计文档 v1.0

> 设计日期：2026-05-22
> 状态：✅ 已对齐 · 待进入实施计划
> 关联：brainstorming session @ 2026-05-22

---

## 1. 产品定位

**沙盘 (Sandtable)** 是一个 AI 编程项目的可视化指挥面板工具包。

**核心痛点**：人机协作 coding 中，AI 输出信息密度过高（3 行中 10 个文档引用 + 6 个锚点编号 + 3 个约定简称），人类大脑带宽不够，难以快速掌控全局进度。

**核心价值**：帮助人类在 AI coding 时，实时直观地看到 roadmap 中的关键共识、里程碑、分工、完成进度、待办、日志、返工点、harness 优化点等关键信息。

**交付形态**：工具包（skills + scripts），安装到项目后，通过 AI 会话或自动化脚本更新 `data/*.json`，用户打开 `dashboard.html` 即可看到最新进展。

---

## 2. 核心场景

1. **AI 会话中同步**：用户说 `/sandtable sync`，AI 调用 skill 扫描 docs/ → LLM 总结无摘要块的 .md → 生成 JSON → 用户刷新 dashboard.html
2. **自动化更新**：git hook / CI 触发 `npx sandtable build`，纯脚本扫描 → 解析已有摘要块 → 生成 JSON
3. **零配置上手**：新项目安装沙盘后，打开 dashboard.html 显示配置引导页，引导用户贴指令到 IDE chat

---

## 3. 架构方案

**方案 B：Scripts + Skills 混合驱动**

```
用户交互面 (AI对话 / CLI / 浏览器)
        │
        ▼
Skills 层 (AI 调用)     ← LLM 总结无摘要块的 .md
        │
        ▼
Scripts 层 (Node.js)    ← 纯机械：扫描/解析/生成 JSON
        │
        ▼
data/*.json (中间格式)
        │
        ▼
dashboard.html (前端渲染)
```

**关键决策**：脚本层不调 LLM。LLM 总结只在 AI 会话路径中发生。

### 两条数据更新路径

| 路径 | 触发方式 | 处理能力 | LLM 参与 |
|------|---------|---------|---------|
| AI 会话 | `/sandtable sync` | 扫描 + 总结无摘要块 + 生成 JSON | ✅ |
| 自动化 | `npx sandtable build` / git hook | 扫描 + 提取已有摘要块 + 生成 JSON | ❌ |

---

## 4. 项目脚手架

```
sandtable/
├── AGENTS.md                         # 沙盘自己的协作宪法
├── docs/
│   ├── scaffold.md                   # 脚手架说明书
│   ├── agents/                       # 角色定义
│   │   ├── 01-pm-router.md
│   │   ├── 02-architect.md
│   │   ├── 03-coder.md
│   │   ├── 04-tester.md
│   │   └── MODEL_ASSIGNMENT.md
│   ├── plan/                         # Roadmap（人工维护）
│   │   ├── roadmap.md
│   │   ├── milestones.md
│   │   └── task-board.md
│   ├── specs/                        # 设计决策记录
│   │   └── YYYY-MM-DD-<topic>.md
│   ├── journal/                      # 卡点/解法日志
│   │   └── YYYY-MM/
│   │       └── YYYY-MM-DD-<slug>.md
│   ├── conventions/                  # 约定对照表
│   │   ├── terms.md
│   │   ├── anchors.md
│   │   └── abbreviations.md
│   ├── runbooks/
│   └── skills/
├── skills/                           # 沙盘工具 skills
│   ├── scan-docs.md                  # 遍历 docs/ 目录树
│   ├── summarize-journal.md          # LLM 总结无摘要块
│   ├── extract-conventions.md        # 提取约定简称
│   ├── build-json.md                 # 生成 data/*.json
│   └── update-roadmap.md             # 更新进度状态
├── templates/
│   ├── summary-block.md              # harness 摘要块模板
│   └── journal-entry.md              # journal 条目模板
├── src/
│   ├── cli/                          # CLI 脚本入口
│   │   └── sandtable.js
│   ├── scanner/                      # 目录遍历 + 文件分类
│   ├── parser/                       # .md 格式解析
│   ├── builder/                      # JSON 生成
│   └── updater/                      # 状态更新
├── dashboard/
│   ├── dashboard.html                # 指挥面板入口
│   ├── css/dashboard.css
│   └── js/
│       ├── roadmap-renderer.js
│       ├── journal-timeline.js
│       ├── conventions-viewer.js
│       └── data-loader.js
├── data/                             # AI 生成的结构化数据
│   ├── roadmap.json
│   ├── journal-index.json
│   ├── conventions.json
│   ├── agents.json
│   └── brief.json
├── harness/
│   └── summary-hook.md
└── README.md
```

---

## 5. 数据 Schema

### 5.1 roadmap.json — Roadmap 核心数据

```json
{
  "project": "string",
  "updated": "ISO 8601",
  "brief": "string (≤200 字)",
  "phases": [{
    "id": "string",
    "name": "string",
    "status": "pending | in_progress | completed | blocked | cancelled",
    "order": "number",
    "milestones": [{
      "id": "string (如 R8)",
      "name": "string",
      "status": "pending | in_progress | completed | blocked | cancelled",
      "owner": "string",
      "subtasks": [{
        "id": "string",
        "name": "string",
        "status": "pending | in_progress | completed | blocked | cancelled",
        "type": "brain | hand | human | test"
      }]
    }]
  }]
}
```

### 5.2 journal-index.json — 瀑布流时间线

```json
{
  "events": [{
    "date": "YYYY-MM-DD",
    "type": "decision | journal | milestone | convention | spec",
    "title": "string",
    "source": "string (relative .md path)",
    "tags": ["string"],
    "summary": "string (摘要或 LLM 总结)",
    "status": "completed | in_progress | pending",
    "related": ["string"]
  }]
}
```

### 5.3 conventions.json — 约定对照表

```json
{
  "abbreviations": [
    { "short": "R1", "full": "Roadmap 第 1 项：拆 pending 状态机基类" }
  ],
  "terms": [
    { "term": "脑 agent", "def": "高算力档位，负责设计/决策/调度" }
  ]
}
```

### 5.4 agents.json — 角色分工

```json
{
  "roles": [{
    "name": "@PM",
    "file": "docs/agents/01-pm-router.md",
    "responsibility": "定级 / Plan-and-Solve",
    "modelTier": "brain",
    "tasks": ["string"]
  }]
}
```

### 5.5 brief.json — 简报

```json
{
  "updated": "ISO 8601",
  "text": "string (≤200 字项目动态摘要)"
}
```

---

## 6. 发现策略

**A+C 混合模式**：约定为主（默认脚手架路径），配置覆盖（`.sandtable.json` 可改写路径映射）。

```
全项目递归扫描 .md
  → 遇到 .sandtable.json → 读取路径映射，覆盖默认约定
  → 没遇到 → 按命名规律 + 内容特征自动归类
```

`.sandtable.json` 格式：
```json
{
  "paths": {
    "roadmap": "docs/plan/roadmap.md",
    "journal": "docs/journal/",
    "conventions": "docs/conventions/",
    "agents": "docs/agents/",
    "specs": "docs/specs/"
  },
  "naming": {
    "decision": "YYYY-MM-DD-<slug>.md",
    "journal": "YYYY-MM-DD-<slug>.md"
  }
}
```

---

## 7. Dashboard UI 布局

| 区域 | 数据来源 | 说明 |
|------|---------|------|
| Header 顶栏 | `roadmap.json.updated` | 项目名 + 版本 + 更新时间 + 状态灯 |
| Brief 简报栏 | `roadmap.json.brief` | 200 字动态摘要 |
| Roadmap 地图 (左 55%) | `roadmap.json.phases[]` | 阶段卡片 → 里程碑 → 子任务树，状态色标 |
| 瀑布流 (右 45%) | `journal-index.json.events[]` | 时间线倒序，date/title/summary/tags |
| Footer 约定栏 | `conventions.json` | 常用简称，悬停 tooltip |

---

## 8. 错误处理策略

| 场景 | 处理方式 |
|------|---------|
| 未找到 docs/ 目录 | dashboard 显示配置引导页 |
| .md 文件解析失败 | 跳过该文件，在日志中记录 warning |
| JSON 生成失败 | 保留上次成功的 JSON，不覆盖 |
| 摘要块格式不标准 | LLM 尝试容错解析，失败则标记为 `parse_error` |
| LLM 调用失败 | 降级为纯脚本路径（仅提取已有摘要块） |
| 浏览器不兼容 | dashboard.html 使用标准 ES6，不支持 IE |

---

## 9. 测试策略

| 层级 | 测试内容 | 工具 |
|------|---------|------|
| 单元测试 | scanner / parser / builder 各模块 | Node.js 原生 assert / vitest |
| 集成测试 | 全流程：扫描真实 docs/ → 生成 JSON → HTML 渲染 | 预置 fixture docs/ |
| fixture | 一套标准的 libero 项目 docs/ 副本作为测试数据 | 参考 doc-structure-reference.md |
| 手动验证 | 打开 dashboard.html，目视检查 Roadmap + 瀑布流 | 浏览器 |

---

## 10. MVP 范围

### 做
1. 完整的脚手架目录结构落盘（docs/ + skills/ + templates/ + data/ + dashboard/）
2. `scan-docs` + `build-json` 两个核心 skill（不涉及 LLM 总结）
3. `dashboard.html` 渲染 Roadmap 地图 + 瀑布流（从 data/*.json 读取）
4. 用沙盘自己的项目作为测试物料

### 不做（v2+）
- LLM 总结无摘要块（需要 harness 集成 + API 调用）
- `.sandtable.json` 配置发现（先走硬编码默认路径）
- git hook / CI 集成
- 配置引导页（先写 README 说明）

---

## 11. 下一步

1. 设计文档自审 → 用户审阅
2. 调起 writing-plans 技能生成实施计划
3. 编码 + 测试
