'use strict';

// ====== Default alignment templates per category ======
// Each category has:
//   why: rationale — why this category matters
//   how: actionable guide — how to record events
//   ruleTemplate: markdown rule block for CLAUDE.md injection
//   eventLogArgs: suggested CLI arguments

const CATEGORY_TEMPLATES = {
  roadmap: {
    label: '路线图与进度',
    why: '路线图规则使 AI 助手能够在里程碑完成、阶段切换时自动记录进度事件，提供宏观进度可视化。没有它，仪表盘无法展示项目当前阶段和完成比例。',
    how: '在每次阶段/里程碑状态变化时记录事件。使用 --type alignment --subtype milestone，通过 --tags 标注版本号（如 "roadmap,v0.5"），--ref 指向里程碑文档。',
    ruleTemplate: {
      heading: '## 路线图进度记录规则',
      body: [
        '当以下情况发生时，立即调用 `sandtable event-log` 记录事件：',
        '',
        '- **里程碑完成**：`--type alignment --subtype milestone --impact high --tags "roadmap,vX.Y" --ref "docs/plan/milestones.md"`',
        '- **阶段切换**：`--type alignment --subtype phase-transition --impact high --tags "roadmap,phase"`',
        '- **进度阻塞**：`--type alignment --subtype blocked --impact high --tags "roadmap,blocked"`',
        '- **路线图文档变更**：`--type spec --subtype spec-change --impact medium --tags "roadmap,plan" --ref "docs/plan/milestones.md"`',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'alignment', subtype: 'milestone', impact: 'high',
      tags: ['roadmap'],
      example: 'sandtable event-log --type alignment --subtype milestone --title "M1: 骨架落盘完成" --impact high --actor @AI --tags "roadmap,v0.1" --ref "docs/plan/milestones.md"',
    },
  },

  decision: {
    label: '决策记录',
    why: '决策记录是项目最有价值的资产——防止重复争论、追溯设计意图、加速新人上手。每个架构/设计决策都应该有一条可检索的事件日志。',
    how: '每次方案拍板后，记录决策理由和关联文档。使用 --type alignment --subtype alignment，--ref 指向决策文档路径。',
    ruleTemplate: {
      heading: '## 决策记录规则',
      body: [
        '当以下情况发生时，立即调用 `sandtable event-log` 记录事件：',
        '',
        '- **方案拍板**：`--type alignment --subtype alignment --impact high --tags "decision" --ref "docs/specs/decisions/xxx.md"`',
        '- **架构决策**：`--type alignment --subtype alignment --impact high --tags "decision,architecture"`',
        '- **技术选型**：`--type alignment --subtype alignment --impact medium --tags "decision,tech-choice"`',
        '',
        '记录时必须包含 --ref 指向关联文档，或使用 --continue 追加到同一决策线程。',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'alignment', subtype: 'alignment', impact: 'high',
      tags: ['decision'],
      example: 'sandtable event-log --type alignment --subtype alignment --title "确定使用 WebSocket 实时推送方案" --impact high --actor @user --tags "decision,architecture" --ref "docs/specs/decisions/websocket-choice.md"',
    },
  },

  spec: {
    label: '业务规格',
    why: '规格演进追踪可以 diffs 业务需求随时间的变化。蒸馏管道需要规格变更记录来检测语义漂移（同一文档不同版本间的意图变化）。',
    how: '当规格文档新增或发生实质性变更时记录。使用 --type spec --subtype spec-change，--ref 指向规格文档路径。',
    ruleTemplate: {
      heading: '## 规格演进记录规则',
      body: [
        '当以下情况发生时，立即调用 `sandtable event-log` 记录事件：',
        '',
        '- **规格文档新增**：`--type spec --subtype spec-v1-release --impact high --tags "spec,new" --ref "docs/specs/xxx.md"`',
        '- **规格文档变更**：`--type spec --subtype spec-change --impact medium --tags "spec,change" --ref "docs/specs/xxx.md"`',
        '- **接口契约变更**：`--type spec --subtype api-change --impact high --tags "spec,api,contract"`',
        '',
        '记录时必须包含 --ref 指向变更的规格文档。重要变更使用 --impact high。',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'spec', subtype: 'spec-change', impact: 'medium',
      tags: ['spec'],
      example: 'sandtable event-log --type spec --subtype spec-change --title "API 响应格式新增分页字段" --impact medium --actor @AI --tags "spec,api" --ref "docs/specs/api.md"',
    },
  },

  convention: {
    label: '协作纪律',
    why: '协作文档（CLAUDE.md、AGENTS.md、skills/*.md）约束 AI 代理的行为。这些文件的变更会影响整个开发流程，需要被追踪和审计。',
    how: '当 CLAUDE.md、AGENTS.md、skills/ 或 agents/ 目录下文件变更时记录。使用 --type code-change --subtype convention-update。',
    ruleTemplate: {
      heading: '## 协作纪律变更记录规则',
      body: [
        '当以下文件发生变更时，立即调用 `sandtable event-log` 记录事件：',
        '',
        '- **CLAUDE.md 变更**：`--type code-change --subtype convention-update --impact high --tags "convention,CLAUDE.md"`',
        '- **AGENTS.md 变更**：`--type code-change --subtype convention-update --impact high --tags "convention,AGENTS.md"`',
        '- **Skills 变更**：`--type code-change --subtype skill-update --impact medium --tags "convention,skill" --ref "skills/xxx.md"`',
        '- **Agent 角色变更**：`--type code-change --subtype agent-update --impact medium --tags "convention,agent" --ref "docs/agents/xxx.md"`',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'code-change', subtype: 'convention-update', impact: 'medium',
      tags: ['convention'],
      example: 'sandtable event-log --type code-change --subtype convention-update --title "CLAUDE.md 新增发版 SOP 规则" --impact high --actor @AI --tags "convention,CLAUDE.md"',
    },
  },

  ops: {
    label: '运维与基建',
    why: '基础设施变更和运维操作风险最高，需要完整的审计追踪。CI/CD 配置、数据库迁移、环境变量变更都需要被记录。',
    how: '当发生部署、迁移、配置变更时记录。使用 --type ops --subtype infra 或 deploy。',
    ruleTemplate: {
      heading: '## 运维与基建记录规则',
      body: [
        '当以下情况发生时，立即调用 `sandtable event-log` 记录事件：',
        '',
        '- **数据库迁移**：`--type ops --subtype infra --impact high --tags "ops,database,migration"`',
        '- **环境配置变更**：`--type ops --subtype infra --impact high --tags "ops,config,env"`',
        '- **CI/CD 变更**：`--type ops --subtype infra --impact medium --tags "ops,ci-cd"`',
        '- **依赖升级**：`--type ops --subtype infra --impact medium --tags "ops,deps,upgrade"`',
        '- **npm 发版**：`--type ops --subtype deploy --impact high --tags "ops,npm,publish"`',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'ops', subtype: 'infra', impact: 'high',
      tags: ['ops'],
      example: 'sandtable event-log --type ops --subtype infra --title "数据库迁移 v2.1 完成" --impact high --actor @AI --tags "ops,database,migration"',
    },
  },

  archive: {
    label: '历史档案',
    why: '交接文档、历史计划、回顾日志是机构记忆的核心。虽非高频操作项，但它们是项目上下文延续的关键。',
    how: '当交接、归档、回顾完成时记录。使用 --type approval --subtype handover 或 --type lesson。',
    ruleTemplate: {
      heading: '## 历史档案记录规则',
      body: [
        '当以下情况发生时，调用 `sandtable event-log` 记录事件：',
        '',
        '- **交接完成**：`--type approval --subtype handover --impact high --tags "archive,handover"`',
        '- **回顾/复盘**：`--type lesson --subtype lesson --impact medium --tags "archive,retrospective"`',
        '- **历史文档归档**：`--type approval --subtype archived --impact low --tags "archive,docs"`',
        '',
        '注意：archive 类别的事件频率最低，但每条记录价值最高。交接类事件必须使用 --impact high。',
      ].join('\n'),
      injectTarget: 'CLAUDE.md',
    },
    eventLogArgs: {
      type: 'approval', subtype: 'handover', impact: 'medium',
      tags: ['archive'],
      example: 'sandtable event-log --type approval --subtype handover --title "前端模块维护交接完成" --impact high --actor @user --tags "archive,handover"',
    },
  },
};

// ====== Alignment prompt template for AI (both-missing case) ======
const ALIGNMENT_PROMPT_TEMPLATE =
  '我需要为项目配置 Sandtable 日志记录规则。以下分类在项目中尚未建立约束，请逐条确认是否需要添加：\n' +
  '{{GAPS}}\n' +
  '确认后请运行 sandtable align --apply 完成对齐。';

// ====== CLAUDE.md injection markers ======
const MARKER_BEGIN = '<!-- sandtable:align:{{CAT}} -->';
const MARKER_END = '<!-- /sandtable:align:{{CAT}} -->';

module.exports = {
  CATEGORY_TEMPLATES,
  ALIGNMENT_PROMPT_TEMPLATE,
  MARKER_BEGIN,
  MARKER_END,
};
