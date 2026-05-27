#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

// ---- Glob to Regex ----
const regexCache = {};

function globToRegex(pattern) {
  if (regexCache[pattern]) return regexCache[pattern];

  let re = '';
  const parts = pattern.split('/');
  let skipSep = false;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === '**') {
      if (i === 0 && parts.length > 1) {
        // Leading ** with more parts: match zero or more leading directories
        re += '(?:.*\\/)?';
        skipSep = true;
      } else if (i > 0 && i < parts.length - 1) {
        // Middle **: required / + optional wildcard dirs including trailing /
        re += '\\/(?:.*\\/)?';
        skipSep = true;
      } else {
        if (i > 0) re += '\\/';
        re += '.*';
      }
    } else {
      if (i > 0 && !skipSep) {
        re += '\\/';
      }
      skipSep = false;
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
  // Case-insensitive matching for cross-platform compatibility
  const regex = new RegExp('^' + re + '$', 'i');
  regexCache[pattern] = regex;
  return regex;
}

// ---- Load contract: user config > built-in default ----
function loadContract(projectRoot) {
  const configPath = path.join(projectRoot, '.sandtable.json');
  let userContract = null;

  let config = {
    _progressSources: [],
    _events: { gitLog: true, maxGitLogEntries: 100 },
    _exclude: null
  };

  if (fs.existsSync(configPath)) {
    try {
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (config.docContract) {
        userContract = config.docContract;
      }
      config._progressSources = config.progressSources || [];
      config._events = config.events || { gitLog: true, maxGitLogEntries: 100 };
      config._exclude = config.exclude || null;
    } catch (e) {
      // Config parse error — fall through to default
      console.warn('sandtable: .sandtable.json parse error, using default contract —', e.message);
    }
  }

  // Fallback: built-in default contract when no user contract found
  if (!userContract) {
    const defaultPath = path.join(__dirname, 'default-contract.json');
    userContract = JSON.parse(fs.readFileSync(defaultPath, 'utf-8'));
  }

  return { contract: userContract, config };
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

// ---- Element type inference map (module-level to avoid re-creation) ----
const ELEMENT_TYPE_MAP = {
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

// ---- Infer elementType from category + path ----
function inferElementType(relativePath, category) {
  const rp = relativePath.toLowerCase();
  const rules = ELEMENT_TYPE_MAP[category] || [];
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
