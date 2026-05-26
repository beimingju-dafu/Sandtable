<!-- SUMMARY
{
  "type": "spec",
  "status": "completed",
  "tags": ["sandtable", "v0.3", "event-stream", "jsonl", "libero"],
  "summary": "事件流 v3 重构：从静态文件重分类转为实时人机对话记录，双轨合并，libero 5 原则 + 7 大 IDE 指令机制适配"
}
-->
# 事件流 v3 · 重构设计

> 设计日期：2026-05-24
> 状态：✅ 已实现
> 关联：`docs/specs/2026-05-24-v0.3-redesign.md`

---

## 1. 问题诊断

v0.2 的"事件流"本质是**静态 .md 文件的元数据重分类**，并非真正的事件：

| 旧行为 | 问题 |
|--------|------|
| 扫描 docs/ 目录下 .md 文件 | 产出的是文档索引，不是事件 |
| 按 status/date 分"时间群" | 静态快照，无时间线感 |
| 无人类决策、审查、拍板记录 | 丢失了最重要的协作信息 |

## 2. v3 设计

### 2.1 双轨模型

| 轨 | 来源 | 性质 |
|----|------|------|
| 轨 1 | `.sandtable/event-log.jsonl`（AI 主动调 CLI） | 语义丰富、人工标注 |
| 轨 2 | git log + 文件源自动派生 | 防漏兜底 |

合并策略：轨 1 优先，按 `id` 和 `typeId+ref.doc+subtype` 复合键去重。

### 2.2 JSONL 格式

```json
{
  "id": "evt-<timestamp36>-<random6>",
  "timestamp": "ISO 8601",
  "type": "对齐与拍板|规格演进|代码变更|测试与质量|审批与交接|运维与基建|教训沉淀",
  "typeId": "1-7",
  "subtype": "alignment|spec-change|code-done|review-pass|review-reject|test-pass|test-fail|...",
  "title": "人类可读标题",
  "ref": { "doc": "关联文档路径", "commit": "git hash" },
  "impact": "high|medium|low",
  "actor": "@AI|@user",
  "tags": ["标签"],
  "threadId": "线程标识",
  "priority": "必记|应记|可记"
}
```

### 2.3 优先级自动计算

`classifyEventPriority()`：
- **必记**：impact=high 且 typeId∈{1 对齐,5 审批,7 教训}，或 actor=@user
- **应记**：impact=medium 或 typeId∈{3 代码,4 测试}
- **可记**：其余

### 2.4 线程模型

`threadId` 将同一主题的多个事件串联。`--continue <threadId>` 追加到已有线程。仪表盘上同线程事件合并为可展开卡片。

## 3. libero 5 原则

| 原则 | 落地 |
|------|------|
| Zero-touch install | `npm i -D sandtable` 零文件变更 |
| Dry-run by default | `sandtable init` 仅扫描+报告，`--apply` 才写 |
| Namespaced 写入 | 只写 `.sandtable/`、`docs/skills/sandtable-*.md`、`.cursor/rules/sandtable-*.mdc` |
| 可逆 | 写前备份 `.bak.<timestamp>`，`sandtable uninstall` 完全清理 |
| 声明式入口 | sandtable 准备规则文件，用户手动加 1 行入口 |

## 4. 7 大 IDE 指令注入适配

| 工具 | 规则位置 | 格式 |
|------|----------|------|
| Cursor | `.cursor/rules/sandtable-event-log.mdc` | YAML frontmatter + Markdown |
| Claude Code | `.claude/skills/sandtable-event-log/SKILL.md` | YAML name/description + Markdown |
| Codex CLI | `AGENTS.md`（入口行 `@.sandtable/rules.md`） | Markdown |
| Windsurf | `.windsurf/rules/sandtable-event-log.md` | Markdown |
| Cline | `.clinerules/sandtable-event-log.md` | Markdown |
| Trae | `.trae/rules/sandtable-event-log.md` | Markdown |
| GitHub Copilot | `.github/instructions/sandtable-event-log.instructions.md` | Markdown |

`init` 命令自动检测项目中的 IDE 目录，按需生成对应的规则文件。

## 5. 13 种触发场景

| # | 场景 | typeId | subtype |
|---|------|--------|---------|
| 1 | 需求对齐/方案拍板 | 1 | alignment |
| 2 | 人类提出新需求 | 1 | new-requirement |
| 3 | 规格文档变更 | 2 | spec-change |
| 4 | 代码完成待审查 | 3 | code-done |
| 5 | 审查通过 | 3 | review-pass |
| 6 | 审查驳回/返工 | 3 | review-reject |
| 7 | Git 重要操作 | 3 | git-merge |
| 8 | 任务受阻/需返工 | 3 | blocked |
| 9 | 测试通过 | 4 | test-pass |
| 10 | 测试失败 | 4 | test-fail |
| 11 | 审批/交接完成 | 5 | approved |
| 12 | 基础设施变更 | 6 | infra |
| 13 | 教训沉淀 | 7 | lesson |
