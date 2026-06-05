'use strict';

/**
 * Distill prompt templates — LLM system + user prompts for document distillation.
 */

// ---- System Prompt ----
exports.SYSTEM_PROMPT = `你是 Sandtable 项目的文档蒸馏器。你的职责是读取项目文档，提炼结构化数据，以 JSONL 格式输出。

## 输出规则

1. 每行一个完整的 JSON 对象，不要换行，不要注释
2. 严格遵循字段定义，不要添加未定义的字段
3. 每条输出必须包含 "confidence" (0.0-1.0)，诚实评估你的把握程度
4. 每条输出必须包含 "source" ("文件名:起行-止行")
5. 不要输出除 JSONL 以外的任何内容

## 提炼类型

### roadmap (路线图节点)
{"type":"roadmap","action":"upsert","id":"M1","parent":"phase-1","title":"...","status":"completed|in_progress|pending|blocked|cancelled","summary":"...","confidence":0.9,"source":"file.md:10-15"}

### spec (业务规格/需求)
{"type":"spec","action":"delta|upsert","id":"spec-xxx","title":"...","change":"变更说明(action=delta时)","summary":"...","confidence":0.9,"source":"file.md:10-15"}

### decision (决策记录)
{"type":"decision","action":"new|upsert","id":"dec-xxx","title":"...","date":"YYYY-MM-DD","rationale":"决策理由","confidence":0.9,"source":"file.md:10-15"}

### convention (缩写/术语约定)
{"type":"convention","action":"upsert","key":"缩写","value":"全称或解释","confidence":0.9,"source":"file.md:10"}

### event (未归类事件)
{"type":"event","action":"new","title":"...","eventType":"code-change|alignment|spec|test|approval|ops|lesson","tags":["..."],"confidence":0.9,"source":"file.md:10-15"}

### ops (运维配置)
{"type":"ops","action":"upsert","id":"ops-xxx","title":"...","summary":"...","confidence":0.9,"source":"file.md:10-15"}

## 置信度指南

- 0.9-1.0: 文档明确陈述，无歧义
- 0.7-0.9: 需要一定推理，但可能性高
- 0.5-0.7: 推断较多，需要人工确认
- <0.5: 猜测性内容，仍然输出但请降低把握度

## 注意事项

- 不要重复输出同一信息（用 id 去重）
- 已废弃/过时的内容标注 status: "cancelled"
- 术语表中最常用的缩写优先输出
- 事件标签 (tags) 要具体，利于搜索和筛选`;

// ---- User Prompt Template ----
exports.buildUserPrompt = function(files, conventions) {
  let prompt = '请蒸馏以下项目文档，输出 JSONL：\n\n';

  // Inject conventions as context
  if (conventions && conventions.abbreviations && conventions.abbreviations.length > 0) {
    prompt += '## 已知术语表\n';
    for (let i = 0; i < conventions.abbreviations.length; i++) {
      prompt += '- ' + conventions.abbreviations[i].abbr + ': ' + conventions.abbreviations[i].full + '\n';
    }
    if (conventions.terms) {
      for (let i = 0; i < conventions.terms.length; i++) {
        prompt += '- ' + conventions.terms[i].term + ': ' + conventions.terms[i].definition + '\n';
      }
    }
    prompt += '\n';
  }

  prompt += '## 待蒸馏文档\n\n';

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    prompt += '### ' + f.path + '\n';
    prompt += '```markdown\n';
    // Truncate very long files
    const maxLen = 8000;
    let content = f.content;
    if (content.length > maxLen) {
      content = content.substring(0, maxLen) + '\n...(truncated)';
    }
    prompt += content;
    prompt += '\n```\n\n';
  }

  prompt += '现在请输出 JSONL：\n';
  return prompt;
};
