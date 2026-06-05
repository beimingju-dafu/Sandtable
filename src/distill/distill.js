'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { SYSTEM_PROMPT, buildUserPrompt } = require('./prompt-templates.js');

const DEFAULT_FILES = ['docs/**/*.md', 'CLAUDE.md', 'AGENTS.md', 'README.md'];
const MAX_FILE_SIZE = 100 * 1024; // 100KB per file
const CONFIDENCE_THRESHOLD = 0.7; // below this → pending queue

/**
 * distill(config) — LLM document distillation
 *
 * config: {
 *   projectRoot: string,
 *   files: string[],        // file globs (default: DEFAULT_FILES)
 *   model: string,          // LLM model (default: 'claude-sonnet-4-6')
 *   dryRun: boolean,        // preview only, no write
 *   skipReview: boolean,    // skip interactive review prompt
 *   full: boolean,          // full rescan (skip incremental detection)
 *   conventions: object,    // from conventions.json, injected into prompt
 * }
 *
 * Returns: {
 *   entries: [{type, action, ...}],
 *   pendingCount: number,
 *   filesProcessed: number,
 *   hashCache: object,
 * }
 */
async function distill(config) {
  const projectRoot = config.projectRoot || process.cwd();
  const model = config.model || 'claude-sonnet-4-6';
  const fileGlobs = config.files || DEFAULT_FILES;
  const dryRun = !!config.dryRun;
  const skipReview = !!config.skipReview;
  const full = !!config.full;
  const conventions = config.conventions || loadConventions(projectRoot);
  const dataDir = path.join(projectRoot, 'data');

  // 1. Resolve files from globs
  const resolvedFiles = resolveFiles(projectRoot, fileGlobs);
  if (resolvedFiles.length === 0) {
    console.log('distill: 没有找到匹配的文档文件');
    return { entries: [], pendingCount: 0, filesProcessed: 0, hashCache: {} };
  }

  // 2. Incremental detection
  const hashCachePath = path.join(dataDir, '.distill-hashes.json');
  const hashCache = loadHashCache(hashCachePath);
  let filesToProcess;

  if (full) {
    filesToProcess = resolvedFiles;
    console.log('distill: 全量模式 — ' + filesToProcess.length + ' 个文件');
  } else {
    const diff = detectChanges(resolvedFiles, hashCache);
    filesToProcess = diff.changed;
    if (diff.new.length > 0) {
      console.log('distill: 新增 ' + diff.new.length + ' 个文件');
      filesToProcess = filesToProcess.concat(diff.new);
    }
    if (diff.unchanged.length > 0) {
      console.log('distill: ' + diff.unchanged.length + ' 个文件未变更，跳过');
    }
    if (filesToProcess.length === 0) {
      console.log('distill: 所有文件未变更，无需蒸馏');
      return { entries: [], pendingCount: 0, filesProcessed: 0, hashCache };
    }
  }

  console.log('distill: 准备蒸馏 ' + filesToProcess.length + ' 个文件');

  // 3. Read file contents
  const fileContents = [];
  for (let i = 0; i < filesToProcess.length; i++) {
    const fp = filesToProcess[i];
    try {
      const content = fs.readFileSync(fp, 'utf8');
      if (content.length <= MAX_FILE_SIZE) {
        fileContents.push({ path: fp, content: content });
      } else {
        console.warn('distill: 跳过过大文件 ' + fp + ' (' + content.length + ' bytes)');
      }
    } catch (e) {
      console.warn('distill: 无法读取 ' + fp + ': ' + e.message);
    }
  }

  if (fileContents.length === 0) {
    console.log('distill: 无可处理的文件内容');
    return { entries: [], pendingCount: 0, filesProcessed: 0, hashCache };
  }

  // 4. Build prompt
  const userPrompt = buildUserPrompt(fileContents, conventions);

  // 5. Build the message for LLM
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ];

  // 6. Run LLM distillation
  console.log('distill: 调用 LLM 蒸馏 ' + fileContents.length + ' 个文件 ...');

  let responseText;
  if (dryRun) {
    console.log('[dry-run] Prompt 字符数: ' + JSON.stringify(messages).length);
    return { entries: [], pendingCount: 0, filesProcessed: fileContents.length, hashCache };
  }

  try {
    responseText = await callLLM(messages, model);
    if (!responseText) {
      throw new Error('LLM 返回空响应');
    }
  } catch (e) {
    console.error('distill: LLM 调用失败: ' + e.message);
    return { entries: [], pendingCount: 0, filesProcessed: 0, hashCache };
  }

  // 7. Parse JSONL output
  const { entries, parseErrors } = parseJSONL(responseText);
  if (parseErrors > 0) {
    console.warn('distill: ' + parseErrors + ' 行解析失败');
  }
  console.log('distill: 提炼出 ' + entries.length + ' 条记录');

  // 8. Separate high/low confidence → pending queue
  let pendingCount = 0;
  const pendingQueue = [];
  const pendingPath = path.join(dataDir, 'pending-queue.json');

  for (let i = 0; i < entries.length; i++) {
    if ((entries[i].confidence || 1) < CONFIDENCE_THRESHOLD) {
      pendingQueue.push({
        id: entries[i].id || ('auto-' + i),
        source: entries[i].source || '',
        title: entries[i].title || '',
        confidence: entries[i].confidence,
        skipCount: 0,
        createdAt: new Date().toISOString(),
      });
      pendingCount++;
    }
  }

  // 9. Write outputs
  if (!dryRun) {
    // Distill data
    const distillPath = path.join(dataDir, 'distill-data.jsonl');
    const jsonlText = entries.map(function(e) { return JSON.stringify(e); }).join('\n') + '\n';
    appendOrOverwrite(distillPath, jsonlText, full);

    // Pending queue
    const existingPending = loadPendingQueue(pendingPath);
    const mergedPending = mergePendingQueue(existingPending, pendingQueue);
    fs.writeFileSync(pendingPath, JSON.stringify(mergedPending, null, 2));

    // Hash cache
    const newHashCache = updateHashCache(hashCache, filesToProcess);
    fs.writeFileSync(hashCachePath, JSON.stringify(newHashCache, null, 2));

    console.log('distill: 写入 ' + distillPath + ' (' + entries.length + ' 条)');
    if (pendingCount > 0) {
      console.log('distill: ' + pendingCount + ' 条置信度低于 ' + CONFIDENCE_THRESHOLD + '，进入待审队列');
    }
  }

  return {
    entries: entries,
    pendingCount: pendingCount,
    filesProcessed: fileContents.length,
    hashCache: hashCache,
  };
}

// ---- LLM Call (multi-provider) ----
async function callLLM(messages, model) {
  // -- Provider 1: Anthropic (if ANTHROPIC_API_KEY is set) --
  const anthropicKey = readKey('ANTHROPIC_API_KEY', '.anthropic', 'credentials');
  if (anthropicKey) {
    try {
      const Anthropic = require('@anthropic-ai/sdk');
      const client = new Anthropic({ apiKey: anthropicKey });
      const response = await client.messages.create({
        model: model || 'claude-sonnet-4-6',
        max_tokens: 8192,
        system: messages[0].content,
        messages: messages.slice(1).map(function(m) {
          return { role: 'user', content: m.content };
        }),
      });
      if (response.content && response.content[0] && response.content[0].text) {
        return response.content[0].text;
      }
      throw new Error('Anthropic 响应格式异常');
    } catch (e) {
      console.warn('distill: Anthropic 调用失败: ' + e.message);
    }
  }

  // -- Provider 2: DeepSeek (OpenAI-compatible, if DEEPSEEK_API_KEY is set) --
  const deepseekKey = readKey('DEEPSEEK_API_KEY', '.deepseek', 'credentials');
  if (deepseekKey) {
    try {
      const baseURL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
      const resp = await fetch(baseURL + '/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + deepseekKey },
        body: JSON.stringify({
          model: resolveModel(model, 'deepseek', 'deepseek-chat'),
          messages: [
            { role: 'system', content: messages[0].content },
            { role: 'user', content: messages[1].content },
          ],
          max_tokens: 8192,
          temperature: 0.1,
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error('DeepSeek HTTP ' + resp.status + ': ' + errText.substring(0, 200));
      }
      const data = await resp.json();
      if (data.choices && data.choices[0] && data.choices[0].message) {
        return data.choices[0].message.content;
      }
      throw new Error('DeepSeek 响应格式异常');
    } catch (e) {
      console.warn('distill: DeepSeek 调用失败: ' + e.message);
    }
  }

  // -- Provider 3: Generic OpenAI-compatible (if OPENAI_API_KEY is set) --
  const openaiKey = readKey('OPENAI_API_KEY', '.openai', 'credentials');
  if (openaiKey) {
    try {
      const baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com';
      const resp = await fetch(baseURL + '/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + openaiKey },
        body: JSON.stringify({
          model: resolveModel(model, 'openai', 'gpt-4o'),
          messages: [
            { role: 'system', content: messages[0].content },
            { role: 'user', content: messages[1].content },
          ],
          max_tokens: 8192,
          temperature: 0.1,
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error('OpenAI HTTP ' + resp.status + ': ' + errText.substring(0, 200));
      }
      const data = await resp.json();
      if (data.choices && data.choices[0] && data.choices[0].message) {
        return data.choices[0].message.content;
      }
      throw new Error('OpenAI 响应格式异常');
    } catch (e) {
      console.warn('distill: OpenAI 调用失败: ' + e.message);
    }
  }

  // No provider configured → fallback: print prompt
  console.log('');
  console.log('====== 蒸馏提示词（未检测到 API key，复制到 Claude Code 执行）======');
  console.log('');
  console.log('设置方式: export ANTHROPIC_API_KEY=... 或 DEEPSEEK_API_KEY=... 或 OPENAI_API_KEY=...');
  console.log('');
  console.log(messages[0].content);
  console.log('');
  console.log('--- 用户提示词 ---');
  console.log('');
  console.log(messages[1].content.substring(0, 500) + '...(truncated)');
  console.log('');
  console.log('====== 提示词结束 ======');

  return null;
}

// Resolve model: if user specified a model, use it; otherwise use provider default.
// If the passed model looks like it belongs to another provider, swap to default.
function resolveModel(model, provider, defaultModel) {
  if (model && model.indexOf(provider) !== -1) return model;
  // Generic/custom model passed, or one from another provider — use default
  if (model && model.indexOf('claude') === -1 && model.indexOf('gpt') === -1 && model.indexOf('deepseek') === -1) return model;
  return defaultModel;
}

// Read API key: env var first, then credentials file
function readKey(envName, dirName, fileName) {
  // 1. Environment variable
  const envVal = process.env[envName];
  if (envVal) return envVal;

  // 2. Credentials file
  try {
    const homeDir = process.env.HOME || process.env.USERPROFILE || '';
    const credsPath = path.join(homeDir, dirName, fileName);
    if (fs.existsSync(credsPath)) {
      const creds = fs.readFileSync(credsPath, 'utf8');
      const match = creds.match(/api_key\s*[=:]\s*(\S+)/);
      if (match) return match[1];
    }
  } catch (e) { /* ignore */ }

  return null;
}

// ---- JSONL Parser ----
function parseJSONL(text) {
  const entries = [];
  let parseErrors = 0;
  const lines = text.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type && obj.title) {
        entries.push(obj);
      }
    } catch (e) {
      parseErrors++;
    }
  }

  return { entries: entries, parseErrors: parseErrors };
}

// ---- File Resolution ----
function resolveFiles(projectRoot, globs) {
  const files = [];
  for (let i = 0; i < globs.length; i++) {
    matchGlob(projectRoot, globs[i], files);
  }
  // Deduplicate + sort
  const seen = new Set();
  const result = [];
  for (let i = 0; i < files.length; i++) {
    if (!seen.has(files[i])) {
      seen.add(files[i]);
      result.push(files[i]);
    }
  }
  return result.sort();
}

function matchGlob(baseDir, pattern, out) {
  // Expand dir wildcards
  const parts = pattern.split('/');
  _matchDir(baseDir, parts, 0, out);
}

function _matchDir(currentDir, parts, idx, out) {
  if (idx >= parts.length) return;

  const part = parts[idx];
  const isLast = (idx === parts.length - 1);

  if (part === '**') {
    // **: recurse into all subdirectories
    if (isLast) {
      // ** as last component: match all files
      _collectFiles(currentDir, out);
    } else {
      // ** in middle: skip and continue from next part
      const nextParts = parts.slice(idx + 1);
      // Match at current level (zero intermediate dirs)
      _matchDir(currentDir, nextParts, 0, out);
      // Match in subdirs with one level
      try {
        const subs = fs.readdirSync(currentDir);
        for (let i = 0; i < subs.length; i++) {
          const subPath = path.join(currentDir, subs[i]);
          if (isDir(subPath)) {
            _matchDir(subPath, parts, idx, out); // keep ** same level
          }
        }
      } catch (e) { /* skip inaccessible */ }
    }
    return;
  }

  if (isLast) {
    // Last part: file pattern
    if (!isDir(currentDir)) return;
    try {
      const entries = fs.readdirSync(currentDir);
      for (let i = 0; i < entries.length; i++) {
        const full = path.join(currentDir, entries[i]);
        if (isFile(full) && _filenameMatch(entries[i], part)) {
          out.push(full);
        }
      }
    } catch (e) { /* skip */ }
  } else {
    // Middle part: directory pattern
    if (!isDir(currentDir)) return;
    try {
      const entries = fs.readdirSync(currentDir);
      for (let i = 0; i < entries.length; i++) {
        const full = path.join(currentDir, entries[i]);
        if (isDir(full) && _filenameMatch(entries[i], part)) {
          _matchDir(full, parts, idx + 1, out);
        }
      }
    } catch (e) { /* skip */ }
  }
}

function _filenameMatch(filename, pattern) {
  // Simple glob: *.md, foo*, *bar*, etc.
  const re = new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
  return re.test(filename);
}

function _collectFiles(dir, out) {
  if (!isDir(dir)) return;
  try {
    const entries = fs.readdirSync(dir);
    for (let i = 0; i < entries.length; i++) {
      const full = path.join(dir, entries[i]);
      if (isFile(full)) {
        out.push(full);
      } else if (isDir(full)) {
        _collectFiles(full, out);
      }
    }
  } catch (e) { /* skip */ }
}

function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch (e) { return false; }
}
function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch (e) { return false; }
}

// ---- Hash Cache ----
function loadHashCache(hashPath) {
  try {
    if (fs.existsSync(hashPath)) {
      return JSON.parse(fs.readFileSync(hashPath, 'utf8'));
    }
  } catch (e) { /* ignore */ }
  return {};
}

function detectChanges(files, hashCache) {
  const changed = [];
  const unchanged = [];
  const newFiles = [];

  for (let i = 0; i < files.length; i++) {
    const fp = files[i];
    try {
      const content = fs.readFileSync(fp, 'utf8');
      const hash = crypto.createHash('md5').update(content).digest('hex');
      if (!hashCache[fp]) {
        newFiles.push(fp);
        hashCache[fp] = hash;
      } else if (hashCache[fp] !== hash) {
        changed.push(fp);
        hashCache[fp] = hash;
      } else {
        unchanged.push(fp);
      }
    } catch (e) {
      changed.push(fp); // can't read → treat as changed
    }
  }

  return { changed, unchanged, new: newFiles };
}

function updateHashCache(hashCache, files) {
  const updated = Object.assign({}, hashCache);
  for (let i = 0; i < files.length; i++) {
    try {
      const content = fs.readFileSync(files[i], 'utf8');
      updated[files[i]] = crypto.createHash('md5').update(content).digest('hex');
    } catch (e) { /* skip */ }
  }
  return updated;
}

// ---- Pending Queue ----
function loadPendingQueue(pendingPath) {
  try {
    if (fs.existsSync(pendingPath)) {
      return JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
    }
  } catch (e) { /* ignore */ }
  return [];
}

function mergePendingQueue(existing, incoming) {
  const map = {};
  // Index existing
  for (let i = 0; i < existing.length; i++) {
    map[existing[i].id] = existing[i];
  }
  // Merge incoming
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i];
    if (map[item.id]) {
      // Already in queue, keep the existing skipCount
      // But update confidence and source if changed
      const existing = map[item.id];
      if (existing.source !== item.source) {
        // Source file changed → reset skipCount
        existing.skipCount = 0;
        existing.source = item.source;
        existing.confidence = item.confidence;
        existing.title = item.title;
        existing.createdAt = item.createdAt;
      }
    } else {
      map[item.id] = item;
    }
  }
  // Return as array
  const result = [];
  for (const key in map) {
    result.push(map[key]);
  }
  return result.sort(function(a, b) {
    return a.confidence - b.confidence; // lowest confidence first
  });
}

// ---- Helpers ----
function loadConventions(projectRoot) {
  const convPath = path.join(projectRoot, 'data', 'conventions.json');
  try {
    if (fs.existsSync(convPath)) {
      const data = JSON.parse(fs.readFileSync(convPath, 'utf8'));
      if (data.configured) return data;
    }
  } catch (e) { /* ignore */ }
  return null;
}

function appendOrOverwrite(filePath, text, overwrite) {
  if (overwrite || !fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, text);
  } else {
    fs.appendFileSync(filePath, text);
  }
}

module.exports = { distill, CONFIDENCE_THRESHOLD, parseJSONL, detectChanges, mergePendingQueue };
