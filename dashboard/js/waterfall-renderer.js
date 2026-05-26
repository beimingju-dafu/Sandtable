/**
 * Waterfall Renderer — §11 7 大事件类 event stream
 */
var EVENT_COLORS = {
  code_change:      '#569CD6',
  decision:          '#4EC9B0',
  spec_evolution:    '#CE9178',
  test_quality:      '#C586C0',
  review_handover:   '#DCDCAA',
  ops_event:         '#F44747',
  lesson:            '#D7BA7D',
};

var EVENT_ICONS = {
  code_change:      '&#x1F4DD;',
  decision:         '&#x1F508;',
  spec_evolution:    '&#x1F4D0;',
  test_quality:      '&#x2705;',
  review_handover:   '&#x1F91D;',
  ops_event:         '&#x2699;',
  lesson:            '&#x26A0;',
};

var EVENT_LABELS = {
  code_change:      '代码变更',
  decision:         '对齐拍板',
  spec_evolution:    '规格演进',
  test_quality:      '测试质量',
  review_handover:   '审批交接',
  ops_event:         '运维事件',
  lesson:            '教训沉淀',
};

// 5 "must-record" events — always highlighted, never collapsible
var MUST_RECORD_TYPES = new Set(['decision', 'spec_evolution']);

function renderWaterfall(timeline) {
  var container = document.getElementById('waterfall-container');
  if (!container) return;

  var events = (timeline && timeline.events) ? timeline.events.slice() : [];

  // Fallback: if no events, render elements as simple waterfall
  if (events.length === 0) {
    renderWaterfallFromElements(timeline);
    return;
  }

  // Sort by timestamp descending
  events.sort(function(a, b) { return b.timestamp.localeCompare(a.timestamp); });

  if (events.length === 0) {
    container.innerHTML = '<div class="empty-state"><h3>暂无事件记录</h3><p>运行 build 后，git log 与 doc 时间线将合并为事件流显示于此。</p></div>';
    return;
  }

  var html = '<div class="waterfall">';
  var currentDate = '';

  for (var i = 0; i < events.length; i++) {
    var evt = events[i];
    var dateStr = evt.timestamp.substring(0, 10);

    // Date header
    if (dateStr !== currentDate) {
      currentDate = dateStr;
      html += '<div class="waterfall-date-header">' + escapeHtml(dateStr) + '</div>';
    }

    var color = EVENT_COLORS[evt.type] || '#999';
    var icon = EVENT_ICONS[evt.type] || '&#x1F4C4;';
    var label = EVENT_LABELS[evt.type] || evt.type;
    var isMustRecord = MUST_RECORD_TYPES.has(evt.type);
    var mustClass = isMustRecord ? ' must-record' : '';

    html += '<div class="waterfall-event' + mustClass + '" style="border-left-color:' + color + '" data-ref-doc="' + (evt.ref && evt.ref.doc ? escapeHtml(evt.ref.doc) : '') + '">' +
      '<div class="waterfall-date">' +
        '<span class="event-icon" style="color:' + color + '">' + icon + '</span>' +
        escapeHtml(dateStr) +
        ' <span class="event-time">' + escapeHtml(evt.timestamp.substring(11, 16)) + '</span>' +
      '</div>' +
      '<div class="waterfall-body">' +
        '<div class="waterfall-title">' +
          '<span class="kind-badge" style="background:' + color + '20;color:' + color + '">' + label + '</span>' +
          (evt.subtype ? '<span class="subtype-tag">' + escapeHtml(evt.subtype) + '</span>' : '') +
          escapeHtml(evt.title) +
        '</div>';

    // Ref links
    if (evt.ref) {
      html += '<div class="waterfall-refs">';
      if (evt.ref.doc) {
        html += '<a class="ref-link doc-ref" href="/' + escapeHtml(evt.ref.doc) + '" target="_blank" title="' + escapeHtml(evt.ref.doc) + '">&#x1F4C4; ' + escapeHtml(evt.ref.doc.substring(evt.ref.doc.lastIndexOf('/') + 1)) + '</a>';
      }
      if (evt.ref.commit) {
        html += '<span class="ref-link commit-ref" title="' + escapeHtml(evt.ref.commit) + '">&#x1F517; ' + escapeHtml(evt.ref.commit) + '</span>';
      }
      if (evt.ref.pr) {
        html += '<span class="ref-link pr-ref">&#x1F4AC; ' + escapeHtml(evt.ref.pr) + '</span>';
      }
      html += '</div>';
    }

    // Impact + actor
    if (evt.impact && evt.impact !== 'low') {
      html += '<span class="impact-badge impact-' + evt.impact + '">' + (evt.impact === 'high' ? '高影响' : '中影响') + '</span>';
    }
    if (evt.actor) {
      html += '<span class="actor-badge">' + escapeHtml(evt.actor) + '</span>';
    }

    // Tags
    if (evt.tags && evt.tags.length > 0) {
      html += '<div class="event-tags">';
      for (var j = 0; j < evt.tags.length; j++) {
        html += '<span class="tag">' + escapeHtml(evt.tags[j]) + '</span>';
      }
      html += '</div>';
    }

    html += '</div></div>';
  }

  html += '</div>';
  container.innerHTML = html;
}

// Fallback: render elements when no events available
function renderWaterfallFromElements(timeline) {
  var container = document.getElementById('waterfall-container');
  if (!container) return;

  var allElements = (timeline && timeline.elements || []).slice();

  var flat = [];
  function flatten(arr) {
    for (var i = 0; i < arr.length; i++) {
      flat.push(arr[i]);
      if (arr[i].children && arr[i].children.length > 0) {
        flatten(arr[i].children);
      }
    }
  }
  flatten(allElements);

  flat.sort(function(a, b) {
    if (a.date && b.date) return b.date.localeCompare(a.date);
    return 0;
  });

  if (flat.length === 0) {
    container.innerHTML = '<div class="empty-state"><h3>暂无记录</h3><p>运行 build 后，所有元素将按时间序显示于此。</p></div>';
    return;
  }

  var html = '<div class="waterfall">';
  for (var i = 0; i < flat.length; i++) {
    var el = flat[i];
    var cat = el.category || 'unknown';
    var color = EVENT_COLORS.code_change;
    if (cat === 'decision') color = EVENT_COLORS.decision;
    else if (cat === 'archive') color = EVENT_COLORS.lesson;
    else if (cat === 'convention') color = EVENT_COLORS.test_quality;

    html += '<div class="waterfall-event" style="border-left-color:' + color + '" data-ref-doc="' + (el.source && el.source.file ? escapeHtml(el.source.file) : '') + '">' +
      '<div class="waterfall-date">' + escapeHtml(el.date || '--') + '</div>' +
      '<div class="waterfall-body">' +
      '<div class="waterfall-title">' +
      '<span class="kind-badge ' + el.kind + '" style="background:' + color + '20;color:' + color + '">' + (el.kind === 'primary' ? '主线' : '次要') + '</span>' +
      escapeHtml(el.name) +
      '</div>';

    if (el.source && el.source.file) {
      html += '<div class="waterfall-source">源文档：<a href="/' + escapeHtml(el.source.file) + '" target="_blank"><code>' + escapeHtml(el.source.file) + '</code></a></div>';
    }

    if (el.summary) {
      html += '<div class="waterfall-summary">' + escapeHtml(el.summary) + '</div>';
    }

    if (el.related && el.related.length > 0) {
      html += '<div class="waterfall-related">关联：' + escapeHtml(el.related.join(', ')) + '</div>';
    }

    html += '</div></div>';
  }
  html += '</div>';
  container.innerHTML = html;
}
