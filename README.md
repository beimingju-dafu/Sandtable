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
