# build-json — 生成 data/*.json (v2)

## 用途
读取扫描结果，生成 dashboard 所需的 JSON 数据文件。

## v2 数据文件

### 主输出
| 文件 | 说明 |
|------|------|
| `data/timeline.json` | 统一时间线（主线 + 次要元素 + 过滤类型清单） |
| `data/conventions.json` | 约定简称（默认 `configured: false`，手动配置） |
| `data/agents.json` | 角色分工（保留，暂不渲染） |
| `data/brief.json` | 200 字简报 |

### 兼容输出 (v1 格式)
| 文件 | 说明 |
|------|------|
| `data/roadmap.json` | v1 Roadmap 格式（由 timeline 转换） |
| `data/journal-index.json` | v1 瀑布流格式（由 timeline 转换） |

## 时间分群
元素按 `timeGroup` 分三类：
- **past**（过去历史）：completed / cancelled 状态
- **current**（现阶段）：in_progress / pending 状态（默认 tab）
- **future**（未来计划）：规则由 `.sandtable.json` timeRules 控制

## 调用方式
```bash
node src/cli/sandtable.js build [projectRoot]
```

## 渲染约定
- primary 元素始终展示，secondary 元素经 checkbox 勾选后展示
- conventions 默认显示"待配置"占位，用户手动编辑 data/conventions.json 后，设 `configured: true` 即正常渲染
- dashboard 优先加载 timeline.json，若不存在则用 roadmap.json + journal-index.json 回退合并
