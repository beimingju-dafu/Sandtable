/**
 * Event Stream Renderer — §11 7 大事件类 + 8 字段 schema + 3 级优先级
 */

var EVENT_TYPE_CLASS = {
  '对齐与拍板': 'badge-decision',
  '规格演进': 'badge-spec',
  '代码变更': 'badge-code',
  '测试与质量': 'badge-test',
  '审批与交接': 'badge-approval',
  '运维与基建': 'badge-ops',
  '教训沉淀': 'badge-lesson',
};

var PRIORITY_CLASS = {
  '必记': 'priority-must',
  '应记': 'priority-should',
  '可记': 'priority-can',
};

function renderEventStream(events) {
  var container = document.getElementById('event-stream-container');
  if (!container) return;

  var now = new Date().toISOString();

  // Show all events, no time filtering
  var filtered = events || [];

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty-state"><h3>暂无事件</h3><p>事件流将在这里显示。运行 build 刷新数据。</p></div>';
    return;
  }

  // Group by date
  var dateGroups = {};
  var dateOrder = [];
  for (var i = 0; i < filtered.length; i++) {
    var ev = filtered[i];
    var dateKey = (ev.timestamp || '').substring(0, 10);
    if (!dateGroups[dateKey]) { dateGroups[dateKey] = []; dateOrder.push(dateKey); }
    dateGroups[dateKey].push(ev);
  }

  var html = '<div class="event-stream">';
  for (var di = 0; di < dateOrder.length; di++) {
    var dk = dateOrder[di];
    html += '<div class="event-date-group">' + escapeHtml(dk) + '</div>';

    var dayEvents = dateGroups[dk];
    for (var ei = 0; ei < dayEvents.length; ei++) {
      var ev = dayEvents[ei];
      var typeClass = EVENT_TYPE_CLASS[ev.type] || 'badge-code';
      var priorityClass = PRIORITY_CLASS[ev.priority] || 'priority-can';
      var mustRecordClass = ev.priority === '必记' ? ' must-record' : '';

      // Determine time phase for coloring
      var timeClass = 'time-past';
      var ts = ev.timestamp || '';
      if (ts > now) { timeClass = 'time-future'; }
      else if (ts > new Date(Date.now() - 86400000).toISOString()) { timeClass = 'time-current'; }

      // Build ref links
      var refsHtml = '';
      if (ev.ref) {
        if (ev.ref.commit) {
          refsHtml += '<span class="event-ref-link commit-ref">' + escapeHtml(ev.ref.commit) + '</span>';
        }
        if (ev.ref.doc) {
          refsHtml += '<span class="event-ref-link doc-ref" data-doc="' + escapeHtml(ev.ref.doc) + '" onclick="openFloatingPreview(\'' + escapeHtml(ev.ref.doc) + '\')">' + escapeHtml(ev.ref.doc.substring(0, 40)) + '</span>';
        }
      }

      // Tags
      var tagsHtml = '';
      if (ev.tags && ev.tags.length > 0) {
        for (var ti = 0; ti < ev.tags.length; ti++) {
          tagsHtml += '<span class="event-tag">' + escapeHtml(ev.tags[ti]) + '</span>';
        }
      }

      var timeDisplay = (ev.timestamp || '').substring(11, 16) || '';

      html += '<div class="event-item' + mustRecordClass + ' ' + timeClass + ' type-' + (ev.type || '') + '">' +
        '<div class="event-item-header">' +
          '<span class="event-item-title">' +
            '<span class="event-priority-dot ' + priorityClass + '" title="' + escapeHtml(ev.priority || '可记') + '"></span> ' +
            escapeHtml(ev.title || '') +
          '</span>' +
          '<span class="event-item-meta">' +
            '<span class="event-type-badge ' + typeClass + '">' + escapeHtml(ev.type || '') + '</span>' +
          '</span>' +
        '</div>' +
        '<div class="event-item-body">' +
          (timeDisplay ? '<span class="event-time-text">' + escapeHtml(timeDisplay) + '</span>' : '') +
          refsHtml +
          (ev.actor ? '<span class="event-actor">' + escapeHtml(ev.actor) + '</span>' : '') +
          (ev.impact ? '<span class="event-impact-' + (ev.impact || 'low') + '">' + escapeHtml(ev.impact) + '</span>' : '') +
          tagsHtml +
        '</div>' +
      '</div>';
    }
  }
  html += '</div>';
  container.innerHTML = html;
}

// ---- Floating Panel ----
function openFloatingPreview(docPath) {
  var panel = document.getElementById('floating-panel');
  var title = document.getElementById('floating-title');
  var content = document.getElementById('floating-content');
  var overlay = document.getElementById('floating-overlay');

  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'floating-overlay';
    overlay.className = 'hidden';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', closeFloatingPreview);
  }

  title.textContent = docPath;
  content.textContent = '加载中...';

  // Fetch .md content from server
  fetch('/' + encodeURI(docPath))
    .then(function(resp) {
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      return resp.text();
    })
    .then(function(text) {
      // Strip SUMMARY block for cleaner display
      var clean = text.replace(/<!--\s*SUMMARY[\s\S]*?-->/g, '').trim();
      content.textContent = clean;
    })
    .catch(function(err) {
      content.textContent = '加载失败：' + err.message;
    });

  panel.classList.remove('hidden');
  overlay.classList.remove('hidden');
}

function closeFloatingPreview() {
  var panel = document.getElementById('floating-panel');
  var overlay = document.getElementById('floating-overlay');
  if (panel) panel.classList.add('hidden');
  if (overlay) overlay.classList.add('hidden');
}

// Close button
document.addEventListener('DOMContentLoaded', function() {
  var closeBtn = document.getElementById('floating-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeFloatingPreview);
  }
});
