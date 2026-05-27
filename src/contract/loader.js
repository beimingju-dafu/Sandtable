#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

// ---- Glob to Regex ----
function globToRegex(pattern) {
  let re = '';
  const parts = pattern.split('/');
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) re += '\\/';
    if (parts[i] === '**') {
      re += '.*';
    } else {
      let seg = parts[i]
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\?/g, '.')
        .replace(/\*/g, '[^/]*');
      re += seg;
    }
  }
  if (pattern.endsWith('/**')) {
    re += '(?:\\/.*)?';
  }
  return new RegExp('^' + re + '$', 'i');
}

// ---- Load contract: user config > built-in default ----
function loadContract(projectRoot) {
  const configPath = path.join(projectRoot, '.sandtable.json');
  let userContract = null;

  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (config.docContract) {
        userContract = config.docContract;
      }
      config._progressSources = config.progressSources || [];
      config._events = config.events || { gitLog: true, maxGitLogEntries: 100 };
      config._exclude = config.exclude || null;
      return { contract: userContract, config };
    } catch (e) {
      // Config parse error — fall through to default
    }
  }

  // Fallback: built-in default contract
  const defaultPath = path.join(__dirname, 'default-contract.json');
  const defaultContract = JSON.parse(fs.readFileSync(defaultPath, 'utf-8'));
  return {
    contract: defaultContract,
    config: {
      _progressSources: [],
      _events: { gitLog: true, maxGitLogEntries: 100 },
      _exclude: null
    }
  };
}

// ---- Classify a single file by docContract ----
// Returns { category, elementType, isMeta } or null if excluded
function classifyFile(relativePath, contract, summaryBlock) {
  if (!contract) return null;

  // 1. Check meta exclusion
  const meta = contract.meta || [];
  for (const m of meta) {
    const re = globToRegex(m);
    if (re.test(relativePath)) {
      return { category: 'meta', elementType: 'meta', isMeta: true };
    }
  }

  // 2. SUMMARY block explicit category override (highest priority)
  if (summaryBlock && summaryBlock.category) {
    const cat = contract.categories.find(c => c.id === summaryBlock.category);
    if (cat) {
      return {
        category: cat.id,
        elementType: summaryBlock.type || 'unknown',
        isMeta: false
      };
    }
  }

  // 3. Longest-match glob across all category paths
  let bestMatch = null;
  let bestLen = 0;

  for (const cat of contract.categories) {
    for (const pat of (cat.paths || [])) {
      const re = globToRegex(pat);
      if (re.test(relativePath)) {
        if (pat.length > bestLen) {
          bestLen = pat.length;
          bestMatch = cat;
        }
      }
    }
  }

  if (bestMatch) {
    return {
      category: bestMatch.id,
      elementType: inferElementType(relativePath, bestMatch.id),
      isMeta: false
    };
  }

  // 4. Unknown
  return { category: 'unknown', elementType: 'unknown', isMeta: false };
}

// ---- Infer elementType from category + path ----
function inferElementType(relativePath, category) {
  const rp = relativePath.toLowerCase();
  const map = {
    roadmap: [
      { test: /roadmap|execution-plan/, type: 'roadmap' },
      { test: /bug-collect/, type: 'backlog' },
      { test: /phase/, type: 'phase' }
    ],
    decision: [
      { test: /\d{4}-\d{2}-\d{2}/, type: 'decision' },
      { test: /refactor/i, type: 'refactor' }
    ],
    spec: [
      { test: /intents?\//, type: 'intent' },
      { test: /refactors?\//, type: 'refactor' },
      { test: /testing\//, type: 'spec' },
      { test: /prompts?\//, type: 'prompt' },
      { test: /template/, type: 'template' },
      { test: /architecture/, type: 'spec' }
    ],
    convention: [
      { test: /skills?\//, type: 'convention' },
      { test: /agents?\//, type: 'convention' },
      { test: /AGENTS\.md|CLAUDE\.md/, type: 'convention' }
    ],
    ops: [
      { test: /runbooks?\//, type: 'runbook' }
    ],
    archive: [
      { test: /journal/, type: 'journal' },
      { test: /plans?\//, type: 'plan_doc' },
      { test: /handover/, type: 'handover' }
    ]
  };

  const rules = map[category] || [];
  for (const rule of rules) {
    if (rule.test.test(rp)) return rule.type;
  }
  return category;
}

// ---- Get ordered list of categories for UI ----
function getCategoryList(contract) {
  if (!contract) return [];
  return [...contract.categories].sort((a, b) => a.order - b.order);
}

// ---- Check if a file path should be excluded ----
function isExcluded(relativePath, excludeConfig) {
  if (!excludeConfig) return false;
  const patternRes = (excludeConfig.patterns || []).map(p => globToRegex(p));
  for (const re of patternRes) {
    if (re.test(relativePath)) return true;
  }
  return false;
}

module.exports = {
  loadContract, classifyFile, getCategoryList,
  isExcluded, globToRegex, inferElementType
};
