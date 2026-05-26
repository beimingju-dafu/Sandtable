#!/bin/bash
# Sandtable 事件日志强提醒 — 每次 session 开始时注入
cat <<'SANDBTABLE_EOR'
<system-reminder>
【Sandtable 事件日志铁律】
本次 session 中，每完成一个独立动作（代码修改/设计定稿/决策拍板/错误修复），
必须立即调用 sandtable event-log 记录。禁止事后补录，禁止等用户提醒。

【收尾确认铁律】
每个任务收尾时，先说"任务已完成"，再问用户"是否记录在案？"。
禁止单方面宣布"完成"而跳过确认步骤。日志 + 询问 = 收尾完成。

命令速查: sandtable event-log <typeId> "标题" <subtype> <impact> @AI "标签"
typeId: 1=对齐拍板 2=规格演进 3=代码变更 4=测试质量 5=审批交接 6=运维基建 7=教训沉淀
详细规则见 .sandtable/rules.md
</system-reminder>
SANDBTABLE_EOR
