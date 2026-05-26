<!-- SUMMARY
{
  "type": "milestone",
  "status": "completed",
  "tags": ["milestones", "MVP"],
  "summary": "v0.1 5/5·v0.2 3/3 全部完成；v0.3 8/8 完成（仅剩 M9 npm publish 需人类操作）"
}
-->
# 里程碑

## v0.1 MVP（已完成）

| 里程碑 | 版本 | 验收信号 | 状态 |
|--------|------|---------|------|
| M1: 骨架落盘 | v0.1 | 所有目录 + 核心 .md 文件存在 | completed |
| M2: scanner 跑通 | v0.1 | `node src/cli/sandtable.js scan` 输出 JSON | completed |
| M3: builder 跑通 | v0.1 | `data/` 下生成 JSON 文件 | completed |
| M4: dashboard 渲染 | v0.1 | 浏览器打开 dashboard.html 看到时间线 + 瀑布流 | completed |
| M5: 全流程集成 | v0.1 | scan → build → 刷新 dashboard 全链路通 | completed |

## v0.2 LLM 总结 + 配置发现（已完成）

| 里程碑 | 版本 | 验收信号 | 状态 |
|--------|------|---------|------|
| M6: summarize skill | v0.2 | `skills/summarize.md` 存在，CLI `summarize` 列出缺摘要文件清单 | completed |
| M7: 配置发现 | v0.2 | `.sandtable.json` 自动读取，display/timeRules 配置生效 | completed |
| M8: v0.2 全流程 | v0.2 | summarize → scan → build → dashboard 全链路通 | completed |

## v0.3 安装发布 + UI 重构 + 数据源扩展

| 里程碑 | 组 | 验收信号 | 状态 |
|--------|------|---------|------|
| M9: npm 包发布 | A | `npm install -g sandtable` 成功，`sandtable serve` 启动 | in_progress |
| M10: 自动化驱动 | A | watch 模式 + git hook 触发 build | completed |
| M11: git log 事件流 | B | `git log` commit 按 §11 7 大类着色显示在时间轴 | completed |
| M12: 事件 schema | B | 事件 8 字段完整输出，必记/应记/可记 3 级生效 | completed |
| M13: 双视图布局 | C | 左 doc 树（6 分类）+ 右事件流（7 大类）渲染正确 | completed |
| M14: UI 交互 | C | 时态底色 + 浮层预览 + 版本分组 + 双向跳转 + 4:6布局 + 粘连筛选 + 树卡片徽标 + 简报动态生成 + 标签栏 + 时区本地化 | completed |
| M15: 编码修复 | D | .md 文件浮层预览无乱码 | completed |
| M16: token 日志 | D | event-log --tokens 联动写入 + CNY计价(DeepSeek V4 Pro ¥3/¥6 per 1M) + header悬停浮层展示今日用量 | completed |
