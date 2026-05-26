<!-- SUMMARY
{
  "type": "roadmap",
  "status": "completed",
  "tags": ["roadmap", "MVP", "v0.1"],
  "related": ["M1", "M2", "M3", "M4", "M5"],
  "summary": "沙盘 v0.2 已完成；v0.3 工具包发布 + UI 重构 + 数据源扩展，基于 libero 参考项目学习成果规划中"
}
-->
# 沙盘 Sandtable · 产品 Roadmap

> 最后更新：2026-05-24

## v0.1 MVP — 脚手架 + 核心管线（已完成）

**目标**：建成项目骨架 + scanner/builder 脚本 + dashboard.html 渲染

**范围**：
- [x] 目录结构落盘
- [x] AGENTS.md + 角色定义
- [x] scanner 脚本（目录遍历 → 分类）
- [x] builder 脚本（扫描结果 → JSON）
- [x] dashboard.html 渲染时间线 + 瀑布流

**不做**（留给 v0.2）：
- LLM 总结无摘要块
- .sandtable.json 配置发现
- git hook / CI 集成

## v0.2 — LLM 总结 + 配置发现（已完成）

**目标**：AI 能总结无摘要块的 .md，工具能自动发现配置

**范围**：
- [x] `skills/summarize.md` — AI skill
- [x] CLI `summarize` 命令
- [x] scanner 加载 `.sandtable.json` 配置
- [x] 更新计划文档

**不做**：
- 脚本层调 LLM API
- git hook / CI 集成
- npm 包发布

## v0.3 — 安装发布 + UI 重构 + 数据源扩展（规划中）

基于 libero 参考项目学习成果（`libero-doc-structure-reference.md` §10/§11 + `libero-terminology-glossary.md`）。

### A 组：安装与驱动方式

| # | 需求 | 说明 |
|---|------|------|
| A1 | npm 全局包 | `npm install -g sandtable` → `sandtable serve` 一键启动 |
| A2 | 手动命令 | `sandtable scan/build/summarize/serve` 四个命令 |
| A3 | 自动化节点触发 | hook / CI / 定时触发 refresh，每节点自动更新 dashboard 数据 |

### B 组：数据源扩展

| # | 需求 | 说明 | 参考 |
|---|------|------|------|
| B1 | git log 事件采集 | 读取 commit history，按 §11 7 大类分类着色 | libero §11.7 现成数据源映射 |
| B2 | 事件 8 字段 schema | timestamp/type/subtype/title/ref/impact/actor/tags | libero §11.3 |
| B3 | 必记/应记/可记 3 级 | 用户拍板/不可逆操作/反模式/PR/5层对齐 = 不可折叠 | libero §11.5 |
| B4 | conventions 自动填充 | 从项目 conventions doc 提取缩写/术语，不再空占位 | libero §1/§2 |
| B5 | 日期精度到小时 | `YYYY-MM-DD HH:MM` | 用户需求 4 |

### C 组：UI 重构

| # | 需求 | 说明 | 参考 |
|---|------|------|------|
| C1 | 布局回归双视图 | 左 doc 树（§10 6 大分类聚合）/ 右事件流（§11 7 大类时间轴）| libero §10.2/§11.2 |
| C2 | 时态卡片底色 | 历史=灰/蓝、现阶段=橙/黄、未来=浅灰 | 用户需求 3 |
| C3 | 浮层面板预览 .md | 点击源文件不跳转，浮层展示，修复乱码 | 用户需求 2 |
| C4 | 里程碑按版本分组 | hover 显示验收信号/摘要 | 用户需求 5 |
| C5 | 双向跳转 | event.ref ↔ doc path 互链点击 | libero §11.6 |

### D 组：运维与成本

| # | 需求 | 说明 |
|---|------|------|
| D1 | token 消耗日志 | skill 执行时记录 token 用量，dashboard 可查 |
| D2 | 编码修复 | server 端处理 .md 文件编码，解决乱码 |

**不做**：
- LLM 自动生成事件（B1 纯脚本路径，不调 LLM）
- cloud 控制台事件接入（libero 未上云，无信号源）
- 多项目并行 dashboard
- transcript 解析（P2 需求，先不做）

## v0.4+ 预留

| 版本 | 目标 |
|------|------|
| v0.4 | transcript 解析（类 1 拍板事件自动提取）+ 测试 JSON baseline 折线图 |
| v0.5 | 多项目面板 / 跨仓库聚合视图 |
