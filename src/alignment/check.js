'use strict';

const fs = require('fs');
const path = require('path');
const { CATEGORY_TEMPLATES } = require('./templates');

// ====== Discover harness rules from CLAUDE.md / AGENTS.md ======
function discoverHarnessRules(content) {
  const rules = {};
  const catIds = Object.keys(CATEGORY_TEMPLATES);
  const claudeMd = content || '';

  for (let i = 0; i < catIds.length; i++) {
    const catId = catIds[i];
    const template = CATEGORY_TEMPLATES[catId];

    // Check 1: alignment markers (sandtable:align:category)
    const markerRe = new RegExp('<!--\\s*sandtable:align:' + catId + '\\s*-->');
    const hasMarker = markerRe.test(claudeMd);

    // Check 2: event-log examples matching category tags
    const tags = template.eventLogArgs.tags || [];
    let hasEventExample = false;
    for (let t = 0; t < tags.length; t++) {
      if (claudeMd.indexOf('--tags') !== -1 && claudeMd.indexOf(tags[t]) !== -1) {
        hasEventExample = true;
        break;
      }
    }

    // Check 3: section heading matching category label
    const labelLower = template.label.toLowerCase();
    const hasHeading = claudeMd.toLowerCase().indexOf(labelLower) !== -1;

    const found = hasMarker || hasEventExample || hasHeading;
    let source = null;
    if (hasMarker) source = 'alignment-marker';
    else if (hasEventExample) source = 'event-log-example';
    else if (hasHeading) source = 'section-heading';

    rules[catId] = { found, source, details: found ? 'CLAUDE.md 中存在相关规则或引用' : 'CLAUDE.md 中未找到 ' + template.label + ' 相关规则' };
  }

  return rules;
}

// ====== Discover document content on disk ======
function discoverDocsContent(projectRoot, contract) {
  const content = {};
  const categories = (contract && contract.categories) ? contract.categories : [];

  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];
    const catId = (typeof cat === 'string') ? cat : (cat.id || cat.label || '');
    if (!catId) continue;

    const paths = cat.paths || cat.path || [];
    const pathList = Array.isArray(paths) ? paths : [paths];

    let hasContent = false;
    for (let p = 0; p < pathList.length; p++) {
      const glob = pathList[p].replace(/\*\*/g, '').replace(/\*/g, '');
      const dirPath = path.join(projectRoot, glob);
      const parentDir = glob.endsWith('/') ? path.join(projectRoot, glob) : path.dirname(dirPath);

      try {
        if (fs.existsSync(parentDir)) {
          const entries = fs.readdirSync(parentDir);
          const mdFiles = entries.filter(function(f) { return f.endsWith('.md'); });
          if (mdFiles.length > 0) {
            hasContent = true;
            break;
          }
        }
      } catch (e) {
        // Directory doesn't exist or can't be read
      }
    }

    content[catId] = hasContent;
  }

  return content;
}

// ====== Extract contract paths from docContract config ======
function extractContractPaths(config) {
  const contractPaths = {};
  const contract = config && config.docContract;
  if (!contract || !contract.categories) return contractPaths;

  for (let i = 0; i < contract.categories.length; i++) {
    const cat = contract.categories[i];
    const catId = cat.id || cat.label || '';
    if (!catId) continue;
    const paths = cat.paths || cat.path || [];
    contractPaths[catId] = {
      configured: true,
      paths: Array.isArray(paths) ? paths : [paths],
    };
  }
  return contractPaths;
}

// ====== Discover custom categories present in project but not in defaults ======
function discoverCustomCategories(contractPaths) {
  const custom = [];
  const defaultIds = Object.keys(CATEGORY_TEMPLATES);

  for (let catId in contractPaths) {
    if (defaultIds.indexOf(catId) === -1) {
      custom.push({
        id: catId,
        label: catId,
        detectedFrom: '.sandtable.json docContract',
        suggestion: '项目自定义分类，需要手动配置蒸馏模板和日志规则。',
      });
    }
  }

  return custom;
}

// ====== Main alignment check ======
function checkAlignment(projectRoot, config, contract) {
  const catIds = Object.keys(CATEGORY_TEMPLATES);
  const categories = {};

  // Read CLAUDE.md content
  let claudeMdContent = '';
  const claudeMdPath = path.join(projectRoot, 'CLAUDE.md');
  if (fs.existsSync(claudeMdPath)) {
    try { claudeMdContent = fs.readFileSync(claudeMdPath, 'utf-8'); } catch (e) { /* ignore */ }
  }

  // Also check AGENTS.md
  const agentsMdPath = path.join(projectRoot, 'AGENTS.md');
  if (fs.existsSync(agentsMdPath)) {
    try { claudeMdContent += '\n' + fs.readFileSync(agentsMdPath, 'utf-8'); } catch (e) { /* ignore */ }
  }

  const harnessRules = discoverHarnessRules(claudeMdContent);
  const contractPaths = extractContractPaths(config);
  const docsContent = discoverDocsContent(projectRoot, contract);

  let allAligned = true;

  for (let i = 0; i < catIds.length; i++) {
    const catId = catIds[i];
    const template = CATEGORY_TEMPLATES[catId];
    const rule = harnessRules[catId] || { found: false, source: null, details: '未检测' };
    const cp = contractPaths[catId] || { configured: false, paths: [] };
    const hasContent = docsContent[catId] !== undefined ? docsContent[catId] : false;

    let status;
    if (rule.found && cp.configured && hasContent) {
      status = 'aligned';
    } else if (!rule.found && !cp.configured && !hasContent) {
      status = 'gap_both_missing';
      allAligned = false;
    } else if (!rule.found) {
      status = 'gap_project_missing';
      allAligned = false;
    } else if (!cp.configured) {
      status = 'gap_sandtable_missing';
      allAligned = false;
    } else {
      // Has rule and contract but no content — minor gap, harness is ready
      status = 'gap_content_missing';
    }

    categories[catId] = {
      status: status,
      label: template.label,
      contractLookup: cp,
      harnessRule: rule,
      distillTemplate: {
        type: catId,
        action: catId === 'decision' || catId === 'event' ? 'new' : 'upsert',
      },
      hasContent: hasContent,
      why: template.why,
      how: template.how,
      eventLogExample: template.eventLogArgs.example,
      ruleTemplate: template.ruleTemplate,
    };
  }

  const customCategories = discoverCustomCategories(contractPaths);

  return {
    aligned: allAligned && customCategories.length === 0,
    checkedAt: new Date().toISOString(),
    sandtableVersion: require('../../package.json').version,
    categories: categories,
    customCategories: customCategories,
  };
}

// ====== Build dashboard-consumable alignment output ======
function buildDashboardAlignment(report) {
  const cats = {};
  let uncheckedCount = 0;

  for (let catId in report.categories) {
    const cat = report.categories[catId];
    cats[catId] = {
      label: cat.label,
      status: cat.status,
      display: cat.status !== 'gap_both_missing' || cat.contractLookup.configured,
    };
    if (cat.status !== 'aligned') uncheckedCount++;
  }

  // Generate AI prompt for both-missing gaps
  let promptForAI = '';
  const missingGaps = [];
  for (let catId in report.categories) {
    if (report.categories[catId].status === 'gap_both_missing') {
      missingGaps.push('  - ' + report.categories[catId].label + ': ' + report.categories[catId].why);
    }
  }
  if (missingGaps.length > 0) {
    promptForAI = '我需要为项目配置 Sandtable 日志记录规则。以下分类在项目中尚未建立约束：\n' +
      missingGaps.join('\n') + '\n\n' +
      '请帮我逐条确认是否需要添加，确认后运行 sandtable align --apply 完成对齐。';
  }

  return {
    aligned: report.aligned,
    categories: cats,
    uncheckedCount: uncheckedCount,
    promptForAI: promptForAI || null,
  };
}

// ====== Backfill roadmap milestone events from distill data ======
function backfillRoadmapEvents(projectRoot) {
  const distillPath = path.join(projectRoot, 'data', 'distill-data.jsonl');
  const eventLogPath = path.join(projectRoot, '.sandtable', 'event-log.jsonl');
  const auditPath = path.join(projectRoot, '.sandtable', 'audit.log');
  const sandtableDir = path.join(projectRoot, '.sandtable');

  if (!fs.existsSync(distillPath)) return { backfilled: 0, message: '无 distill 数据，跳过补录' };

  // Read distill entries
  const distillLines = fs.readFileSync(distillPath, 'utf-8').split('\n').filter(Boolean);
  const roadmapEntries = [];
  for (let i = 0; i < distillLines.length; i++) {
    try {
      const de = JSON.parse(distillLines[i]);
      if (de.type === 'roadmap' && de.id) roadmapEntries.push(de);
    } catch (e) { /* skip */ }
  }

  if (roadmapEntries.length === 0) return { backfilled: 0, message: '无 roadmap 条目' };

  // Read existing event tags
  const existingMIds = new Set();
  if (fs.existsSync(eventLogPath)) {
    const eventLines = fs.readFileSync(eventLogPath, 'utf-8').split('\n').filter(Boolean);
    for (let i = 0; i < eventLines.length; i++) {
      try {
        const ev = JSON.parse(eventLines[i]);
        if (ev.tags) {
          for (let t = 0; t < ev.tags.length; t++) {
            const tag = ev.tags[t];
            if (/^M\d+$/.test(tag)) existingMIds.add(tag);
          }
        }
      } catch (e) { /* skip */ }
    }
  }

  // Find uncovered milestones
  const uncovered = [];
  for (let i = 0; i < roadmapEntries.length; i++) {
    const de = roadmapEntries[i];
    if (!existingMIds.has(de.id)) {
      uncovered.push(de);
    }
  }

  if (uncovered.length === 0) return { backfilled: 0, message: '所有里程碑已有对应事件，无需补录' };

  // Generate backfill events
  if (!fs.existsSync(sandtableDir)) fs.mkdirSync(sandtableDir, { recursive: true });

  const EVENT_TYPES = {
    '1': '对齐与拍板', '2': '规格演进', '3': '代码变更',
    '4': '测试与质量', '5': '审批与交接', '6': '运维与基建', '7': '教训沉淀',
  };

  let count = 0;
  for (let i = 0; i < uncovered.length; i++) {
    const de = uncovered[i];
    const eventId = 'evt-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8) + '-' + count;
    const event = {
      id: eventId,
      timestamp: new Date().toISOString(),
      type: EVENT_TYPES['1'],
      typeId: '1',
      subtype: 'milestone',
      title: de.id + ': ' + de.title + ' — ' + (de.status || 'unknown'),
      ref: { doc: de.source ? de.source.replace(/:\d+-\d+$/, '') : 'docs/plan/milestones.md' },
      impact: de.status === 'completed' ? 'high' : 'medium',
      actor: '@AI',
      tags: ['roadmap', de.parent || '', de.id, 'backfill'],
      threadId: 'roadmap-backfill',
    };
    event.priority = '必记'; // 对齐与拍板类型 = 必记

    fs.appendFileSync(eventLogPath, JSON.stringify(event) + '\n');
    fs.appendFileSync(auditPath, JSON.stringify({
      timestamp: event.timestamp,
      command: 'align --apply (backfill)',
      eventId: eventId,
      type: event.type,
      title: event.title,
      cwd: projectRoot,
    }) + '\n');
    count++;
  }

  return { backfilled: count, uncovered: uncovered.map(function(d) { return d.id; }) };
}

module.exports = {
  checkAlignment,
  discoverHarnessRules,
  discoverDocsContent,
  discoverCustomCategories,
  buildDashboardAlignment,
  backfillRoadmapEvents,
};
