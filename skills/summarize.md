<!-- SUMMARY
{
  "type": "convention",
  "status": "completed",
  "tags": ["skill", "summarize", "v0.2"],
  "summary": "AI skill：读取 scan.json 找出无摘要块文件，阅读内容后生成 SUMMARY 块并插入文件头部"
}
-->
# summarize — AI 总结无摘要块文件 (v2)

## 用途
读取 `data/scan.json`，找出所有 `hasSummary: false` 的文件，逐个阅读内容后生成符合模板规范的 `<!-- SUMMARY {...} -->` 块，插入文件头部。

## 前置条件
- `data/scan.json` 已存在（需先运行 `node src/cli/sandtable.js scan`）
- 摘要块模板参考：`templates/summary-block.md`

## 执行步骤

### 第 1 步：列出待总结文件
```bash
node src/cli/sandtable.js summarize [projectRoot]
```
或直接读取 `data/scan.json`，过滤 `files` 数组中 `hasSummary: false` 的条目。

### 第 2 步：逐个阅读并分析
对每个无摘要块的文件：
1. 用 Read 工具读取文件内容
2. 根据内容判断：
   - **type**：`decision | journal | milestone | spec | convention | phase | conclusion`
   - **status**：`completed | in_progress | pending | blocked | cancelled`
   - **tags**：1-3 个关键词标签
   - **summary**：一句话中文摘要（≤50 字）
   - **kind**：`primary`（主线）或 `secondary`（次要）
3. 参考自动分类规则：
   - type 为 milestone / roadmap / phase / task / decision / agent → `kind: "primary"`
   - type 为 journal / convention / spec / template / intent → `kind: "secondary"`

### 第 3 步：生成并插入 SUMMARY 块
用 Edit 工具在文件开头（`#` 标题之前）插入：
```html
<!-- SUMMARY
{
  "type": "实际类型",
  "status": "实际状态",
  "tags": ["tag1", "tag2"],
  "summary": "一句话中文摘要"
}
-->
```

### 第 4 步：验证
重新运行 `node src/cli/sandtable.js build`，确认 `data/scan.json` 中该文件 `hasSummary` 变为 `true`。

## 摘要块格式要求

- 必须是合法的 JSON，放在 `<!-- SUMMARY` 和 `-->` 之间
- `type`、`status`、`tags`、`summary` 为必填字段
- `kind` 为可选字段，仅在需要覆盖自动分类时使用
- summary 使用中文，简洁准确，≤50 字

## 批量处理建议

- 每次处理 3-5 个文件，处理完一批后 build 验证
- 优先处理 `docs/plan/` 和 `docs/agents/` 下的文件（主线元素）
- 模板文件（templates/）和 harness 可跳过或标记为 `type: "template"`
