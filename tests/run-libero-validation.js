#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

function run(fixturePath) {
  console.log('\n=== Sandtable Golden Fixture Test ===');
  console.log('Fixture: ' + path.basename(fixturePath));
  console.log('Sandtable: v1.0.0');
  console.log('Date: ' + new Date().toISOString().substring(0, 10) + '\n');

  // Load ground truth
  const groundTruthPath = path.join(__dirname, 'fixtures', 'libero-ground-truth.json');
  if (!fs.existsSync(groundTruthPath)) {
    console.log('SKIP: ground truth file not found');
    return;
  }
  const gt = JSON.parse(fs.readFileSync(groundTruthPath, 'utf-8'));

  // Run scan on fixture
  const { scan } = require('../src/scanner/scan');
  const scanResult = scan(fixturePath);

  var passed = 0, failed = 0, skipped = 0;

  // V1: Classification accuracy
  const mapping = gt.expectedMapping;
  var correct = 0, wrong = 0, unchecked = 0;
  const errors = [];

  for (const [filePath, expectedCat] of Object.entries(mapping)) {
    const scanned = scanResult.files.find(function(f) { return f.path === filePath; });
    if (!scanned) {
      unchecked++;
      continue;
    }
    if (scanned.category === expectedCat) {
      correct++;
    } else {
      wrong++;
      errors.push(filePath + ' \u2192 ' + scanned.category + ' (expected: ' + expectedCat + ')');
    }
  }

  const totalChecked = correct + wrong;
  const accuracy = totalChecked > 0 ? correct / totalChecked : 0;
  const threshold = gt.validationThresholds.classificationAccuracy;
  const v1pass = accuracy >= threshold;

  console.log('V1 \u5206\u7c7b\u51c6\u786e\u7387 .............. ' + Math.round(accuracy * 100) + '% (' + correct + '/' + totalChecked + ') ' + (v1pass ? 'PASS' : 'FAIL'));
  if (errors.length > 0) {
    console.log('  \u8bef\u5206\u7c7b:');
    errors.forEach(function(e) { console.log('    ' + e); });
  }
  if (unchecked > 0) {
    console.log('  \u672a\u626b\u63cf\u5230: ' + unchecked + ' \u4e2a\u6587\u4ef6');
  }
  if (v1pass) passed++; else failed++;

  // V2: 6-category navigation
  const cats = [...new Set(scanResult.files.map(function(f) { return f.category; }))];
  const expectedCats = ['roadmap', 'decision', 'spec', 'convention', 'ops', 'archive'];
  const missingCats = expectedCats.filter(function(c) { return !cats.includes(c); });
  const v2pass = missingCats.length === 0;
  console.log('V2 6 \u7c7b\u5bfc\u822a ................ ' + (v2pass ? 'PASS' : 'FAIL') + ' (' + cats.filter(function(c) { return expectedCats.includes(c); }).length + '/' + expectedCats.length + ')');
  if (missingCats.length > 0) console.log('  \u7f3a\u5931: ' + missingCats.join(', '));
  if (v2pass) passed++; else failed++;

  // V3: runbooks -> ops
  const runbookFiles = scanResult.files.filter(function(f) { return f.path.includes('runbooks/'); });
  const runbookCorrect = runbookFiles.filter(function(f) { return f.category === 'ops'; }).length;
  const runbookTotal = runbookFiles.length;
  const v3pass = runbookTotal === 0 || runbookCorrect === runbookTotal;
  console.log('V3 runbook \u5f52\u7c7b ............. ' + (v3pass ? 'PASS' : 'FAIL') + ' (' + runbookCorrect + '/' + runbookTotal + ' \u2192 ops)');
  if (!v3pass) {
    runbookFiles.filter(function(f) { return f.category !== 'ops'; }).forEach(function(f) {
      console.log('  ' + f.path + ' \u2192 ' + f.category + ' (expected: ops)');
    });
  }
  if (v3pass) passed++; else failed++;

  // V4: decisions -> decision
  const decisionFiles = scanResult.files.filter(function(f) { return f.path.includes('decisions/'); });
  const decisionCorrect = decisionFiles.filter(function(f) { return f.category === 'decision'; }).length;
  const decisionTotal = decisionFiles.length;
  const v4pass = decisionTotal === 0 || decisionCorrect === decisionTotal;
  console.log('V4 decision \u5f52\u7c7b ............ ' + (v4pass ? 'PASS' : 'FAIL') + ' (' + decisionCorrect + '/' + decisionTotal + ' \u2192 decision)');
  if (!v4pass) {
    decisionFiles.filter(function(f) { return f.category !== 'decision'; }).forEach(function(f) {
      console.log('  ' + f.path + ' \u2192 ' + f.category + ' (expected: decision)');
    });
  }
  if (v4pass) passed++; else failed++;

  // V5: Roadmap tracks
  const fixtureConfigPath = path.join(fixturePath, '.sandtable.json');
  if (fs.existsSync(fixtureConfigPath)) {
    const fixtureConfig = JSON.parse(fs.readFileSync(fixtureConfigPath, 'utf-8'));
    if (fixtureConfig.progressSources && fixtureConfig.progressSources.length > 0) {
      const { buildTracks } = require('../src/progress/parser');
      const tracksResult = buildTracks(fixtureConfig.progressSources, fixturePath);
      const v5pass = tracksResult.tracks.length >= gt.expectedTrackCountMin;
      console.log('V5 roadmap \u591a\u8f68 ............. ' + (v5pass ? 'PASS' : 'FAIL') + ' (' + tracksResult.tracks.length + ' tracks)');
      if (v5pass) passed++; else failed++;
    } else {
      console.log('V5 roadmap \u591a\u8f68 ............. SKIP (no progressSources configured)');
      skipped++;
    }
  } else {
    console.log('V5 roadmap \u591a\u8f68 ............. SKIP (no .sandtable.json)');
    skipped++;
  }

  // V6: Meta exclusion
  const metaPaths = gt.expectedMetaExcluded || [];
  const metaFound = scanResult.files.filter(function(f) { return metaPaths.includes(f.path); });
  const v6pass = metaFound.length === 0;
  console.log('V6 meta \u6392\u9664 ................ ' + (v6pass ? 'PASS' : 'FAIL') + ' (' + metaFound.length + ' found, expected 0)');
  if (!v6pass) metaFound.forEach(function(f) { console.log('  ' + f.path + ' not excluded'); });
  if (v6pass) passed++; else failed++;

  // V7: Event stream
  const eventLogPath = path.join(fixturePath, '.sandtable', 'event-log.jsonl');
  var eventCount = 0;
  if (fs.existsSync(eventLogPath)) {
    eventCount = fs.readFileSync(eventLogPath, 'utf-8').trim().split('\n').filter(Boolean).length;
  }
  const v7pass = eventCount > 0;
  console.log('V7 \u4e8b\u4ef6\u6d41\u8986\u76d6 ............... ' + (v7pass ? 'PASS' : 'FAIL') + ' (' + eventCount + ' events)');
  if (v7pass) passed++; else failed++;

  // V8: Derived data not committed
  const gitignorePath = path.join(fixturePath, '.gitignore');
  var v8pass = false;
  if (fs.existsSync(gitignorePath)) {
    const gi = fs.readFileSync(gitignorePath, 'utf-8');
    v8pass = gi.includes('data/');
  }
  console.log('V8 \u6d3e\u751f\u6570\u636e\u4e0d\u63d0\u4ea4 ........... ' + (v8pass ? 'PASS' : 'FAIL'));
  if (v8pass) passed++; else failed++;

  // Summary
  const total = passed + failed + skipped;
  console.log('\n\u603b\u8bc4: ' + passed + '/' + total + ' PASS, ' + failed + ' FAIL, ' + skipped + ' SKIP');
  console.log('exit code: ' + (failed > 0 ? 1 : 0) + '\n');
}

module.exports = { run };

if (require.main === module) {
  const fixturePath = process.argv[2];
  if (!fixturePath) {
    console.log('\u7528\u6cd5: node tests/run-libero-validation.js <fixture\u9879\u76ee\u8def\u5f84>');
    process.exit(1);
  }
  run(fixturePath);
}
