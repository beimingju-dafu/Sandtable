# CLAUDE.md — Sandtable 项目协作规则

## 事件日志铁律

**每次完成一个可独立表述的代码/设计/决策动作后，立即调用 `sandtable event-log` 记录。不要等用户提醒，不要事后补录。**

### 触发时机
- 代码修改完成（一个或多个相关文件改动落盘后）
- 设计方案确定/规格文档变更
- 决策拍板（用户确认了某个方向）
- 错误修复完成
- CLI 命令实现/变更
- 仪表盘 UI 改动

### 命令速查
```bash
# 代码变更
sandtable event-log 3 "标题概括改动内容" code-done medium @AI "标签1,标签2" "" sandtable-dev

# 规格演进
sandtable event-log 2 "标题概括规格变化" spec-change medium @AI "标签" "" sandtable-dev

# 对齐拍板
sandtable event-log 1 "标题概括决策" alignment high @user "标签" "" sandtable-dev

# 追加到同一线程
sandtable event-log 3 "后续改动" code-done medium @AI "标签" "" sandtable-dev --continue <threadId>

# 教训沉淀
sandtable event-log 7 "教训描述" lesson high @AI "教训,流程" "" sandtable-dev
```

### 参数
- typeId: 1=对齐与拍板 2=规格演进 3=代码变更 4=测试与质量 5=审批与交接 6=运维与基建 7=教训沉淀
- impact: high/medium/low
- actor: @AI 或 @user
- priority 自动计算: high→必记, medium→应记, low→可记

## 收尾确认铁律

**每个任务收尾时，先记录事件日志，再主动向用户确认："任务已完成，是否记录在案？" 禁止单方面宣布"完成"而跳过确认。**

详细场景见 `docs/skills/sandtable-event-log.md`。
