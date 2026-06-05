'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { CONFIDENCE_THRESHOLD } = require('./distill.js');

/**
 * review(config) — Interactive review of pending distill entries.
 *
 * config: {
 *   projectRoot: string,
 *   list: boolean,         // just list, no interaction
 *   approveId: string,     // approve specific entry
 *   rejectId: string,      // reject specific entry
 *   rejectReason: string,  // reason for rejection
 *   modifyId: string,      // modify specific entry
 *   modifyTitle: string,   // new title
 *   modifySummary: string, // new summary
 *   acceptAll: boolean,    // accept all pending
 * }
 *
 * Returns: { action: string, count: number }
 */
function review(config) {
  const projectRoot = config.projectRoot || process.cwd();
  const dataDir = path.join(projectRoot, 'data');
  const pendingPath = path.join(dataDir, 'pending-queue.json');
  const approvedPath = path.join(dataDir, 'distill-approved.jsonl');
  const rejectedPath = path.join(dataDir, 'distill-rejected.jsonl');
  const distillPath = path.join(dataDir, 'distill-data.jsonl');

  const pending = loadPending(pendingPath);
  const distillEntries = loadDistillEntries(distillPath);

  // --list: just show pending items
  if (config.list) {
    return listPending(pending, distillEntries);
  }

  // --approve <id>
  if (config.approveId) {
    return approveEntry(config.approveId, pending, distillEntries, pendingPath, approvedPath);
  }

  // --reject <id>
  if (config.rejectId) {
    return rejectEntry(config.rejectId, config.rejectReason || '', pending, distillEntries, pendingPath, rejectedPath);
  }

  // --modify <id>
  if (config.modifyId) {
    const title = config.modifyTitle || '';
    const summary = config.modifySummary || '';
    return modifyEntry(config.modifyId, title, summary, pending, distillEntries, pendingPath, approvedPath);
  }

  // --accept-all
  if (config.acceptAll) {
    return acceptAll(pending, distillEntries, pendingPath, approvedPath);
  }

  // Interactive mode (requires TTY)
  if (process.stdin.isTTY) {
    return interactiveReview(pending, distillEntries, pendingPath, approvedPath, rejectedPath, projectRoot);
  } else {
    console.log('distill: ' + pending.length + ' 条待确认，运行 sandtable review 逐条处理');
    return { action: 'prompt', count: pending.length };
  }
}

// ---- Non-interactive actions ----

function listPending(pending, entries) {
  if (pending.length === 0) {
    console.log('没有待确认条目。');
    return { action: 'list', count: 0 };
  }

  console.log('待确认 ' + pending.length + ' 条：\n');
  for (let i = 0; i < pending.length; i++) {
    const p = pending[i];
    const entry = findEntry(entries, p.id);
    const title = entry ? entry.title : p.title;
    console.log('  [' + (i + 1) + '/' + pending.length + '] ' + p.id);
    console.log('      类型: ' + (entry ? entry.type : '?') + ' · 置信度: ' + (p.confidence || '?'));
    console.log('      内容: ' + title);
    console.log('      跳过次数: ' + p.skipCount);
    console.log('      来源: ' + (p.source || '?'));
    console.log('');
  }
  return { action: 'list', count: pending.length };
}

function approveEntry(id, pending, entries, pendingPath, approvedPath) {
  const idx = findByKey(pending, id);
  if (idx === -1) {
    console.log('未找到条目: ' + id);
    return { action: 'error', count: 0 };
  }

  const item = pending[idx];
  const entry = findEntry(entries, id);

  // Write to approved
  const approvedLine = entry ? JSON.stringify(entry) : JSON.stringify(item);
  fs.appendFileSync(approvedPath, approvedLine + '\n');

  // Remove from pending
  pending.splice(idx, 1);
  fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));

  console.log('已批准: ' + id);
  return { action: 'approve', count: 1 };
}

function rejectEntry(id, reason, pending, entries, pendingPath, rejectedPath) {
  const idx = findByKey(pending, id);
  if (idx === -1) {
    console.log('未找到条目: ' + id);
    return { action: 'error', count: 0 };
  }

  const item = pending[idx];
  // Write to rejected log
  fs.appendFileSync(rejectedPath, JSON.stringify({
    id: item.id,
    reason: reason || '(未提供原因)',
    source: item.source,
    rejectedAt: new Date().toISOString(),
  }) + '\n');

  // Remove from pending
  pending.splice(idx, 1);
  fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));

  console.log('已驳回: ' + id + (reason ? ' — ' + reason : ''));
  return { action: 'reject', count: 1 };
}

function modifyEntry(id, title, summary, pending, entries, pendingPath, approvedPath) {
  const idx = findByKey(pending, id);
  if (idx === -1) {
    console.log('未找到条目: ' + id);
    return { action: 'error', count: 0 };
  }

  const item = pending[idx];
  const entry = findEntry(entries, id);

  if (entry) {
    if (title) entry.title = title;
    if (summary) entry.summary = summary;
    entry.reviewedBy = 'user';
  }

  // Write modified entry to approved
  const approvedLine = entry ? JSON.stringify(entry) : JSON.stringify(item);
  fs.appendFileSync(approvedPath, approvedLine + '\n');

  // Remove from pending
  pending.splice(idx, 1);
  fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));

  console.log('已修改并批准: ' + id);
  return { action: 'modify', count: 1 };
}

function acceptAll(pending, entries, pendingPath, approvedPath) {
  let count = 0;
  for (let i = 0; i < pending.length; i++) {
    const entry = findEntry(entries, pending[i].id);
    if (entry) {
      fs.appendFileSync(approvedPath, JSON.stringify(entry) + '\n');
      count++;
    }
  }
  fs.writeFileSync(pendingPath, JSON.stringify([], null, 2));
  console.log('已批准全部 ' + count + ' 条待确认记录');
  return { action: 'acceptAll', count: count };
}

// ---- Interactive Mode ----

function interactiveReview(pending, entries, pendingPath, approvedPath, rejectedPath, projectRoot) {
  if (pending.length === 0) {
    console.log('没有待确认条目。');
    return { action: 'interactive', count: 0 };
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let idx = 0;
  let processed = 0;

  console.log('');
  console.log('  ⚠ 待确认 ' + pending.length + ' 条（连续跳过 3 次将自动确认）');
  console.log('');

  function askNext() {
    if (idx >= pending.length) {
      console.log('');
      console.log('全部处理完毕。已处理 ' + processed + ' 条。');
      rl.close();
      return;
    }

    const item = pending[idx];
    const entry = findEntry(entries, item.id);
    const title = entry ? entry.title : item.title;
    const type = entry ? entry.type : '?';

    console.log('─────────────────────────────────────────────');
    console.log('  [' + (idx + 1) + '/' + pending.length + '] \uD83D\uDCC4 ' + (item.source || '?'));
    console.log('');
    console.log('    类型: ' + type + ' · 置信度 ' + (item.confidence || '?'));
    console.log('    内容: ' + title);
    console.log('');
    console.log('    → 接受(a)  修改(m)  跳过(s/\u00D7' + item.skipCount + ')  查看原文(v) ?');

    rl.question('  ', function(answer) {
      const a = answer.trim().toLowerCase();

      if (a === 'a') {
        // Accept
        if (entry) {
          fs.appendFileSync(approvedPath, JSON.stringify(entry) + '\n');
        }
        pending.splice(idx, 1);
        fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));
        processed++;
        console.log('    ✓ 已接受');
        // Don't advance idx since we removed current
      } else if (a === 'm') {
        // Modify
        rl.question('    新标题 (回车保持原标题): ', function(newTitle) {
          rl.question('    新摘要 (回车保持原摘要): ', function(newSummary) {
            if (entry) {
              if (newTitle.trim()) entry.title = newTitle.trim();
              if (newSummary.trim()) entry.summary = newSummary.trim();
              entry.reviewedBy = 'user';
              fs.appendFileSync(approvedPath, JSON.stringify(entry) + '\n');
            }
            pending.splice(idx, 1);
            fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));
            processed++;
            console.log('    ✓ 已修改并接受');
            askNext();
          });
        });
        return;
      } else if (a === 's') {
        // Skip
        item.skipCount = (item.skipCount || 0) + 1;
        if (item.skipCount >= 3) {
          // Auto-accept after 3 skips
          if (entry) {
            fs.appendFileSync(approvedPath, JSON.stringify(entry) + '\n');
          }
          pending.splice(idx, 1);
          console.log('    ✓ 已跳过 3 次，自动确认');
        } else {
          idx++;
          console.log('    → 已跳过 (×' + item.skipCount + ')，下次 review 继续追问');
        }
        fs.writeFileSync(pendingPath, JSON.stringify(pending, null, 2));
      } else if (a === 'v') {
        // View source
        viewSource(item.source, projectRoot);
        rl.question('    按回车继续...', function() {
          askNext();
        });
        return;
      } else {
        console.log('    无效输入，请选择 a/m/s/v');
        askNext();
        return;
      }

      askNext();
    });
  }

  askNext();

  // Keep the process alive for async questions
  return new Promise(function(resolve) {
    rl.on('close', function() {
      resolve({ action: 'interactive', count: processed });
    });
  });
}

// ---- Helpers ----

function loadPending(pendingPath) {
  try {
    if (fs.existsSync(pendingPath)) {
      return JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
    }
  } catch (e) { /* ignore */ }
  return [];
}

function loadDistillEntries(distillPath) {
  const entries = {};
  try {
    if (fs.existsSync(distillPath)) {
      const lines = fs.readFileSync(distillPath, 'utf8').split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.id) entries[obj.id] = obj;
        } catch (e) { /* skip */ }
      }
    }
  } catch (e) { /* ignore */ }
  return entries;
}

function findEntry(entries, id) {
  return entries[id] || null;
}

function findByKey(pending, id) {
  for (let i = 0; i < pending.length; i++) {
    if (pending[i].id === id) return i;
  }
  return -1;
}

function viewSource(source, projectRoot) {
  if (!source) {
    console.log('    (无来源信息)');
    return;
  }
  // source format: "file.md:10-15"
  const parts = source.split(':');
  const filePath = parts[0];
  let startLine = 1;
  let endLine = 20;

  if (parts[1]) {
    const range = parts[1].split('-');
    startLine = Math.max(1, parseInt(range[0]) - 2 || 1);
    endLine = startLine + (parseInt(range[1]) || 20) - (parseInt(range[0]) || 1) + 4;
  }

  console.log('');
  console.log('    ── ' + filePath + ':' + startLine + '-' + endLine + ' ──');

  try {
    const fullPath = path.join(projectRoot, filePath);
    if (fs.existsSync(fullPath)) {
      const lines = fs.readFileSync(fullPath, 'utf8').split('\n');
      const showStart = Math.max(0, startLine - 1);
      const showEnd = Math.min(lines.length, endLine);
      for (let i = showStart; i < showEnd; i++) {
        const marker = (i + 1 >= (parseInt(parts[1]) || 1) && i + 1 <= (parseInt(parts[1].split('-')[1]) || endLine)) ? '>' : ' ';
        console.log('    ' + marker + ' ' + String(i + 1).padStart(3) + ' | ' + lines[i]);
      }
    } else {
      console.log('    (文件不存在: ' + fullPath + ')');
    }
  } catch (e) {
    console.log('    (读取失败: ' + e.message + ')');
  }
  console.log('');
}

module.exports = { review };
