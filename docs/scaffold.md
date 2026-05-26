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
