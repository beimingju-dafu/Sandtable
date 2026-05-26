// ---- Shared Utilities ----
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function statusIcon(status) {
  const icons = {
    completed: '\u2705', in_progress: '\u23F3',
    pending: '\u2B1C', blocked: '\uD83D\uDEAB',
    cancelled: '\u274C',
  };
  return icons[status] || '\u2B1C';
}

// ---- v2 Data Loading ----
async function loadAllData() {
  const paths = {
    timeline: '../data/timeline.json',
    roadmap: '../data/roadmap.json',
    journalIndex: '../data/journal-index.json',
    conventions: '../data/conventions.json',
    brief: '../data/brief.json',
  };

  const results = {};
  for (const [key, url] of Object.entries(paths)) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      results[key] = await resp.json();
    } catch (err) {
      console.warn('Failed to load ' + url + ':', err.message);
      results[key] = getDefault(key);
    }
  }

  // v2 compat: if timeline.json missing, merge v1 data
  if (!results.timeline || !results.timeline.elements) {
    results.timeline = mergeV1Data(results.roadmap, results.journalIndex);
  }

  return results;
}

function mergeV1Data(roadmap, journalIndex) {
  const elements = [];

  for (const phase of (roadmap.phases || [])) {
    const phaseEl = {
      id: phase.id || 'phase-default',
      kind: 'primary', elementType: 'phase',
      name: phase.name,
      status: phase.status || 'pending',
      timeGroup: phase.status === 'completed' ? 'past' : 'current',
      timeLabel: '', date: null,
      source: { file: '', title: '' },
      summary: '', tags: [], related: [],
      children: [], order: phase.order || 0,
    };

    for (const ms of (phase.milestones || [])) {
      const msEl = {
        id: ms.id, kind: 'primary', elementType: 'milestone',
        name: ms.name,
        status: ms.status || 'pending',
        timeGroup: ms.status === 'completed' ? 'past' : 'current',
        timeLabel: '', date: null,
        source: { file: ms.owner || '', title: '' },
        summary: '', tags: [], related: [],
        children: [],
      };

      for (const st of (ms.subtasks || [])) {
        msEl.children.push({
          id: st.id, kind: 'primary', elementType: 'subtask',
          name: st.name,
          status: st.status || 'pending',
          timeGroup: st.status === 'completed' ? 'past' : 'current',
          timeLabel: '', date: null,
          source: { file: '', title: '' },
          summary: '', tags: [], related: [],
          children: [],
        });
      }
      phaseEl.children.push(msEl);
    }
    elements.push(phaseEl);
  }

  for (const evt of (journalIndex.events || [])) {
    elements.push({
      id: 'journal-' + elements.length,
      kind: 'secondary', elementType: evt.type || 'journal',
      name: evt.title,
      status: evt.status || 'unknown',
      timeGroup: 'past',
      timeLabel: evt.date || '', date: evt.date || null,
      source: { file: evt.source || '', title: evt.title },
      summary: evt.summary || '',
      tags: evt.tags || [], related: evt.related || [],
      children: [], order: 0,
    });
  }

  return {
    project: roadmap.project || 'Unknown',
    updated: roadmap.updated || new Date().toISOString(),
    brief: roadmap.brief || '',
    elements,
    filterTypes: [
      { type: 'journal', label: '日志记录', count: (journalIndex.events || []).length, defaultEnabled: false },
    ],
    display: { secondaryTypesDefaultOff: true, conventionsManualOnly: true, maxBriefLength: 200 },
  };
}

function getDefault(key) {
  const defaults = {
    timeline: {
      project: 'Unknown', updated: new Date().toISOString(),
      brief: '未找到 timeline.json。运行 `node src/cli/sandtable.js build` 生成。',
      elements: [], filterTypes: [],
    },
    roadmap: { project: 'Unknown', updated: '', brief: '', phases: [] },
    journalIndex: { events: [] },
    conventions: {
      configured: false,
      message: '待配置',
      abbreviations: [], terms: [],
    },
    brief: { updated: '', text: '' },
  };
  return defaults[key] || {};
}

// ---- Header Update ----
function updateHeader(timeline, brief) {
  var el = document.getElementById('update-time');
  if (el) el.textContent = '更新：' + (timeline.updated || '').substring(0, 16).replace('T', ' ');
  el = document.getElementById('brief-text');
  if (el) el.textContent = brief.text || timeline.brief || '暂无简报';
}

// ---- Category Tab Management ----
