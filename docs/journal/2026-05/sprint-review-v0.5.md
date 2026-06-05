# v0.5 Sprint 回顾

<!-- SUMMARY {"category":"archive","type":"journal","status":"completed","summary":"v0.5 管道对齐门禁 sprint 回顾，涵盖 align 命令、check 引擎、Dashboard 门禁 UI、roadmap 补录","tags":["archive","retrospective","v0.5","alignment"]} -->

## 完成内容

- **align 命令**：`sandtable align` / `--apply` / `--skip-all` 三种模式
- **check 引擎**：三层检测（Contract + Harness + 内容），6 类默认模板
- **Dashboard 门禁 UI**：未对齐时全宽引导页，已对齐正常展示
- **roadmap 补录**：`align --apply` 后自动从 distill 数据补录 26 条里程碑事件

## 教训

1. 管道对齐应在项目初始化后立即进行，否则 Dashboard 数据碎片化
2. 每个可独立表述的代码/设计动作应即时记 event-log，不可事后补录
3. gap_content_missing 设为非阻塞是合理的——harness 就位即可，内容自然增长

## 下期计划 (v0.6)

- 页面元素与蒸馏逻辑对齐修复
- ops/archive 管道端到端跑通
- 安全审计修复
- Libero2 测试项目验收
