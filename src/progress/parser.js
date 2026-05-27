#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { globToRegex } = require('../contract/loader');

// ---- Parse a Markdown table anchored at a specific heading ----
function parseTableAtAnchor(content, anchor) {
  const lines = content.split('\n');
  let inTarget = false;
  let header = null;
  const rows = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect anchor heading (e.g. "## 5.2")
    if (anchor && line.trim().startsWith(anchor)) {
      inTarget = true;
      continue;
    }

    // Stop at next same-level or higher heading
    if (inTarget && /^##\s/.test(line) && !line.trim().startsWith(anchor)) {
      if (rows.length > 0) break;
      inTarget = false;  // No table found in this section, stop looking
    }
    if (inTarget && /^#\s/.test(line) && rows.length > 0) break;

    if (!inTarget) continue;

    // Parse table rows
    const trimmed = line.trim();
    if (/^\|.+\|$/.test(trimmed) && !/^\|[-| ]+\|$/.test(trimmed)) {
      if (!header) {
        header = trimmed.split('|').map(c => c.trim()).filter(Boolean);
      } else {
        const cols = trimmed.split('|').map(c => c.trim()).filter(Boolean);
        if (cols.length >= 2) {
          const row = {};
          header.forEach((h, idx) => { row[h] = cols[idx] || ''; });
          rows.push(row);
        }
      }
    } else if (!/^\|[-| ]+\|$/.test(trimmed)) {
      // Non-table line — reset header if we're past the table
      if (header && rows.length > 0) break;
      header = null;
    }
  }

  return { header, rows };
}

// ---- Normalize status string to standard enum ----
function normalizeStatus(rawStatus, statusMap) {
  if (!rawStatus) return 'pending';

  const trimmed = rawStatus.trim();

  // Direct match in map
  if (statusMap && statusMap[trimmed]) return statusMap[trimmed];

  // Pattern match in map keys
  if (statusMap) {
    for (const [key, value] of Object.entries(statusMap)) {
      if (trimmed.includes(key.replace(/[*_]/g, ''))) return value;
    }
  }

  // Built-in fallback patterns
  if (/✅|completed|complete|完成|完工/i.test(trimmed)) return 'completed';
  if (/⏳|in.progress|进行中|next/i.test(trimmed)) return 'in_progress';
  if (/🚫|blocked|阻塞/i.test(trimmed)) return 'blocked';
  if (/❌|cancel|取消/i.test(trimmed)) return 'cancelled';

  return 'pending';
}

// ---- Parse progress from a table source ----
function parseTableSource(source, projectRoot) {
  const { file, anchor } = source;
  const filePath = path.join(projectRoot, file);
  if (!fs.existsSync(filePath)) return null;

  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const { header, rows } = parseTableAtAnchor(fileContent, anchor || null);

  if (!header || rows.length === 0) return null;

  return { header, rows };
}

// ---- Parse progress from a statusLine source ----
function parseStatusLineSource(source, projectRoot) {
  const results = [];

  if (source.file) {
    // Single file mode
    const filePath = path.join(projectRoot, source.file);
    if (!fs.existsSync(filePath)) return results;

    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const { regex, itemPattern, statusMap } = source.statusLinePattern || {};

    if (!regex) return results;
    const re = new RegExp(regex, 'g');

    for (const line of lines) {
      let match;
      while ((match = re.exec(line)) !== null) {
        const itemId = match[1] || '';
        const statusRaw = match[2] || match[0];
        results.push({
          id: itemId,
          status: normalizeStatus(statusRaw, statusMap)
        });
      }
    }
  } else if (source.glob) {
    // Multi-file glob mode
    const re = globToRegex(source.glob);

    // Walk docs/ for matching files
    function walk(dir) {
      const out = [];
      if (!fs.existsSync(dir)) return out;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          out.push(...walk(full));
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
          out.push(full);
        }
      }
      return out;
    }

    const docsDir = path.join(projectRoot, 'docs');
    const allFiles = walk(docsDir);

    const { regex: sRegex, itemPattern: sItemPattern, statusMap } = source.statusLinePattern || {};
    if (!sRegex) return results;

    for (const filePath of allFiles) {
      const rel = path.relative(projectRoot, filePath).replace(/\\/g, '/');
      if (!re.test(rel)) continue;

      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');

      // Extract date from filename
      const dateMatch = path.basename(filePath).match(/(\d{4}-\d{2}-\d{2})/);
      const date = dateMatch ? dateMatch[1] : null;

      for (const line of lines) {
        // Look for status line: "> **状态**：..." or "> **状态**: ..."
        if (/^\s*>\s*\*\*状态\*\*[：:]/.test(line)) {
          const statusRaw = line.replace(/^\s*>\s*\*\*状态\*\*[：:]\s*/, '').trim();
          // Extract item ID from file content
          let itemId = '';
          if (sItemPattern) {
            const itemRe = new RegExp(sItemPattern, 'g');
            // Search context around the status line
            const ctxStart = Math.max(0, lines.indexOf(line) - 5);
            const ctxEnd = Math.min(lines.length, lines.indexOf(line) + 5);
            const ctx = lines.slice(ctxStart, ctxEnd).join('\n');
            let itemMatch;
            while ((itemMatch = itemRe.exec(ctx)) !== null) {
              // Prefer capture group if present, otherwise full match
              itemId = itemMatch[1] || itemMatch[0];
              break; // Take first match
            }
          }
          if (!itemId && date) itemId = path.basename(filePath, '.md');

          results.push({
            id: itemId || path.basename(filePath, '.md'),
            status: normalizeStatus(statusRaw, statusMap),
            date: date,
            source: rel
          });
          break; // One status per file
        }
      }
    }
  }

  return results;
}

// ---- Build tracks from progressSources config ----
function buildTracks(progressSources, projectRoot) {
  const sources = progressSources || [];
  const tracks = [];

  for (const ps of sources) {
    const track = {
      id: ps.track,
      label: ps.label || ps.track,
      source: ps.source,
      phases: []
    };

    if (ps.source && ps.tableMap) {
      // Table source (e.g. execution-plan §5.2)
      const parsed = parseTableSource(ps.source, projectRoot);
      if (parsed) {
        const { rows } = parsed;
        const { milestoneCol, taskCol, titleCol, actorCol, statusCol, batchCol } = ps.tableMap;
        const statusMap = ps.statusNormalize || {};
        const hierarchyRules = ps.hierarchyRules || {};

        // Separate milestone rows from task rows
        const parentPattern = hierarchyRules.parentPattern
          ? new RegExp(hierarchyRules.parentPattern)
          : null;
        const childPattern = hierarchyRules.childPattern
          ? new RegExp(hierarchyRules.childPattern)
          : null;

        const milestones = [];
        let currentMilestone = null;

        for (const row of rows) {
          const id = (row[milestoneCol] || '').trim();
          if (!id) continue;

          if (parentPattern && parentPattern.test(id)) {
            // This is a milestone row
            currentMilestone = {
              id: id,
              name: (row[titleCol] || id).trim(),
              status: normalizeStatus(row[statusCol], statusMap),
              batch: batchCol ? (row[batchCol] || '').trim() : '',
              tasks: []
            };
            milestones.push(currentMilestone);
          } else if (childPattern && childPattern.test(id) && currentMilestone) {
            // This is a task row — attach to current milestone
            currentMilestone.tasks.push({
              id: id,
              title: (row[titleCol] || id).trim(),
              status: normalizeStatus(row[statusCol], statusMap),
              actor: actorCol ? (row[actorCol] || '').trim() : ''
            });
          }
        }

        // Sort milestones: extract number from ID for ordering
        milestones.sort((a, b) => {
          const na = parseInt(a.id.replace(/[^0-9]/g, '')) || 0;
          const nb = parseInt(b.id.replace(/[^0-9]/g, '')) || 0;
          return na - nb;
        });

        track.phases = milestones;
      }
    } else if (ps.source && ps.statusLinePattern) {
      // StatusLine source (e.g. decision files)
      const items = parseStatusLineSource(ps.source, projectRoot);
      for (const item of items) {
        track.phases.push({
          id: item.id,
          name: item.id,
          status: item.status,
          date: item.date,
          source: item.source,
          tasks: []
        });
      }
    }

    tracks.push(track);
  }

  // Extract current node from execution-plan content
  let currentNode = null;
  const epSource = sources.find(ps =>
    ps.source && ps.source.file &&
    ps.source.file.includes('execution-plan')
  );
  if (epSource) {
    const fp = path.join(projectRoot, epSource.source.file);
    if (fs.existsSync(fp)) {
      const content = fs.readFileSync(fp, 'utf-8');
      const cnMatch = content.match(/当前节点[：:]\s*(T\d+)/);
      if (cnMatch) currentNode = cnMatch[1];
    }
  }

  return { tracks, currentNode };
}

module.exports = {
  parseTableAtAnchor, normalizeStatus,
  parseTableSource, parseStatusLineSource, buildTracks
};
