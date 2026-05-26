# 摘要块模板 (v2)

每个 .md 文件头部可包含以下 HTML 注释块，供沙盘 scanner 自动提取：

```html
<!-- SUMMARY
{
  "type": "decision | journal | milestone | spec | convention | phase | conclusion",
  "status": "completed | in_progress | pending | blocked | cancelled",
  "tags": ["tag1", "tag2"],
  "related": ["R1", "docs/specs/xxx.md"],
  "summary": "一句话描述本文档内容和当前状态",
  "kind": "primary | secondary",
  "timeGroup": "past | current | future",
  "date": "YYYY-MM-DD"
}
-->
```

## 字段说明

| 字段 | 必填 | 说明 |
|------|------|------|
| type | ✅ | 文档类型，决定 elementType 和分类 |
| status | ✅ | 当前状态，决定 timeGroup |
| tags | ✅ | 标签列表，用于分类检索 |
| related | ❌ | 关联的 R 编号或文档路径 |
| summary | ✅ | 一句话摘要 |

## v2 新增可选字段

| 字段 | 说明 |
|------|------|
| kind | 手动指定 primary（主线）或 secondary（次要），覆盖自动检测 |
| timeGroup | 手动指定 past / current / future，覆盖自动分类 |
| date | 显式设置日期（YYYY-MM-DD），优先于文件名/内容自动提取 |

## 自动分类规则

- type 为 milestone / roadmap / phase / task / subtask / conclusion / decision / agent → 自动 kind=primary
- type 为 journal / convention / spec / prompt / template / intent → 自动 kind=secondary
- 如果需要覆盖自动分类，使用 kind 字段手动指定
