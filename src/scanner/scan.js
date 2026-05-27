#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { loadContract, classifyFile } = require('../contract/loader');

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

// ---- Exclusion list ----
function applyExclusions(files, excludeConfig, projectRoot) {
  if (!excludeConfig) return files;

  const patternRes = (excludeConfig.patterns || []).map(p => globToRegex(p));
  const pathPrefixes = (excludeConfig.paths || []).map(p => {
    const abs = require('path').resolve(projectRoot, p).replace(/\\/g, '/');
    return abs;
  });

  return files.filter(f => {
    const rp = f.relative || f.path;
    for (const re of patternRes) {
      if (re.test(rp)) return false;
    }
    const full = (f.full || require('path').resolve(projectRoot, f.path || '')).replace(/\\/g, '/');
    for (const prefix of pathPrefixes) {
      if (full.startsWith(prefix)) return false;
    }
    return true;
  });
}

// ---- Config loading ----
function loadConfig(projectRoot) {
  const configPath = path.join(projectRoot, '.sandtable.json');
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch { /* ignore */ }
  }
  return null;
}

// ---- File walking ----
function walkMd(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMd(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

// ---- SUMMARY block extraction ----
function extractSummary(content) {
  const match = content.match(/<!--\s*SUMMARY\s*([\s\S]*?)\s*-->/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

// ---- Time info extraction (hour precision) ----
function extractTimeInfo(content, filename, fileModified) {
  const mtimeISO = new Date(fileModified).toISOString();

  // 1. Date from filename: YYYY-MM-DD format → set to noon local
  const dateInName = filename.match(/(\d{4}-\d{2}-\d{2})/);
  if (dateInName) return { date: dateInName[1] + 'T12:00:00+08:00', dateSource: 'filename' };

  // 2. Date from content (first YYYY-MM-DD occurrence) → set to noon local
  const dateInContent = content.match(/(\d{4}-\d{2}-\d{2})/);
  if (dateInContent) return { date: dateInContent[1] + 'T12:00:00+08:00', dateSource: 'content' };

  // 3. Fall back to file modification time (already has hour precision)
  return { date: mtimeISO, dateSource: 'mtime' };
}

// ---- Build display categories from contract ----
function buildDisplayCategories(contract) {
  if (!contract || !contract.categories) return {};
  const result = {};
  for (const cat of contract.categories) {
    result[cat.id] = {
      label: cat.label,
      elementTypes: [],
      defaultHidden: cat.defaultHidden || false
    };
  }
  return result;
}

// ---- Main scan ----
function scan(projectRoot) {
  const { contract, config } = loadContract(projectRoot);
  const mdFiles = walkMd(projectRoot);

  let fileEntries = mdFiles.map(f => ({
    full: f,
    relative: path.relative(projectRoot, f).replace(/\\/g, '/'),
  }));

  // Apply exclusion list
  fileEntries = applyExclusions(fileEntries, config._exclude, projectRoot);

  const files = [];
  const metaFiles = [];

  for (const fe of fileEntries) {
    const f = fe.full;
    const relative = fe.relative;
    const filename = path.basename(f);
    const stat = fs.statSync(f);
    const content = fs.readFileSync(f, 'utf-8');
    const summary = extractSummary(content);

    // docContract-driven classification
    const classification = classifyFile(relative, contract, summary);

    if (!classification || classification.isMeta) {
      metaFiles.push({ path: relative, reason: classification ? 'meta' : 'excluded' });
      continue;
    }

    const { category, elementType } = classification;

    // Extract time info
    const timeInfo = extractTimeInfo(content, filename, stat.mtime.toISOString());

    // H1 title
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1] : filename.replace(/\.md$/, '');

    // Determine kind: roadmap, decision, todo → primary; others → secondary
    const kind = (category === 'roadmap' || category === 'decision' || category === 'todo')
      ? 'primary' : 'secondary';

    files.push({
      path: relative,
      filename,
      category,
      kind,
      elementType,
      type: elementType,
      title,
      size: stat.size,
      modified: stat.mtime.toISOString(),
      date: timeInfo.date,
      dateSource: timeInfo.dateSource,
      hasSummary: summary !== null,
      summary: summary || null,
    });
  }

  const primaryCount = files.filter(f => f.kind === 'primary').length;
  const secondaryCount = files.filter(f => f.kind === 'secondary').length;

  return {
    scannedAt: new Date().toISOString(),
    projectRoot,
    totalFiles: files.length,
    primaryCount,
    secondaryCount,
    filesWithSummary: files.filter(f => f.hasSummary).length,
    categories: [...new Set(files.map(f => f.category))],
    elementTypes: [...new Set(files.map(f => f.elementType))],
    metaExcluded: metaFiles.length,
    files,
  };
}

module.exports = {
  scan, walkMd, extractSummary, extractTimeInfo,
  applyExclusions, loadConfig, buildDisplayCategories,
  classifyFile: require('../contract/loader').classifyFile
};

if (require.main === module) {
  const root = process.argv[2] || process.cwd();
  const result = scan(root);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
