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
