# 任务板

## v0.1 MVP 任务（已完成）

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T1 | 创建骨架目录 | @Coder | hand | ✅ | - |
| T2 | AGENTS.md | @PM | brain | ✅ | T1 |
| T3 | docs/scaffold.md | @PM | brain | ✅ | T1 |
| T4 | docs/agents/*.md | @PM | brain | ✅ | T1 |
| T5 | docs/plan/*.md | @PM | brain | ✅ | T1 |
| T6 | docs/conventions/*.md | @PM | brain | ✅ | T1 |
| T7 | docs/journal/README.md | @PM | brain | ✅ | T1 |
| T8 | templates/*.md | @PM | brain | ✅ | T1 |
| T9 | src/scanner + builder | @Coder | hand | ✅ | T1 |
| T10 | skills/*.md | @PM | brain | ✅ | T9 |
| T11 | CLI 入口 | @Coder | hand | ✅ | T9 |
| T12-16 | dashboard/* | @Coder | hand | ✅ | T9 |
| T17 | README.md | @PM | brain | ✅ | T12-16 |
| T18 | 全流程验证 | @Tester | test | ✅ | T11, T16 |

## v0.2 LLM 总结 + 配置发现（已完成）

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T19 | `skills/summarize.md` — AI 总结 skill | @PM | brain | ✅ | - |
| T20 | CLI `summarize` 命令 — 列出缺摘要文件 | @Coder | hand | ✅ | T19 |
| T21 | scanner 加载 `.sandtable.json` 配置 | @Coder | hand | ✅ | - |
| T22 | 更新计划文档（roadmap / task-board / milestones） | @PM | brain | ✅ | - |
| T23 | 全流程验证（summarize → build → dashboard） | @Tester | test | ✅ | T19, T20, T21 |

## v0.3 安装发布 + UI 重构 + 数据源扩展

### A 组：安装与驱动

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T24 | `package.json` + npm 包结构 | @Coder | hand | ✅ | - |
| T25 | `sandtable serve` 命令（启动服务+打开浏览器） | @Coder | hand | ✅ | T24 |
| T26 | watch 模式 + git hook 触发 | @Coder | hand | 🔄 | T25 |

### B 组：数据源扩展

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T27 | git log 事件采集（builder buildEvents 完善） | @Coder | hand | 🔄 | - |
| T28 | 事件 8 字段 schema + 3 级优先级 | @Coder | hand | ✅ | T27 |
| T29 | conventions 自动填充（从 doc 提取缩写/术语） | @Coder | hand | 🔄 | - |
| T30 | 日期精度升级到小时 | @Coder | hand | ✅ | - |

### C 组：UI 重构

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T31 | 双视图布局（左 doc 树 §10 + 右事件流 §11） | @Coder | hand | ✅ | T28 |
| T32 | 时态卡片底色区分（3 色） | @Coder | hand | ✅ | T28 |
| T33 | 浮层面板预览 .md + 编码修复 | @Coder | hand | 🔄 | T31 |
| T34 | 里程碑版本分组 + hover 验收信号 | @Coder | hand | 🔄 | T28 |
| T35 | 双向跳转（event.ref ↔ doc path） | @Coder | hand | 🔄 | T31, T33 |

### D 组：运维

| # | 任务 | 负责 | 类型 | 状态 | 依赖 |
|---|------|------|------|------|------|
| T36 | token 消耗日志 | @Coder | hand | ✅ | - |
| T37 | 全流程集成验证（libero 项目测试） | @Tester | test | ⬜ | T24-T36 |
