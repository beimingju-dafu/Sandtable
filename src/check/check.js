#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { scan } = require('../scanner/scan');
const { loadContract } = require('../contract/loader');
const { buildTracks } = require('../progress/parser');

function check(projectRoot) {
  try {
    const results = [];
    const { contract, config } = loadContract(projectRoot);
    const scanResult = scan(projectRoot);

    // Check 1: Classification completeness
    const unclassified = scanResult.files.filter(f => f.category === 'unknown');
    results.push({
      id: 'classification',
      status: unclassified.length === 0 ? 'pass' : 'warning',
      detail: unclassified.length > 0
        ? unclassified.length + ' files unclassified: ' + unclassified.map(f => f.path).slice(0, 10).join(', ') + (unclassified.length > 10 ? '...' : '')
        : 'All files classified'
    });

    // Check 2: MECE completeness
    const catCounts = {};
    for (const f of scanResult.files) {
      catCounts[f.category] = (catCounts[f.category] || 0) + 1;
    }
    const emptyCats = (contract.categories || []).filter(c => !catCounts[c.id]);
    results.push({
      id: 'mece',
      status: emptyCats.length === 0 ? 'pass' : 'warning',
      detail: emptyCats.length > 0
        ? 'Empty categories: ' + emptyCats.map(c => c.label).join(', ')
        : 'All categories have files'
    });

    // Check 3: Progress consistency (if progressSources configured)
    const progressSources = config._progressSources || [];
    if (progressSources.length > 0) {
      const { tracks } = buildTracks(progressSources, projectRoot);
      results.push({
        id: 'progress',
        status: 'pass',
        detail: tracks.length + ' tracks parsed'
      });

      // Check for status conflicts between tracks
      const conflicts = [];
      for (let i = 0; i < tracks.length; i++) {
        for (let j = i + 1; j < tracks.length; j++) {
          const idsA = new Set(tracks[i].phases.map(p => p.id));
          for (const phase of tracks[j].phases) {
            if (idsA.has(phase.id)) {
              const other = tracks[i].phases.find(p => p.id === phase.id);
              if (other && other.status !== phase.status) {
                conflicts.push(phase.id + ': ' + tracks[i].id + '=' + other.status + ' vs ' + tracks[j].id + '=' + phase.status);
              }
            }
          }
        }
      }
      if (conflicts.length > 0) {
        results.push({
          id: 'consistency',
          status: 'warning',
          detail: 'Status conflicts: ' + conflicts.join('; ')
        });
      }
    }

    // Check 4: SUMMARY coverage
    const withSummary = scanResult.files.filter(f => f.hasSummary).length;
    const total = scanResult.files.length;
    const pct = Math.round(withSummary / Math.max(total, 1) * 100);
    results.push({
      id: 'summary',
      status: pct > 20 ? 'pass' : 'info',
      detail: withSummary + '/' + total + ' (' + pct + '%) files have SUMMARY'
    });

    // Check 5: Meta exclusion
    results.push({
      id: 'exclusion',
      status: 'pass',
      detail: (scanResult.metaExcluded || 0) + ' meta files excluded'
    });

    // Overall
    const hasWarning = results.some(r => r.status === 'warning');
    const hasError = results.some(r => r.status === 'error');

    return {
      passed: !hasWarning && !hasError,
      project: path.basename(projectRoot),
      timestamp: new Date().toISOString(),
      results
    };
  } catch (e) {
    return {
      passed: false,
      project: path.basename(projectRoot),
      timestamp: new Date().toISOString(),
      results: [{
        id: 'fatal',
        status: 'error',
        detail: 'Check failed: ' + e.message
      }]
    };
  }
}

// Human-readable output
function printCheck(report) {
  console.log('\n=== Sandtable Check ===');
  for (const r of report.results) {
    const icon = r.status === 'pass' ? '\u2713' : r.status === 'warning' ? '\u26A0' : '\u2717';
    console.log(icon + ' ' + r.id + ': ' + r.detail);
  }
  console.log('\nexit code: ' + (report.passed ? 0 : 1));
}

module.exports = { check, printCheck };

if (require.main === module) {
  const root = process.argv[2] || process.cwd();
  const report = check(root);
  printCheck(report);

  // Write JSON report
  const dataDir = path.join(root, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'check-report.json'), JSON.stringify(report, null, 2));
  process.exit(report.passed ? 0 : 1);
}
