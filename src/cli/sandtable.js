#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { exec } = require('child_process');
const { scan } = require('../scanner/scan');
const { build, EVENT_TYPES, classifyEventPriority } = require('../builder/build');
const { distill } = require('../distill/distill');
const { review } = require('../distill/review');

const VERSION = '1.0.2';
const command = process.argv[2] || 'help';
const root = process.argv[3] || process.cwd();

// ---- parseArg: extract a named CLI argument value ----
function parseArg(argv, name) {
  const idx = argv.indexOf(name);
  if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith('-')) {
    return argv[idx + 1];
  }
  return null;
}

// ---- detectEnvironment: 扫描项目，检测所有可用的 IDE 指令目录 ----
function detectEnvironment(projectRoot) {
  var envs = [];

  // 1. Cursor: .cursor/rules/
  if (fs.existsSync(path.join(projectRoot, '.cursor', 'rules'))) {
    envs.push({ type: 'cursor', targetDir: '.cursor/rules', targetFile: '.cursor/rules/sandtable-event-log.mdc', format: 'mdc', entryLine: null });
  }

  // 2. libero: docs/skills/
  if (fs.existsSync(path.join(projectRoot, 'docs', 'skills'))) {
    envs.push({ type: 'docs-skills', targetDir: 'docs/skills', targetFile: 'docs/skills/sandtable-event-log.md', format: 'md', entryLine: null });
  }

  // 3. Claude Code: .claude/
  if (fs.existsSync(path.join(projectRoot, '.claude'))) {
    envs.push({ type: 'claude', targetDir: '.claude/skills/sandtable-event-log', targetFile: '.claude/skills/sandtable-event-log/SKILL.md', format: 'skill-md', entryLine: null });
  }

  // 4. Trae: .trae/rules/
  if (fs.existsSync(path.join(projectRoot, '.trae', 'rules'))) {
    envs.push({ type: 'trae', targetDir: '.trae/rules', targetFile: '.trae/rules/sandtable-event-log.md', format: 'md', entryLine: null });
  }

  // 5. Cline: .clinerules/
  if (fs.existsSync(path.join(projectRoot, '.clinerules'))) {
    // .clinerules can be a file or directory
    var clineStat = fs.statSync(path.join(projectRoot, '.clinerules'));
    if (clineStat.isDirectory()) {
      envs.push({ type: 'cline', targetDir: '.clinerules', targetFile: '.clinerules/sandtable-event-log.md', format: 'md', entryLine: null });
    }
  }

  // 6. GitHub Copilot: .github/
  if (fs.existsSync(path.join(projectRoot, '.github'))) {
    var githubDir = path.join(projectRoot, '.github', 'instructions');
    if (!fs.existsSync(githubDir)) {
      // Will create on --apply
    }
    envs.push({ type: 'github', targetDir: '.github/instructions', targetFile: '.github/instructions/sandtable-event-log.instructions.md', format: 'instructions-md', entryLine: null });
  }

  // 7. AGENTS.md exists (but no exclusive directory matched above)
  var hasExclusiveDir = envs.some(function(e) {
    return e.type === 'cursor' || e.type === 'docs-skills' || e.type === 'claude' || e.type === 'trae' || e.type === 'cline' || e.type === 'github';
  });

  if (!hasExclusiveDir) {
    var agentsPath = path.join(projectRoot, 'AGENTS.md');
    var claudeMdPath = path.join(projectRoot, 'CLAUDE.md');

    if (fs.existsSync(agentsPath)) {
      envs.push({ type: 'agents', targetDir: '.sandtable', targetFile: '.sandtable/rules.md', format: 'rules-md',
        entryLine: '--apply 时将自动注入事件日志规则到 AGENTS.md', autoInject: true });
    } else if (fs.existsSync(claudeMdPath)) {
      envs.push({ type: 'claude-md', targetDir: '.sandtable', targetFile: '.sandtable/rules.md', format: 'rules-md',
        entryLine: '--apply 时将自动注入事件日志规则到 CLAUDE.md', autoInject: true });
    } else {
      // Nothing detected — offer generic
      envs.push({ type: 'generic', targetDir: '.sandtable', targetFile: '.sandtable/rules.md', format: 'rules-md',
        entryLine: '--apply 时将自动创建 AGENTS.md 并注入事件日志规则', autoInject: true });
    }
  }

  return envs;
}

// ---- generateRuleContent: 按格式和语言生成规则内容 ----
function generateRuleContent(format, lang) {
  var isZh = lang === 'zh';

  var bodyLines = [];
  if (isZh) {
    bodyLines.push('# Sandtable 事件记录');
    bodyLines.push('');
    bodyLines.push('当以下重要事件发生时，调用 `sandtable event-log` 记录到项目仪表盘。');
    bodyLines.push('');
    bodyLines.push('## 触发场景');
    bodyLines.push('');
    bodyLines.push('| 场景 | 命令示例 |');
    bodyLines.push('|------|----------|');
    bodyLines.push('| 需求对齐/方案拍板 | `sandtable event-log 1 "确定使用JWT登录方案" alignment high @user "登录" "docs/specs/login.md" --continue <threadId>` |');
    bodyLines.push('| 规格文档变更 | `sandtable event-log 2 "API响应格式新增分页字段" spec-change medium @AI "API" "docs/specs/api.md"` |');
    bodyLines.push('| 代码完成/待审查 | `sandtable event-log 3 "完成用户注册接口" code-done medium @AI "注册"` |');
    bodyLines.push('| 审查通过 | `sandtable event-log 3 "登录模块审查通过" review-pass medium @user "登录"` |');
    bodyLines.push('| 审查驳回/返工 | `sandtable event-log 3 "支付模块需重写异常处理" review-reject high @user "支付"` |');
    bodyLines.push('| Git 重要操作 | `sandtable event-log 3 "合并feature/login到main" git-merge medium @AI "git"` |');
    bodyLines.push('| 测试通过 | `sandtable event-log 4 "用户模块单测全部通过" test-pass medium` |');
    bodyLines.push('| 测试失败 | `sandtable event-log 4 "支付集成测试3个失败" test-fail high` |');
    bodyLines.push('| 审批/交接完成 | `sandtable event-log 5 "发版审批通过" approved high @user` |');
    bodyLines.push('| 基础设施变更 | `sandtable event-log 6 "数据库迁移v2.1完成" infra medium` |');
    bodyLines.push('| 人类提出新需求 | `sandtable event-log 1 "用户要求增加导出PDF功能" new-requirement high @user "导出"` |');
    bodyLines.push('| 教训/坑位沉淀 | `sandtable event-log 7 "批量操作前必须备份，防止数据丢失" lesson high @AI "备份"` |');
    bodyLines.push('');
    bodyLines.push('## 参数说明');
    bodyLines.push('');
    bodyLines.push('- **typeId**: 1=对齐与拍板 2=规格演进 3=代码变更 4=测试与质量 5=审批与交接 6=运维与基建 7=教训沉淀');
    bodyLines.push('- **impact**: high / medium / low');
    bodyLines.push('- **actor**: @AI 或 @user');
    bodyLines.push('- **tags**: 逗号分隔');
    bodyLines.push('- **refDoc**: 关联文档路径（可选）');
    bodyLines.push('- **threadId**: `--continue <id>` 关联同一线程的多个事件');
    bodyLines.push('');
    bodyLines.push('## 线程示例');
    bodyLines.push('');
    bodyLines.push('```bash');
    bodyLines.push('# 开始一个线程');
    bodyLines.push('sandtable event-log 3 "开始实现登录功能" code-start medium @AI "登录" "" login-2026-05-24');
    bodyLines.push('# 追加到同一线程');
    bodyLines.push('sandtable event-log 3 "登录实现完成" code-done medium @AI "登录" "" --continue login-2026-05-24');
    bodyLines.push('```');
    bodyLines.push('');
    bodyLines.push('## 注意');
    bodyLines.push('');
    bodyLines.push('- 每次重要操作后主动记录，不要等用户提醒');
    bodyLines.push('- 标题要有意义，便于后续在仪表盘中检索');
    bodyLines.push('- 关联事件使用 --continue 保持线程连贯');
  } else {
    bodyLines.push('# Sandtable Event Logging');
    bodyLines.push('');
    bodyLines.push('Record significant development events using `sandtable event-log` for the project dashboard.');
    bodyLines.push('');
    bodyLines.push('## Trigger Scenarios');
    bodyLines.push('');
    bodyLines.push('| Scenario | Example Command |');
    bodyLines.push('|----------|----------------|');
    bodyLines.push('| Alignment/decision | `sandtable event-log 1 "Decided on JWT auth" alignment high @user "auth" "docs/specs/auth.md" --continue <threadId>` |');
    bodyLines.push('| Spec evolution | `sandtable event-log 2 "Added pagination to API response" spec-change medium @AI "API" "docs/specs/api.md"` |');
    bodyLines.push('| Code complete/review | `sandtable event-log 3 "User registration endpoint done" code-done medium @AI "registration"` |');
    bodyLines.push('| Review passed | `sandtable event-log 3 "Login module review passed" review-pass medium @user "login"` |');
    bodyLines.push('| Review rejected/rework | `sandtable event-log 3 "Payment module needs error handling rewrite" review-reject high @user "payment"` |');
    bodyLines.push('| Git operations | `sandtable event-log 3 "Merged feature/login to main" git-merge medium @AI "git"` |');
    bodyLines.push('| Tests passed | `sandtable event-log 4 "All user module unit tests passing" test-pass medium` |');
    bodyLines.push('| Tests failed | `sandtable event-log 4 "3 payment integration tests failing" test-fail high` |');
    bodyLines.push('| Approval/handover | `sandtable event-log 5 "Release approval granted" approved high @user` |');
    bodyLines.push('| Infra/ops | `sandtable event-log 6 "Database migration v2.1 applied" infra medium` |');
    bodyLines.push('| New requirements | `sandtable event-log 1 "User requests PDF export feature" new-requirement high @user "export"` |');
    bodyLines.push('| Lessons learned | `sandtable event-log 7 "Always backup before batch ops" lesson high @AI "backup"` |');
    bodyLines.push('');
    bodyLines.push('## Parameters');
    bodyLines.push('');
    bodyLines.push('- **typeId**: 1=Alignment 2=Spec 3=Code 4=Test 5=Approval 6=Infra 7=Lesson');
    bodyLines.push('- **impact**: high / medium / low');
    bodyLines.push('- **actor**: @AI or @user');
    bodyLines.push('- **tags**: comma-separated');
    bodyLines.push('- **refDoc**: optional linked document path');
    bodyLines.push('- **threadId**: `--continue <id>` to chain events in a thread');
    bodyLines.push('');
    bodyLines.push('## Thread Example');
    bodyLines.push('');
    bodyLines.push('```bash');
    bodyLines.push('# Start a thread');
    bodyLines.push('sandtable event-log 3 "Start implementing login" code-start medium @AI "login" "" login-2026-05-24');
    bodyLines.push('# Continue the thread');
    bodyLines.push('sandtable event-log 3 "Login implementation complete" code-done medium @AI "login" "" --continue login-2026-05-24');
    bodyLines.push('```');
    bodyLines.push('');
    bodyLines.push('## Notes');
    bodyLines.push('');
    bodyLines.push('- Record events proactively after significant actions');
    bodyLines.push('- Use meaningful titles for dashboard searchability');
    bodyLines.push('- Use --continue to keep related events in one thread');
  }

  var body = bodyLines.join('\n');

  switch (format) {
    case 'mdc':
      // Cursor .mdc with YAML frontmatter
      return '---\nalwaysApply: true\n---\n\n' + body;
    case 'skill-md':
      // Claude Code SKILL.md with YAML frontmatter
      return '---\nname: sandtable-event-log\ndescription: ' + (isZh ? '记录重要开发事件到 sandtable 项目仪表盘' : 'Record significant development events to the sandtable project dashboard') + '\n---\n\n' + body;
    case 'instructions-md':
      // GitHub Copilot instructions
      return '# Sandtable Event Logging\n\n' + bodyLines.slice(1).join('\n');
    default:
      // Plain markdown for docs/skills, .trae/rules, .clinerules, .sandtable/rules.md
      return body;
  }
}

// ---- injectToMainDoc: 向 CLAUDE.md / AGENTS.md 注入事件日志规则 ----
// 使用 <!-- sandtable:begin -->...<!-- sandtable:end --> 标记包裹，uninstall 时精确擦除
function injectToMainDoc(filePath, lang, dryRun) {
  var isZh = lang === 'zh';
  var beginMark = '<!-- sandtable:begin -->';
  var endMark = '<!-- sandtable:end -->';
  var existing = '';
  if (fs.existsSync(filePath)) {
    existing = fs.readFileSync(filePath, 'utf-8');
    if (existing.indexOf(beginMark) !== -1) {
      if (!dryRun) console.log('  - ' + path.basename(filePath) + ' 已有 sandtable 注入标记，跳过');
      return false; // already injected
    }
  }

  var lines = [];
  lines.push('');
  lines.push(beginMark);
  if (isZh) {
    lines.push('## Sandtable 事件日志');
    lines.push('');
    lines.push('**每次完成可独立表述的代码/设计/决策动作后，立即调用 `sandtable event-log` 记录。不要等用户提醒。**');
    lines.push('');
    lines.push('命令速查: `sandtable event-log --type code-change --title "标题" --subtype code-done --impact medium --actor @AI --tags "标签" --thread threadId`');
    lines.push('');
    lines.push('详细规则见 `.sandtable/rules.md`。');
  } else {
    lines.push('## Sandtable Event Logging');
    lines.push('');
    lines.push('**After every significant code/design/decision action, immediately call `sandtable event-log` to record it. Do not wait for a reminder.**');
    lines.push('');
    lines.push('Quick ref: `sandtable event-log --type code-change --title "title" --subtype code-done --impact medium --actor @AI --tags "tags" --thread threadId`');
    lines.push('');
    lines.push('See `.sandtable/rules.md` for details.');
  }
  lines.push(endMark);

  var newContent = existing + lines.join('\n') + '\n';

  if (dryRun) {
    console.log('  [DRY-RUN] 将注入 ' + path.basename(filePath) + ':');
    console.log('  --- diff ---');
    console.log('  + ' + lines.slice(1, -1).join('\n  + '));
    console.log('  --- end ---');
    return true;
  }

  writeWithBackup(filePath, newContent);
  return true;
}

// ---- removeFromMainDoc: uninstall 时识别标记精确擦除 ----
function removeFromMainDoc(filePath, dryRun) {
  var beginMark = '<!-- sandtable:begin -->';
  var endMark = '<!-- sandtable:end -->';

  if (!fs.existsSync(filePath)) return false;

  var content = fs.readFileSync(filePath, 'utf-8');
  var beginIdx = content.indexOf(beginMark);
  var endIdx = content.indexOf(endMark);

  if (beginIdx === -1 || endIdx === -1) return false;

  // Find the newline before beginMark (to clean up the blank line)
  var beforeBegin = content.lastIndexOf('\n', beginIdx);
  if (beforeBegin === -1) beforeBegin = 0;

  var afterEnd = endIdx + endMark.length;
  // Consume trailing newline if present
  if (content[afterEnd] === '\n') afterEnd++;

  if (dryRun) {
    console.log('  [DRY-RUN] 将从 ' + path.basename(filePath) + ' 移除注入块:');
    console.log('  --- to remove ---');
    console.log(content.substring(beforeBegin, afterEnd).replace(/^/gm, '  - '));
    console.log('  --- end ---');
    return true;
  }

  var cleaned = content.substring(0, beforeBegin) + content.substring(afterEnd);
  writeWithBackup(filePath, cleaned);
  return true;
}

// ---- appendToGitignore: 自动追加 sandtable 条目到 .gitignore ----
// 使用 # sandtable:begin/end 标记包裹，uninstall 时精确擦除
function appendToGitignore(projectRoot, dryRun) {
  var gitignorePath = path.join(projectRoot, '.gitignore');
  var beginMark = '# sandtable:begin';
  var endMark = '# sandtable:end';
  var existing = '';
  if (fs.existsSync(gitignorePath)) {
    existing = fs.readFileSync(gitignorePath, 'utf-8');
    if (existing.indexOf(beginMark) !== -1) {
      if (!dryRun) console.log('  - .gitignore 已有 sandtable 标记，跳过');
      return false;
    }
  }

  var block = [
    '',
    beginMark,
    '# Sandtable 自动生成条目 — 请勿手动编辑此块',
    'data/',
    '.sandtable/token-log.jsonl',
    '.sandtable/audit.log',
    '.sandtable/.token',
    endMark,
    '',
  ].join('\n');

  if (dryRun) {
    console.log('  [DRY-RUN] 将追加到 .gitignore:');
    console.log('  --- diff ---');
    console.log('  + ' + block.replace(/\n/g, '\n  + '));
    console.log('  --- end ---');
    return true;
  }

  writeWithBackup(gitignorePath, existing + block);
  return true;
}

// ---- removeFromGitignore: uninstall 时擦除 sandtable gitignore 块 ----
function removeFromGitignore(projectRoot, dryRun) {
  var gitignorePath = path.join(projectRoot, '.gitignore');
  var beginMark = '# sandtable:begin';
  var endMark = '# sandtable:end';

  if (!fs.existsSync(gitignorePath)) return false;

  var content = fs.readFileSync(gitignorePath, 'utf-8');
  var beginIdx = content.indexOf(beginMark);
  var endIdx = content.indexOf(endMark);

  if (beginIdx === -1 || endIdx === -1) return false;

  var beforeBegin = content.lastIndexOf('\n', beginIdx);
  if (beforeBegin === -1) beforeBegin = 0;

  var afterEnd = endIdx + endMark.length;
  if (content[afterEnd] === '\n') afterEnd++;
  if (content[afterEnd] === '\n') afterEnd++; // consume trailing blank line

  if (dryRun) {
    console.log('  [DRY-RUN] 将从 .gitignore 移除 sandtable 块:');
    console.log('  --- to remove ---');
    console.log(content.substring(beforeBegin, afterEnd).replace(/^/gm, '  - '));
    console.log('  --- end ---');
    return true;
  }

  var cleaned = content.substring(0, beforeBegin) + content.substring(afterEnd);
  writeWithBackup(gitignorePath, cleaned);
  return true;
}

// ---- writeClaudeCodeHook: 创建 SessionStart 强提醒 hook ----
function writeClaudeCodeHook(projectRoot, lang) {
  var hooksDir = path.join(projectRoot, '.claude', 'hooks');
  var hookPath = path.join(hooksDir, 'sandtable-reminder.sh');
  var isZh = lang === 'zh';

  var script = '#!/bin/bash\n';
  if (isZh) {
    script += '# Sandtable 事件日志强提醒 — 每次 session 开始时注入\n';
    script += "cat <<'SANDBTABLE_EOR'\n";
    script += '<system-reminder>\n';
    script += '【Sandtable 事件日志铁律】\n';
    script += '本次 session 中，每完成一个独立动作（代码修改/设计定稿/决策拍板/错误修复），\n';
    script += '必须立即调用 sandtable event-log 记录。禁止事后补录，禁止等用户提醒。\n';
    script += '命令速查: sandtable event-log --type code-change --title "标题" --subtype code-done --impact medium --actor @AI --tags "标签"\n';
    script += 'type: alignment | spec | code-change | test | approval | ops | lesson\n';
    script += '详细规则见 .sandtable/rules.md\n';
    script += '</system-reminder>\n';
    script += 'SANDBTABLE_EOR\n';
  } else {
    script += '# Sandtable event log reminder — injected at session start\n';
    script += "cat <<'SANDBTABLE_EOR'\n";
    script += '<system-reminder>\n';
    script += '[Sandtable Event Log Rule]\n';
    script += 'After every significant action (code change, design decision, bug fix) in this session,\n';
    script += 'immediately call sandtable event-log to record it. No backfilling, no waiting for reminders.\n';
    script += 'Quick ref: sandtable event-log --type code-change --title "title" --subtype code-done --impact medium --actor @AI --tags "tags"\n';
    script += 'type: alignment | spec | code-change | test | approval | ops | lesson\n';
    script += 'See .sandtable/rules.md for details.\n';
    script += '</system-reminder>\n';
    script += 'SANDBTABLE_EOR\n';
  }

  if (!fs.existsSync(hooksDir)) {
    fs.mkdirSync(hooksDir, { recursive: true });
  }
  writeWithBackup(hookPath, script);

  // Update .claude/settings.json to register the hook
  var settingsPath = path.join(projectRoot, '.claude', 'settings.json');
  var settings = {};
  if (fs.existsSync(settingsPath)) {
    try { settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')); } catch(e) {}
  }
  if (!settings.hooks) settings.hooks = {};
  if (!settings.hooks.SessionStart) settings.hooks.SessionStart = [];

  // Check if already registered
  var alreadyRegistered = settings.hooks.SessionStart.some(function(h) {
    return h.command && h.command.indexOf('sandtable-reminder') !== -1;
  });
  if (!alreadyRegistered) {
    settings.hooks.SessionStart.push({
      command: 'bash ' + hookPath.replace(/\\/g, '/')
    });
    writeWithBackup(settingsPath, JSON.stringify(settings, null, 2));
  }

  return true;
}

// ---- initCommand: dry-run 报告 or --apply 写入 ----
function initCommand(projectRoot, applyMode, lang, hooksMode, injectAgentsMd) {
  var envs = detectEnvironment(projectRoot);
  var sandtableDir = path.join(projectRoot, '.sandtable');
  var configPath = path.join(sandtableDir, 'config.json');
  var eventLogPath = path.join(sandtableDir, 'event-log.jsonl');

  // ---- Print detection report ----
  console.log('Sandtable Init — 项目环境扫描报告');
  console.log('项目: ' + projectRoot);
  console.log('');

  if (envs.length === 0) {
    console.log('未检测到任何已知 IDE 指令目录。');
    console.log('将使用通用模式：.sandtable/rules.md');
  } else {
    console.log('检测到 ' + envs.length + ' 个指令目标:');
    for (var i = 0; i < envs.length; i++) {
      var e = envs[i];
      console.log('  ' + (i + 1) + '. [' + e.type + '] → ' + e.targetFile);
    }
  }

  console.log('');
  console.log('将创建/更新:');
  console.log('  - ' + configPath);
  console.log('  - ' + eventLogPath + ' (空容器)');
  for (var i = 0; i < envs.length; i++) {
    console.log('  - ' + envs[i].targetFile);
  }

  // Entry line hints — separate auto-inject from manual
  var entryHints = [], autoHints = [];
  for (var i = 0; i < envs.length; i++) {
    if (envs[i].entryLine) {
      if (envs[i].autoInject) autoHints.push(envs[i].entryLine);
      else entryHints.push(envs[i].entryLine);
    }
  }
  if (autoHints.length > 0) {
    console.log('');
    if (injectAgentsMd) {
      console.log('⚡ --inject-agents-md 启用 → 将注入主文档:');
    } else {
      console.log('💡 可选: --inject-agents-md 自动注入事件日志规则到主文档');
    }
    for (var i = 0; i < autoHints.length; i++) {
      console.log('  ' + (i + 1) + '. ' + autoHints[i]);
    }
  }
  if (entryHints.length > 0) {
    console.log('');
    console.log('⚠  手动步骤:');
    for (var i = 0; i < entryHints.length; i++) {
      console.log('  ' + (i + 1) + '. ' + entryHints[i]);
    }
  }

  // Hook availability for Claude Code
  var hasClaudeEnv = envs.some(function(e) { return e.type === 'claude'; });
  if (hasClaudeEnv) {
    console.log('');
    if (hooksMode) {
      console.log('⚡ SessionStart 强提醒 hook → .claude/hooks/sandtable-reminder.sh');
    } else {
      console.log('💡 可选: --hooks 安装 SessionStart 强提醒 hook（每次 session 开头注入日志铁律）');
    }
  }

  if (!applyMode) {
    console.log('');
    console.log('以上为 dry-run 报告。要实际写入文件，请运行:');
    console.log('  sandtable init --apply' + (lang ? ' --lang ' + lang : '') + (hasClaudeEnv ? ' [--hooks]' : '') + ' [--inject-agents-md]');
    console.log('');
    console.log('已存在文件将在写入前备份为 .bak.<timestamp>');
    console.log('');
    console.log('💡 --inject-agents-md: 注入事件日志规则到 CLAUDE.md/AGENTS.md（使用 <!-- sandtable:begin/end --> 标记包裹，uninstall 可精确擦除）');
    return;
  }

  // ---- --apply: write files ----
  console.log('');
  console.log('正在写入文件...');

  // 1. Create .sandtable/ directory
  if (!fs.existsSync(sandtableDir)) {
    fs.mkdirSync(sandtableDir, { recursive: true });
    console.log('  ✓ 创建 ' + sandtableDir);
  }

  // 2. Write .sandtable/config.json
  var config = {
    version: '0.4.0',
    createdAt: new Date().toISOString(),
    projectRoot: projectRoot,
    paths: {
      convention: 'docs/convention',
      spec: 'docs/specs',
      archive: 'docs/archive'
    }
  };
  writeWithBackup(configPath, JSON.stringify(config, null, 2));

  // 3. Create empty event-log.jsonl
  if (!fs.existsSync(eventLogPath)) {
    fs.writeFileSync(eventLogPath, '', 'utf-8');
    console.log('  ✓ 创建 ' + eventLogPath + ' (空)');
  } else {
    console.log('  - ' + eventLogPath + ' 已存在，保留');
  }

  // 4. Copy .sandtable.json template
  var templateSrc = path.join(__dirname, '..', '..', 'templates', '.sandtable.template.json');
  var sandtableJsonDest = path.join(projectRoot, '.sandtable.json');
  if (fs.existsSync(templateSrc)) {
    if (!fs.existsSync(sandtableJsonDest)) {
      writeWithBackup(sandtableJsonDest, fs.readFileSync(templateSrc, 'utf-8'));
    } else {
      console.log('  - .sandtable.json 已存在，保留');
    }
  }

  // 5. Write rule files
  for (var i = 0; i < envs.length; i++) {
    var env = envs[i];
    var fullPath = path.join(projectRoot, env.targetFile);
    var targetDir = path.dirname(fullPath);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    var content = generateRuleContent(env.format, lang);
    writeWithBackup(fullPath, content);
  }

  // 6. Inject event-log rule into main doc (only with --inject-agents-md)
  var mainDocInjected = false;
  if (injectAgentsMd) {
    console.log('');
    console.log('注入主文档 (--inject-agents-md):');
    for (var i = 0; i < envs.length; i++) {
      var env = envs[i];
      var mainDocPath = null;
      if (env.type === 'agents') {
        mainDocPath = path.join(projectRoot, 'AGENTS.md');
      } else if (env.type === 'claude-md') {
        mainDocPath = path.join(projectRoot, 'CLAUDE.md');
      } else if (env.type === 'generic') {
        mainDocPath = path.join(projectRoot, 'AGENTS.md');
      }
      if (mainDocPath) {
        var usedDryRun = !applyMode; // In dry-run, show diff instead of writing
        var injected = injectToMainDoc(mainDocPath, lang, usedDryRun);
        if (injected) {
          if (applyMode) console.log('  ✓ 注入事件日志规则 → ' + path.basename(mainDocPath));
          mainDocInjected = true;
        } else if (fs.existsSync(mainDocPath)) {
          console.log('  - ' + path.basename(mainDocPath) + ' 已有 sandtable 规则，跳过');
        }
      }
    }
  }

  // 7. Install Claude Code SessionStart hook (only with --hooks)
  if (hooksMode && hasClaudeEnv) {
    writeClaudeCodeHook(projectRoot, lang);
    console.log('  ✓ 安装 SessionStart 强提醒 hook → .claude/hooks/sandtable-reminder.sh');
  }

  // 8. Append sandtable entries to .gitignore (auto, always)
  var gitignoreDryRun = !applyMode;
  appendToGitignore(projectRoot, gitignoreDryRun);
  if (applyMode && fs.existsSync(path.join(projectRoot, '.gitignore'))) {
    console.log('  ✓ 追加 sandtable 条目至 .gitignore');
  }

  console.log('');
  console.log('✓ 初始化完成。运行 sandtable build 生成数据，然后 sandtable serve 查看仪表盘。');

  // Only show manual hints for non-main-doc entry types
  var remainingHints = [];
  for (var i = 0; i < entryHints.length; i++) {
    var env = envs[i];
    if (env && (env.type === 'agents' || env.type === 'claude-md' || env.type === 'generic')) continue;
    remainingHints.push(entryHints[i]);
  }
  if (remainingHints.length > 0) {
    console.log('');
    console.log('⚠  别忘了手动步骤:');
    for (var i = 0; i < remainingHints.length; i++) {
      console.log('  ' + (i + 1) + '. ' + remainingHints[i]);
    }
  }
}

// ---- writeWithBackup: 写前备份 ----
function writeWithBackup(filePath, content) {
  if (fs.existsSync(filePath)) {
    var bakPath = filePath + '.bak.' + Date.now();
    fs.copyFileSync(filePath, bakPath);
    console.log('  ⓘ 备份 ' + path.basename(filePath) + ' → ' + path.basename(bakPath));
  }
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log('  ✓ 写入 ' + filePath);
}

function enableWatchMode(projectRoot) {
  var docsDir = path.join(projectRoot, 'docs');
  var configFile = path.join(projectRoot, '.sandtable.json');
  var sandtableDir = path.join(projectRoot, '.sandtable');

  console.log('Watch: 监控 docs/ 、.sandtable/ 和 .sandtable.json 变更...');

  function scheduleRebuild() {
    if (watchTimer) clearTimeout(watchTimer);
    watchTimer = setTimeout(function() {
      console.log('\n[watch] 检测到变更，自动 rebuild...');
      var result = build(projectRoot);
      console.log('[watch] rebuild 完成 — ' + (result.outputs ? result.outputs.length + ' files' : 'ok'));
    }, 300); // debounce 300ms
  }

  var watchTimer = null;

  // Watch docs directory
  if (fs.existsSync(docsDir)) {
    try {
      fs.watch(docsDir, { recursive: true }, function(evt, filename) {
        if (filename) scheduleRebuild();
      });
    } catch (e) {
      fs.watch(docsDir, function(evt, filename) {
        if (filename) scheduleRebuild();
      });
    }
  }

  // Watch .sandtable/ directory (event-log.jsonl, token-log.jsonl, etc.)
  if (fs.existsSync(sandtableDir)) {
    try {
      fs.watch(sandtableDir, { recursive: true }, function(evt, filename) {
        if (filename) scheduleRebuild();
      });
    } catch (e) {
      fs.watch(sandtableDir, function(evt, filename) {
        if (filename) scheduleRebuild();
      });
    }
  }

  // Watch .sandtable.json
  if (fs.existsSync(configFile)) {
    fs.watch(configFile, function(evt, filename) {
      scheduleRebuild();
    });
  }
}

function startServer(projectRoot, port, openBrowser, watchMode, host, token) {
  host = host || '127.0.0.1';
  token = token || '';
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.png': 'image/png',
    '.jsonl': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
  };

  const sandtableRoot = path.resolve(__dirname, '..', '..');
  const allowedPrefixes = [
    path.join(sandtableRoot, 'dashboard'),
    path.join(sandtableRoot, 'data'),
  ];

  function isAllowed(filePath) {
    // Always allow files under sandtable's dashboard/data
    for (var i = 0; i < allowedPrefixes.length; i++) {
      if (filePath.startsWith(allowedPrefixes[i])) return true;
    }
    // Allow any file under the project root (but not .env, .git, node_modules, credentials)
    if (filePath.startsWith(projectRoot)) {
      var rel = path.relative(projectRoot, filePath);
      if (rel.startsWith('.git') || rel.startsWith('node_modules') ||
          rel.startsWith('.env') || rel.includes('credentials') ||
          rel.includes('.pem') || rel.includes('.pfx')) {
        return false;
      }
      return true;
    }
    return false;
  }

  http.createServer(function(req, res) {
    // Token authentication (when binding to public interface)
    if (token) {
      var qIdx = req.url.indexOf('?');
      var hasToken = false;
      if (qIdx !== -1) {
        var qs = req.url.substring(qIdx + 1);
        var pairs = qs.split('&');
        for (var pi = 0; pi < pairs.length; pi++) {
          var kv = pairs[pi].split('=');
          if (decodeURIComponent(kv[0]) === 'token' && kv[1] && token) {
            var tokBuf2 = Buffer.from(token, 'utf8');
            var inputBuf2 = Buffer.from(kv[1], 'utf8');
            if (tokBuf2.length === inputBuf2.length && require('crypto').timingSafeEqual(tokBuf2, inputBuf2)) {
              hasToken = true;
              break;
            }
          }
        }
      }
      if (!hasToken) {
        res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('401 Unauthorized — 请提供有效的 token 参数');
      }
    }

    var url = req.url === '/' ? '/dashboard/dashboard.html' : req.url;
    url = url.replace(/^\/(css|js)\//, '/dashboard/$1/');

    var filePath = path.join(sandtableRoot, url);

    // If not found under sandtable root, try project root
    if (!(fs.existsSync(filePath) && fs.statSync(filePath).isFile())) {
      var clean = url.split('?')[0].split('#')[0];
      var projPath = path.join(projectRoot, clean);
      if (fs.existsSync(projPath) && fs.statSync(projPath).isFile()) {
        filePath = projPath;
      }
    }

    if (!isAllowed(filePath)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      return res.end('403 Forbidden');
    }

    var ext = path.extname(filePath);
    try {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'text/plain',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        });
        res.end(fs.readFileSync(filePath));
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      }
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('500: ' + e.message);
    }
  }).listen(port, host, function() {
    console.log('Sandtable v' + VERSION + ' — http://' + host + ':' + port);
    console.log('Project: ' + projectRoot);
    if (token) {
      console.log('Token: ' + token + '  (访问需携带 ?token=' + token + ')');
    }

    if (watchMode) enableWatchMode(projectRoot);

    if (openBrowser) {
      var platform = process.platform;
      var cmd;
      if (platform === 'darwin') {
        cmd = 'open http://localhost:' + port;
      } else if (platform === 'win32') {
        cmd = 'start http://localhost:' + port;
      } else {
        cmd = 'xdg-open http://localhost:' + port;
      }
      exec(cmd, function(err) {
        if (err) console.log('请手动打开: http://localhost:' + port);
      });
    }
  });
}

switch (command) {
  case 'scan':
    console.log(JSON.stringify(scan(root), null, 2));
    break;
  case 'build':
    console.log(JSON.stringify(build(root), null, 2));
    break;
  case 'init': {
    var applyMode = process.argv.indexOf('--apply') !== -1;
    var hooksMode = process.argv.indexOf('--hooks') !== -1;
    var injectAgentsMd = process.argv.indexOf('--inject-agents-md') !== -1;
    var langIdx = process.argv.indexOf('--lang');
    var lang = 'zh';
    if (langIdx !== -1 && process.argv[langIdx + 1]) {
      lang = process.argv[langIdx + 1] === 'en' ? 'en' : 'zh';
    }
    initCommand(process.cwd(), applyMode, lang, hooksMode, injectAgentsMd);
    break;
  }
  case 'align': {
    const checkAlignMod = require('../alignment/check');
    const { checkAlignment, buildDashboardAlignment, backfillRoadmapEvents } = checkAlignMod;
    const { CATEGORY_TEMPLATES, MARKER_BEGIN, MARKER_END } = require('../alignment/templates');
    const { loadContract } = require('../contract/loader');
    const projectRoot = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : process.cwd();
    const applyMode = process.argv.indexOf('--apply') !== -1;
    const skipAll = process.argv.indexOf('--skip-all') !== -1;

    const { contract, config } = loadContract(projectRoot);
    const report = checkAlignment(projectRoot, config, contract);

    // Print report
    console.log('');
    console.log('═══ Sandtable 管道对齐检查 ═══');
    console.log('项目: ' + report.sandtableVersion + ' | 检查时间: ' + report.checkedAt);
    console.log('');

    var catIds = Object.keys(report.categories);
    var gapCount = 0;

    for (var ci = 0; ci < catIds.length; ci++) {
      var catId = catIds[ci];
      var cat = report.categories[catId];
      var statusIcon = cat.status === 'aligned' ? '✓' : '✗';
      var statusText = {
        'aligned': '已对齐',
        'gap_project_missing': '缺项目规则',
        'gap_sandtable_missing': '缺模板配置',
        'gap_both_missing': '双方都缺',
        'gap_content_missing': '缺文档内容',
      }[cat.status] || cat.status;

      console.log('  ' + statusIcon + ' ' + cat.label + ' [' + statusText + ']');
      if (cat.status !== 'aligned') {
        gapCount++;
        console.log('    Why: ' + cat.why);
        console.log('    How: ' + cat.how);
        console.log('    示例: ' + (cat.eventLogExample || ''));
      }
    }

    // Custom categories
    if (report.customCategories && report.customCategories.length > 0) {
      console.log('');
      console.log('  项目独有分类（Sandtable 默认模板不覆盖）:');
      for (var cci = 0; cci < report.customCategories.length; cci++) {
        console.log('    - ' + report.customCategories[cci].label + ': ' + report.customCategories[cci].suggestion);
      }
    }

    console.log('');
    if (report.aligned) {
      console.log('✓ 全部对齐，Dashboard 可正常展示。');
    } else {
      console.log('共 ' + gapCount + ' 个分类未对齐。');
    }

    // Write alignment.json for dashboard
    var dataDir = path.join(projectRoot, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    var dashAlign = buildDashboardAlignment(report);
    fs.writeFileSync(path.join(dataDir, 'alignment.json'), JSON.stringify(dashAlign, null, 2));

    // Write full report to .sandtable/
    var sandtableDir = path.join(projectRoot, '.sandtable');
    if (!fs.existsSync(sandtableDir)) fs.mkdirSync(sandtableDir, { recursive: true });
    fs.writeFileSync(path.join(sandtableDir, 'alignment.json'), JSON.stringify(report, null, 2));

    // Handle modes
    if (skipAll) {
      console.log('');
      console.log('--skip-all: 已跳过所有对齐检查。运行 sandtable build 更新仪表盘。');
      // Mark all unaligned as skipped
      for (var ci2 = 0; ci2 < catIds.length; ci2++) {
        if (report.categories[catIds[ci2]].status !== 'aligned') {
          report.categories[catIds[ci2]].userDecision = 'skipped';
        }
      }
      report.aligned = true; // Force aligned for skip-all
      dashAlign = buildDashboardAlignment(report);
      dashAlign.aligned = true;
      fs.writeFileSync(path.join(dataDir, 'alignment.json'), JSON.stringify(dashAlign, null, 2));
      break;
    }

    if (!applyMode) {
      console.log('');
      console.log('以上为 dry-run 报告。要应用默认规则模板，请运行:');
      console.log('  sandtable align --apply');
      console.log('  或 sandtable align --skip-all 跳过所有检查');
      break;
    }

    // --apply: write rule templates to CLAUDE.md
    console.log('');
    console.log('正在向 CLAUDE.md 注入规则模板...');
    console.log('');

    var claudePath = path.join(projectRoot, 'CLAUDE.md');
    var claudeContent = fs.existsSync(claudePath) ? fs.readFileSync(claudePath, 'utf-8') : '';
    var injected = 0;

    for (var ci3 = 0; ci3 < catIds.length; ci3++) {
      var catId2 = catIds[ci3];
      var cat2 = report.categories[catId2];
      if (cat2.status === 'aligned') continue;

      var beginMarker = MARKER_BEGIN.replace('{{CAT}}', catId2);
      var endMarker = MARKER_END.replace('{{CAT}}', catId2);

      // Check if already injected
      if (claudeContent.indexOf(beginMarker) !== -1) {
        console.log('  - ' + cat2.label + ': 规则已存在，跳过');
        report.categories[catId2].userDecision = 'already-injected';
        continue;
      }

      // Build rule block
      var rt = cat2.ruleTemplate;
      var lines = [];
      lines.push('');
      lines.push(beginMarker);
      lines.push(rt.body);
      lines.push(endMarker);

      var ruleBlock = lines.join('\n') + '\n';

      if (applyMode) {
        claudeContent += ruleBlock;
        console.log('  + ' + cat2.label + ': 已注入规则模板');
        report.categories[catId2].userDecision = 'accepted';
        injected++;
      }
    }

    if (injected > 0) {
      // Write with backup
      var writeWithBackup = require('./sandtable.js').writeWithBackup || function(fp, content) {
        if (fs.existsSync(fp)) {
          fs.writeFileSync(fp + '.bak', fs.readFileSync(fp));
        }
        fs.writeFileSync(fp, content);
      };

      // Direct write (writeWithBackup is defined below in this file)
      if (fs.existsSync(claudePath)) {
        fs.writeFileSync(claudePath + '.bak', fs.readFileSync(claudePath));
      }
      fs.writeFileSync(claudePath, claudeContent);
      console.log('');
      console.log('已备份原文件为 ' + path.basename(claudePath) + '.bak');
      console.log('共注入 ' + injected + ' 条规则模板。');

      // Record event-log for this convention update
      var alignEventId = 'evt-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);
      var alignEvent = {
        id: alignEventId,
        timestamp: new Date().toISOString(),
        type: EVENT_TYPES['3'] || '代码变更',
        typeId: '3',
        subtype: 'convention-update',
        title: 'align --apply: 向 CLAUDE.md 注入 ' + injected + ' 条管道对齐规则模板',
        ref: { doc: 'CLAUDE.md' },
        impact: 'high',
        actor: '@AI',
        tags: ['convention', 'CLAUDE.md', 'alignment', 'harness'],
        threadId: 'sandtable-dev',
      };
      alignEvent.priority = classifyEventPriority(alignEvent);
      var alignLogPath = path.join(sandtableDir, 'event-log.jsonl');
      fs.appendFileSync(alignLogPath, JSON.stringify(alignEvent) + '\n');
      var alignAuditPath = path.join(sandtableDir, 'audit.log');
      fs.appendFileSync(alignAuditPath, JSON.stringify({
        timestamp: alignEvent.timestamp,
        command: 'align --apply',
        eventId: alignEventId,
        type: alignEvent.type,
        title: alignEvent.title,
        cwd: projectRoot,
      }) + '\n');
      console.log('event-log: [' + alignEvent.priority + '] ' + alignEvent.type + ' — ' + alignEvent.title);
    } else {
      console.log('无需注入新规则。');
    }

    // Rebuild alignment state
    report.aligned = true;
    report.checkedAt = new Date().toISOString();
    fs.writeFileSync(path.join(sandtableDir, 'alignment.json'), JSON.stringify(report, null, 2));
    dashAlign = buildDashboardAlignment(report);
    dashAlign.aligned = true;
    fs.writeFileSync(path.join(dataDir, 'alignment.json'), JSON.stringify(dashAlign, null, 2));

    // Backfill roadmap milestone events from distill data
    var backfillResult = checkAlignMod.backfillRoadmapEvents(projectRoot);
    if (backfillResult.backfilled > 0) {
      console.log('');
      console.log('roadmap 补录: ' + backfillResult.backfilled + ' 条里程碑事件已补记到 event-log');
      console.log('  补录 ID: ' + (backfillResult.uncovered || []).join(', '));
    } else {
      console.log('roadmap 补录: ' + (backfillResult.message || '无需补录'));
    }

    console.log('');
    console.log('对齐完成。运行 sandtable build 更新仪表盘。');
    break;
  }
  case 'check': {
    const { check, printCheck } = require('../check/check');
    const projectRoot = process.argv[3] || process.cwd();
    const report = check(projectRoot);
    printCheck(report);

    // Write JSON report
    const dataDir = path.join(projectRoot, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'check-report.json'), JSON.stringify(report, null, 2));
    process.exit(report.passed ? 0 : 1);
  }
  case 'test': {
    (async function() {
      const fixtureIdx = process.argv.indexOf('--fixture');
      if (fixtureIdx === -1) {
        console.log('用法: sandtable test --fixture <项目路径> [--type scanner|distill|all]');
        console.log('  以指定项目为 golden fixture 运行回归验证');
        console.log('  --type scanner  仅运行 scanner 分类验证 (默认)');
        console.log('  --type distill   仅运行 distill 管线验证');
        console.log('  --type all       运行全部验证');
        process.exit(1);
      }
      const fixturePath = process.argv[fixtureIdx + 1];
      if (!fixturePath) {
        console.log('错误：--fixture 需要指定项目路径');
        process.exit(1);
      }

      const testTypeIdx = process.argv.indexOf('--type');
      const testType = testTypeIdx !== -1 ? process.argv[testTypeIdx + 1] : 'scanner';

      let totalFailed = 0;

      if (testType === 'scanner' || testType === 'all') {
        const scannerScript = require('path').join(__dirname, '..', '..', 'tests', 'run-libero-validation.js');
        if (require('fs').existsSync(scannerScript)) {
          const r = require(scannerScript).run(fixturePath);
          if (r && r.failed) totalFailed += r.failed;
        } else {
          console.log('Scanner test script not found (' + scannerScript + ').');
          totalFailed++;
        }
      }

      if (testType === 'distill' || testType === 'all') {
        const distillScript = require('path').join(__dirname, '..', '..', 'tests', 'run-distill-validation.js');
        if (require('fs').existsSync(distillScript)) {
          try {
            const r = await require(distillScript).run(fixturePath);
            if (r && r.failed) totalFailed += r.failed;
          } catch (e) {
            console.error('Distill test error: ' + e.message);
            totalFailed++;
          }
        } else {
          console.log('Distill test script not found (' + distillScript + ').');
          totalFailed++;
        }
      }

      process.exit(totalFailed > 0 ? 1 : 0);
    })();
    break;
  }
  case 'distill': {
    const arg3 = process.argv[3];
    const projectRoot = (arg3 && !arg3.startsWith('--')) ? arg3 : process.cwd();
    const dryRun = process.argv.indexOf('--dry-run') !== -1;
    const skipReview = process.argv.indexOf('--skip-review') !== -1;
    const full = process.argv.indexOf('--all') !== -1;

    let fileGlobs = null;
    const filesIdx = process.argv.indexOf('--files');
    if (filesIdx !== -1 && process.argv[filesIdx + 1]) {
      fileGlobs = process.argv[filesIdx + 1].split(',').map(function(s) { return s.trim(); });
    }

    const modelIdx = process.argv.indexOf('--model');
    const model = modelIdx !== -1 ? process.argv[modelIdx + 1] : null;

    distill({
      projectRoot: projectRoot,
      files: fileGlobs,
      model: model,
      dryRun: dryRun,
      skipReview: skipReview,
      full: full,
    }).then(function(result) {
      if (result.pendingCount > 0 && !skipReview && !dryRun && process.stdin.isTTY) {
        console.log('');
        console.log('\u26a0 ' + result.pendingCount + ' 条低置信度，进入交互确认...');
        review({ projectRoot: projectRoot });
      }

      if (!dryRun) {
        console.log('\u2713 distill 完成。运行 sandtable build 更新仪表盘。');
      }
    }).catch(function(err) {
      console.error('distill: 执行失败 — ' + err.message);
      process.exit(1);
    });
    break;
  }
  case 'review': {
    const arg3 = process.argv[3];
    const projectRoot = (arg3 && !arg3.startsWith('--')) ? arg3 : process.cwd();
    const listOnly = process.argv.indexOf('--list') !== -1;
    const acceptAll = process.argv.indexOf('--accept-all') !== -1;

    const result = review({
      projectRoot: projectRoot,
      list: listOnly,
      approveId: parseArg(process.argv, '--approve'),
      rejectId: parseArg(process.argv, '--reject'),
      rejectReason: parseArg(process.argv, '--reason'),
      modifyId: parseArg(process.argv, '--modify'),
      modifyTitle: parseArg(process.argv, '--title'),
      modifySummary: parseArg(process.argv, '--summary'),
      acceptAll: acceptAll,
    });
    break;
  }
  case 'summarize': {
    const scanResult = scan(root);
    const missing = scanResult.files.filter(f => !f.hasSummary);
    console.log(JSON.stringify({
      command: 'summarize',
      projectRoot: root,
      totalFiles: scanResult.totalFiles,
      missingCount: missing.length,
      files: missing.map(f => ({
        path: f.path,
        category: f.category,
        elementType: f.elementType,
        title: f.title
      }))
    }, null, 2));
    break;
  }
  case 'version':
    console.log('sandtable v' + VERSION);
    break;
  case 'serve': {
    var port = parseInt(process.argv[3], 10) || 5199;
    var watchMode = process.argv.indexOf('--watch') !== -1;

    // Parse --host (default: 127.0.0.1, safe by default)
    var hostIdx = process.argv.indexOf('--host');
    var host = '127.0.0.1';
    if (hostIdx !== -1 && process.argv[hostIdx + 1] && process.argv[hostIdx + 1].indexOf('--') !== 0) {
      host = process.argv[hostIdx + 1];
    }

    // Parse --token (required when binding to 0.0.0.0)
    var tokenIdx = process.argv.indexOf('--token');
    var token = '';
    var tokenPath = path.join(process.cwd(), '.sandtable', '.token');
    if (tokenIdx !== -1) {
      var nextArg = process.argv[tokenIdx + 1];
      if (nextArg && nextArg.indexOf('--') !== 0) {
        token = nextArg;
        // Persist user-provided token
        try { fs.writeFileSync(tokenPath, token, 'utf-8'); } catch(e) {}
      } else {
        token = require('crypto').randomBytes(16).toString('hex');
        try { fs.writeFileSync(tokenPath, token, 'utf-8'); } catch(e) {}
      }
    }
    if ((host === '0.0.0.0' || host === '::') && !token) {
      // Try to load persisted token first
      try { if (fs.existsSync(tokenPath)) token = fs.readFileSync(tokenPath, 'utf-8').trim(); } catch(e) {}
      if (!token) {
        token = require('crypto').randomBytes(16).toString('hex');
        try { fs.writeFileSync(tokenPath, token, 'utf-8'); } catch(e) {}
      }
      console.log('⚠ 绑定 ' + host + ' 将暴露服务到网络，token: ' + token);
    }

    startServer(process.cwd(), port, true, watchMode, host, token);
    break;
  }
      case 'event-log': {
      // Named flags (v0.3.1+, recommended):
      //   sandtable event-log --type <slug> --title <text> [--subtype <text>] [--impact <level>]
      //                       [--actor <@AI|@user>] [--tags <tags>] [--ref <path>] [--thread <id>]
      //                       [--tokens-in <n> --tokens-out <n>] [--project <path>]
      //
      // Legacy positional (deprecated):
      //   sandtable event-log <typeId> <title> [subtype] [impact] [actor] [tags] [refDoc] [threadId]
      //                       [--tokens <in>,<out>] [--continue <threadId>]

      // Type slug → typeId mapping
      var TYPE_SLUGS = {
        'alignment': '1', 'spec': '2', 'code-change': '3',
        'test': '4', 'approval': '5', 'ops': '6', 'lesson': '7',
      };
      var TYPE_SLUG_NAMES = {
        '1': 'alignment', '2': 'spec', '3': 'code-change',
        '4': 'test', '5': 'approval', '6': 'ops', '7': 'lesson',
      };

      var rawArgs = process.argv.slice(3);

      // Detect mode: if first arg starts with --, use named mode
      var isNamedMode = rawArgs.length > 0 && rawArgs[0].indexOf('--') === 0;

      var typeId, title, subtype, impact, actor, tagsRaw, refDoc, threadId, projectRoot;
      var tokensIn = 0, tokensOut = 0;

      if (isNamedMode) {
        // ---- Named flag mode ----
        var flagMap = {};
        for (var ai = 0; ai < rawArgs.length; ai++) {
          var arg = rawArgs[ai];
          if (arg.indexOf('--') === 0) {
            var key = arg.replace(/^--/, '');
            var val = (ai + 1 < rawArgs.length && rawArgs[ai + 1].indexOf('--') !== 0) ? rawArgs[ai + 1] : 'true';
            flagMap[key] = val;
            if (val !== 'true') ai++;
          }
        }

        var typeSlug = flagMap['type'] || '';
        typeId = TYPE_SLUGS[typeSlug] || '';
        if (!typeId) {
          console.log('错误：--type 必须是以下之一:');
          console.log('  alignment | spec | code-change | test | approval | ops | lesson');
          process.exit(1);
        }

        title = flagMap['title'] || '';
        subtype = flagMap['subtype'] || 'manual';
        impact = flagMap['impact'] || 'medium';
        actor = flagMap['actor'] || 'AI';
        tagsRaw = flagMap['tags'] || '';
        refDoc = flagMap['ref'] || '';
        threadId = flagMap['thread'] || '';
        tokensIn = parseInt(flagMap['tokens-in'], 10) || 0;
        tokensOut = parseInt(flagMap['tokens-out'], 10) || 0;
        projectRoot = flagMap['project'] || process.cwd();

      } else {
        // ---- Legacy positional mode (deprecated) ----
        var contThreadId = null;
        var tokensVal = null;
        var cleanArgs = [];
        for (var ai = 0; ai < rawArgs.length; ai++) {
          if (rawArgs[ai] === '--continue' && ai + 1 < rawArgs.length) {
            contThreadId = rawArgs[ai + 1]; ai++;
          } else if (rawArgs[ai] === '--tokens' && ai + 1 < rawArgs.length) {
            tokensVal = rawArgs[ai + 1]; ai++;
          } else {
            cleanArgs.push(rawArgs[ai]);
          }
        }

        typeId = cleanArgs[0] || '3';
        title = cleanArgs[1] || '';
        subtype = cleanArgs[2] || 'manual';
        impact = cleanArgs[3] || 'medium';
        actor = cleanArgs[4] || 'AI';
        tagsRaw = cleanArgs[5] || '';
        refDoc = cleanArgs[6] || '';
        threadId = contThreadId || cleanArgs[7] || '';
        projectRoot = cleanArgs[8] || process.cwd();

        if (tokensVal) {
          var tokensParts = tokensVal.split(',');
          tokensIn = parseInt(tokensParts[0], 10) || 0;
          tokensOut = parseInt(tokensParts[1], 10) || 0;
        }
      }

      if (!title) {
        if (isNamedMode) {
          console.log('用法: sandtable event-log --type <slug> --title <text> [options]');
          console.log('');
          console.log('必选:');
          console.log('  --type    事件类型: alignment | spec | code-change | test | approval | ops | lesson');
          console.log('  --title   一句话标题');
          console.log('');
          console.log('可选:');
          console.log('  --subtype    子类型 (如 code-done, review-pass, alignment)');
          console.log('  --impact     影响级别: high | medium | low (默认 medium)');
          console.log('  --actor      执行角色: @AI | @user (默认 @AI)');
          console.log('  --tags       逗号分隔标签');
          console.log('  --ref        关联文档路径');
          console.log('  --thread     线程ID (关联同一线程事件)');
          console.log('  --tokens-in  输入 token 数');
          console.log('  --tokens-out 输出 token 数');
          console.log('  --project    项目根目录 (默认当前目录)');
          console.log('');
          console.log('示例:');
          console.log('  sandtable event-log --type code-change --title "完成登录接口" --subtype code-done --impact medium --actor @AI --tags "登录,API" --thread login-dev');
          console.log('  sandtable event-log --type alignment --title "确定JWT方案" --impact high --actor @user');
        } else {
          console.log('用法: sandtable event-log <typeId> <title> [subtype] [impact] [actor] [tags] [refDoc] [threadId]');
          console.log('  typeId: 1=对齐与拍板 2=规格演进 3=代码变更 4=测试与质量 5=审批与交接 6=运维与基建 7=教训沉淀');
          console.log('  (位置参数已弃用，推荐使用 --type --title 命名参数)');
        }
        process.exit(1);
      }

      if (!EVENT_TYPES[typeId]) {
        console.log('错误：--type 无效。有效值: alignment | spec | code-change | test | approval | ops | lesson');
        process.exit(1);
      }

      var sandtableDir = path.join(projectRoot, '.sandtable');
      if (!fs.existsSync(sandtableDir)) fs.mkdirSync(sandtableDir, { recursive: true });

      var tags = tagsRaw ? tagsRaw.split(',').map(function(t) { return t.trim(); }) : [];
      var ref = refDoc ? { doc: refDoc } : {};

      var eventId = 'evt-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);

      var event = {
        id: eventId,
        timestamp: new Date().toISOString(),
        type: EVENT_TYPES[typeId] || '代码变更',
        typeId: typeId,
        subtype: subtype,
        title: title,
        ref: ref,
        impact: impact,
        actor: actor,
        tags: tags,
        threadId: threadId || null,
      };
      event.priority = classifyEventPriority(event);

      // Write event-log.jsonl
      var logPath = path.join(sandtableDir, 'event-log.jsonl');
      fs.appendFileSync(logPath, JSON.stringify(event) + '\n');

      // Write audit log
      var auditPath = path.join(sandtableDir, 'audit.log');
      var auditEntry = JSON.stringify({
        timestamp: event.timestamp,
        command: 'event-log',
        eventId: eventId,
        type: event.type,
        title: title,
        cwd: projectRoot,
      });
      fs.appendFileSync(auditPath, auditEntry + '\n');

      var slugName = TYPE_SLUG_NAMES[typeId] || '';
      console.log('event-log: [' + event.priority + '] ' + event.type + ' — ' + title + (threadId ? ' (thread: ' + threadId + ')' : ''));
      if (!isNamedMode) {
        console.log('  (提示: 位置参数已弃用，下次推荐: --type ' + slugName + ' --title "...")');
      }

      // --tokens-in + --tokens-out: auto-log token usage
      if (tokensIn > 0 || tokensOut > 0) {
        var COST_PER_1K = { input: 0.003, output: 0.006 };
        var tCost = (tokensIn / 1000) * COST_PER_1K.input + (tokensOut / 1000) * COST_PER_1K.output;
        tCost = Math.round(tCost * 10000) / 10000;
        var tokenEntry = {
          timestamp: event.timestamp,
          skill: 'event-log',
          tokensIn: tokensIn,
          tokensOut: tokensOut,
          totalTokens: tokensIn + tokensOut,
          cost: tCost,
          source: 'event-log',
          eventId: eventId,
          note: null,
        };
        var tokenLogPath = path.join(sandtableDir, 'token-log.jsonl');
        fs.appendFileSync(tokenLogPath, JSON.stringify(tokenEntry) + '\n');
        console.log('  token-log: ' + (tokensIn + tokensOut).toLocaleString() + ' tokens (est. ¥' + tCost + ')');
      }
      break;
    }
case 'token-log': {
    var skill = process.argv[3] || '';
    var tokensIn = parseInt(process.argv[4], 10) || 0;
    var tokensOut = parseInt(process.argv[5], 10) || 0;
    var note = process.argv[6] || '';
    var projectRoot = process.argv[7] || process.cwd();

    if (!skill) {
      console.log('用法: sandtable token-log <skill> <tokensIn> <tokensOut> [note] [projectRoot]');
      console.log('  skill: 操作名称（如 build, event-log, scan）');
      console.log('  tokensIn: 输入 token 数');
      console.log('  tokensOut: 输出 token 数');
      process.exit(1);
    }

    var sandtableDir = path.join(projectRoot, '.sandtable');
    if (!fs.existsSync(sandtableDir)) fs.mkdirSync(sandtableDir, { recursive: true });

    var COST_PER_1K = { input: 0.003, output: 0.006 }; // DeepSeek V4 Pro ¥/1K
    var cost = (tokensIn / 1000) * COST_PER_1K.input + (tokensOut / 1000) * COST_PER_1K.output;
    cost = Math.round(cost * 10000) / 10000;

    var entry = {
      timestamp: new Date().toISOString(),
      skill: skill,
      tokensIn: tokensIn,
      tokensOut: tokensOut,
      totalTokens: tokensIn + tokensOut,
      cost: cost,
      note: note || null,
    };

    var logPath = path.join(sandtableDir, 'token-log.jsonl');
    fs.appendFileSync(logPath, JSON.stringify(entry) + '\n');

    // Audit
    var auditPath = path.join(sandtableDir, 'audit.log');
    var auditEntry = JSON.stringify({
      timestamp: entry.timestamp,
      command: 'token-log',
      skill: skill,
      tokensIn: tokensIn,
      tokensOut: tokensOut,
      cwd: projectRoot,
    });
    fs.appendFileSync(auditPath, auditEntry + '\n');

    console.log('token-log: ' + skill + ' — ' + (tokensIn + tokensOut).toLocaleString() + ' tokens (est. $' + cost + ')');
    break;
  }
  case 'uninstall': {
    var applyMode = process.argv.indexOf('--apply') !== -1;
    var dryRun = !applyMode;
    var projectRoot = process.argv[3] || process.cwd();

    // Known sandtable files (relative to project root)
    var knownFiles = [
      '.sandtable/config.json',
      '.sandtable/event-log.jsonl',
      '.sandtable/event-log.errors.jsonl',
      '.sandtable/audit.log',
      '.sandtable/token-log.jsonl',
      '.sandtable/rules.md',
      '.sandtable.json',
      '.cursor/rules/sandtable-event-log.mdc',
      'docs/skills/sandtable-event-log.md',
      '.claude/skills/sandtable-event-log/SKILL.md',
      '.trae/rules/sandtable-event-log.md',
      '.clinerules/sandtable-event-log.md',
      '.github/instructions/sandtable-event-log.instructions.md',
    ];

    var existing = [];
    for (var i = 0; i < knownFiles.length; i++) {
      var fp = path.join(projectRoot, knownFiles[i]);
      if (fs.existsSync(fp)) {
        var stat = fs.statSync(fp);
        existing.push({ rel: knownFiles[i], abs: fp, isDir: stat.isDirectory() });
      }
    }

    // Also check .sandtable/ for any other files
    var sandtableDir = path.join(projectRoot, '.sandtable');
    if (fs.existsSync(sandtableDir)) {
      var entries = fs.readdirSync(sandtableDir);
      for (var i = 0; i < entries.length; i++) {
        var full = path.join(sandtableDir, entries[i]);
        var rel = '.sandtable/' + entries[i];
        // Skip if already in the list
        var alreadyKnown = false;
        for (var j = 0; j < existing.length; j++) {
          if (existing[j].rel === rel) { alreadyKnown = true; break; }
        }
        if (!alreadyKnown) {
          var stat = fs.statSync(full);
          existing.push({ rel: rel, abs: full, isDir: stat.isDirectory() });
        }
      }
    }

    if (existing.length === 0) {
      console.log('未找到 sandtable 创建的文件。');
      break;
    }

    console.log('Sandtable Uninstall — ' + (dryRun ? 'dry-run（预览）' : '执行清理'));
    console.log('项目: ' + projectRoot);
    console.log('');
    console.log('找到 ' + existing.length + ' 个 sandtable 文件/目录:');
    for (var i = 0; i < existing.length; i++) {
      console.log('  ' + (existing[i].isDir ? '[DIR] ' : '[   ] ') + existing[i].rel);
    }

    // Check for sandtable injection markers in main docs
    var mainDocs = ['AGENTS.md', 'CLAUDE.md'];
    var hasInjections = false;
    for (var i = 0; i < mainDocs.length; i++) {
      var docPath = path.join(projectRoot, mainDocs[i]);
      if (fs.existsSync(docPath)) {
        var docContent = fs.readFileSync(docPath, 'utf-8');
        if (docContent.indexOf('<!-- sandtable:begin -->') !== -1) {
          hasInjections = true;
          if (dryRun) {
            console.log('');
            removeFromMainDoc(docPath, true); // dry-run: show diff
          }
        }
      }
    }
    if (!hasInjections) {
      console.log('');
      console.log('主文档中未找到 sandtable 注入标记。');
    }

    // Check for sandtable gitignore block
    var gitignorePath = path.join(projectRoot, '.gitignore');
    if (fs.existsSync(gitignorePath)) {
      var giContent = fs.readFileSync(gitignorePath, 'utf-8');
      if (giContent.indexOf('# sandtable:begin') !== -1) {
        if (dryRun) {
          console.log('');
          removeFromGitignore(projectRoot, true);
        }
      }
    }

    if (dryRun) {
      console.log('');
      console.log('以上为 dry-run 预览。要实际删除，请运行:');
      console.log('  sandtable uninstall --apply');
      console.log('');
      console.log('注意：');
      console.log('  - sandtable 注入标记 (<!-- sandtable:begin/end -->) 可被 uninstall --apply 精确擦除');
      console.log('  - .gitignore 中 sandtable 条目 (# sandtable:begin/end) 也会被移除');
      console.log('  - 如果你在 AGENTS.md/CLAUDE.md 中手动添加了其他 sandtable 内容，请自行删除');
      break;
    }

    // --apply: first clean up injected content from main docs
    for (var i = 0; i < mainDocs.length; i++) {
      var docPath = path.join(projectRoot, mainDocs[i]);
      if (fs.existsSync(docPath)) {
        var removed = removeFromMainDoc(docPath, false);
        if (removed) console.log('  ✓ 从 ' + mainDocs[i] + ' 移除 sandtable 注入块');
      }
    }

    // --apply: remove sandtable gitignore block
    var giRemoved = removeFromGitignore(projectRoot, false);
    if (giRemoved) console.log('  ✓ 从 .gitignore 移除 sandtable 条目');

    // --apply: delete files
    console.log('');
    console.log('正在删除...');
    var deleted = 0;
    var errors = 0;

    // Delete files first, then directories (reverse order so files go before their parent dirs)
    var filesFirst = existing.filter(function(e) { return !e.isDir; });
    var dirsFirst = existing.filter(function(e) { return e.isDir; });

    for (var i = 0; i < filesFirst.length; i++) {
      try {
        fs.unlinkSync(filesFirst[i].abs);
        console.log('  ✓ 删除 ' + filesFirst[i].rel);
        deleted++;
      } catch (e) {
        console.log('  ✗ 删除失败 ' + filesFirst[i].rel + ': ' + e.message);
        errors++;
      }
    }

    // Try to remove directories (may fail if not empty — that's OK)
    for (var i = 0; i < dirsFirst.length; i++) {
      try {
        fs.rmdirSync(dirsFirst[i].abs);
        console.log('  ✓ 删除 ' + dirsFirst[i].rel);
        deleted++;
      } catch (e) {
        // Directory not empty or other error — skip silently
      }
    }

    // Try to remove .sandtable/ if empty
    try {
      fs.rmdirSync(sandtableDir);
    } catch (e) {
      // Not empty or doesn't exist — fine
    }

    console.log('');
    console.log('✓ 完成: 删除 ' + deleted + ' 个, ' + (errors > 0 ? errors + ' 个失败' : '全部成功'));
    console.log('');
    console.log('⚠  如果你在 AGENTS.md/CLAUDE.md 中手动添加了入口行，请自行删除。');
    break;
  }
  case 'help':
  default:
    console.log('sandtable v' + VERSION + ' — AI 编程项目可视化指挥面板\n');
    console.log('用法:');
    console.log('  sandtable init       [--apply] [--lang zh|en]  扫描环境 + 准备规则文件');
    console.log('  sandtable align      [--apply|--skip-all]      管道对齐检查 + 规则注入');
    console.log('  sandtable scan       [projectRoot]             扫描文档目录');
    console.log('  sandtable distill    [projectRoot] [options]    LLM 蒸馏文档 → 结构化事件');
    console.log('  sandtable review     [projectRoot] [options]    人工复核蒸馏结果');
    console.log('  sandtable build      [projectRoot]             生成 data/*.json');
    console.log('  sandtable serve      [port] [--watch] [--host <ip>] [--token <token>]  启动服务 + 打开浏览器');
    console.log('  sandtable check      [projectRoot]             一致性校验');
    console.log('  sandtable test       --fixture <path> [--type scanner|distill|all]  golden fixture 回归测试');
    console.log('  sandtable summarize  [projectRoot]             列出缺少摘要块的文件');
    console.log('  sandtable event-log  <typeId> <title> [...]    记录人机协同事件');
    console.log('  sandtable token-log  <skill> <in> <out> [...]  追加 token 消耗日志');
    console.log('  sandtable uninstall  [--apply]                 清理 sandtable 创建的文件');
    console.log('  sandtable version                              显示版本');
    console.log('  sandtable help                                 显示帮助');
    console.log('');
    console.log('v1.1 新特性 (distill + review):');
    console.log('  - distill: LLM 语义蒸馏替代正则扫描，理解文档内容而非匹配模式');
    console.log('  - review: 低置信度条目交互确认，人工在回路');
    console.log('  - 增量检测：仅蒸馏变更文件，节省 token');
    console.log('  - 三源合并: scan + distill + event-log → 统一时间轴');
    break;
}
