---
name: sandtable-event-log
description: 记录重要开发事件到 sandtable 项目仪表盘
---

# Sandtable 事件记录

当以下重要事件发生时，调用 `sandtable event-log` 记录到项目仪表盘。

## 触发场景

| 场景 | 命令示例 |
|------|----------|
| 需求对齐/方案拍板 | `sandtable event-log 1 "确定使用JWT登录方案" alignment high @user "登录" "docs/specs/login.md" --continue <threadId>` |
| 规格文档变更 | `sandtable event-log 2 "API响应格式新增分页字段" spec-change medium @AI "API" "docs/specs/api.md"` |
| 代码完成/待审查 | `sandtable event-log 3 "完成用户注册接口" code-done medium @AI "注册"` |
| 审查通过 | `sandtable event-log 3 "登录模块审查通过" review-pass medium @user "登录"` |
| 审查驳回/返工 | `sandtable event-log 3 "支付模块需重写异常处理" review-reject high @user "支付"` |
| Git 重要操作 | `sandtable event-log 3 "合并feature/login到main" git-merge medium @AI "git"` |
| 测试通过 | `sandtable event-log 4 "用户模块单测全部通过" test-pass medium` |
| 测试失败 | `sandtable event-log 4 "支付集成测试3个失败" test-fail high` |
| 审批/交接完成 | `sandtable event-log 5 "发版审批通过" approved high @user` |
| 基础设施变更 | `sandtable event-log 6 "数据库迁移v2.1完成" infra medium` |
| 人类提出新需求 | `sandtable event-log 1 "用户要求增加导出PDF功能" new-requirement high @user "导出"` |
| 教训/坑位沉淀 | `sandtable event-log 7 "批量操作前必须备份，防止数据丢失" lesson high @AI "备份"` |

## 参数说明

- **typeId**: 1=对齐与拍板 2=规格演进 3=代码变更 4=测试与质量 5=审批与交接 6=运维与基建 7=教训沉淀
- **impact**: high / medium / low
- **actor**: @AI 或 @user
- **tags**: 逗号分隔
- **refDoc**: 关联文档路径（可选）
- **threadId**: `--continue <id>` 关联同一线程的多个事件

## 线程示例

```bash
# 开始一个线程
sandtable event-log 3 "开始实现登录功能" code-start medium @AI "登录" "" login-2026-05-24
# 追加到同一线程
sandtable event-log 3 "登录实现完成" code-done medium @AI "登录" "" --continue login-2026-05-24
```

## 注意

- 每次重要操作后主动记录，不要等用户提醒
- 标题要有意义，便于后续在仪表盘中检索
- 关联事件使用 --continue 保持线程连贯