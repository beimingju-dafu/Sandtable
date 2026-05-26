/**
 * Timeline Renderer — v0.3 category-filtered doc tree + primary/secondary
 */

var CATEGORY_LABELS = {
  roadmap:    '路线图与进度',
  decision:   '决策记录',
  spec:       '业务规格',
  convention: '协作纪律',
  ops:        '运维与基建',
  archive:    '历史档案',
  template:   '工具模板',
  unknown:    '未分类',
};

var PRIMARY_CATEGORIES_SET = new Set(['roadmap', 'decision']);

function renderTimeline(timeline, activeCat) {
  var container = document.getElementById('timeline-container');
  if (!container) return;

  var cat = activeCat || 'all';
  var allElements = timeline.elements || [];

  // Filter by category
  var filtered = [];
  for (var i = 0; i < allElements.length; i++) {
    var el = allElements[i];
    if (cat !== 'all') {
      var elCat = el.category || normalizeElementCategory(el.elementType);
      // Include element if it matches OR has descendant matching
      if (elCat !== cat && !hasDescendantWithCategory(el, cat)) continue;
    }
    // Primary always passes; secondary always passes (no checkbox filter)
    filtered.push(el);
  }

  // Group by category
  var groups = {};
  var groupOrder = [];
  for (var i = 0; i < filtered.length; i++) {
    var el = filtered[i];
    var grp = el.category || normalizeElementCategory(el.elementType);
    if (!groups[grp]) { groups[grp] = []; groupOrder.push(grp); }
    groups[grp].push(el);
  }

  // Sort within each group by date
  for (var k in groups) {
    groups[k].sort(function(a, b) {
      if (a.date && b.date) return b.date.localeCompare(a.date);
      return (b.order || 0) - (a.order || 0);
    });
  }

  // Sort group order: primary first, then secondary, unknown last
  groupOrder.sort(function(a, b) {
    var aP = PRIMARY_CATEGORIES_SET.has(a) ? 0 : 1;
    var bP = PRIMARY_CATEGORIES_SET.has(b) ? 0 : 1;
    if (aP !== bP) return aP - bP;
    if (a === 'unknown') return 1;
    if (b === 'unknown') return -1;
    return 0;
  });

  // Count total
  var totalCount = 0;
  for (var i = 0; i < groupOrder.length; i++) {
    totalCount += groups[groupOrder[i]].length;
  }
  updateElementCount(totalCount);

  if (totalCount === 0) {
    container.innerHTML = '<div class="empty-state"><h3>暂无内容</h3><p>选择其他分类查看，或运行 build 刷新数据。</p></div>';
    return;
  }

  var html = '<div class="timeline-tree">';
  for (var i = 0; i < groupOrder.length; i++) {
    var g = groupOrder[i];
    var items = groups[g];
    var label = CATEGORY_LABELS[g] || g;
    var isPrimary = PRIMARY_CATEGORIES_SET.has(g);

    html += '<div class="category-section">' +
      '<div class="category-header ' + (isPrimary ? 'primary-section' : 'secondary-section') + '">' +
      '<span>' + label + '</span>' +
      '<span class="category-count">' + items.length + ' 项</span>' +
      '</div>';

    for (var j = 0; j < items.length; j++) {
      html += renderElementCard(items[j]);
    }
    html += '</div>';
  }
  html += '</div>';
  container.innerHTML = html;

  attachDocClickHandlers();
}

function normalizeElementCategory(elementType) {
  var map = {
    phase: 'roadmap', milestone: 'roadmap', task: 'roadmap', subtask: 'roadmap',
    roadmap: 'roadmap', backlog: 'roadmap', conclusion: 'roadmap',
    decision: 'decision', refactor: 'decision',
    spec: 'spec', intent: 'spec', prompt: 'spec',
    convention: 'convention',
    agent: 'ops', runbook: 'ops',
    journal: 'archive', handover: 'archive', plan_doc: 'archive',
    template: 'template',
  };
  return map[elementType] || 'unknown';
}

function hasDescendantWithCategory(el, cat) {
  var elCat = el.category || normalizeElementCategory(el.elementType);
  if (elCat === cat) return true;
  if (el.children) {
    for (var i = 0; i < el.children.length; i++) {
      if (hasDescendantWithCategory(el.children[i], cat)) return true;
    }
  }
  return false;
}

function renderElementCard(el) {
  var sourceHtml = '';
  if (el.source && el.source.file) {
    sourceHtml = '<a class="source-badge" href="/' + escapeHtml(el.source.file) + '" target="_blank" title="' + escapeHtml(el.source.file) + '">' +
      escapeHtml((el.source.title || el.source.file).substring(0, 30)) + '</a>';
  }

  var kindClass = el.kind === 'secondary' ? ' secondary-element' : '';
  var archivedClass = el.timeGroup === 'archived' ? ' archived' : '';

  var cat = el.category || normalizeElementCategory(el.elementType);
  var unknownBadge = '';
  if (cat === 'unknown') {
    unknownBadge = '<span class="unknown-badge">未分类</span>';
  }

  // Time badge to indicate past/current/future
  var timeBadge = '';
  if (el.timeGroup === 'past') timeBadge = '<span class="time-badge time-past-badge">历史</span>';
  else if (el.timeGroup === 'current') timeBadge = '<span class="time-badge time-current-badge">进行中</span>';
  else if (el.timeGroup === 'future') timeBadge = '<span class="time-badge time-future-badge">未来</span>';

  var html = '<div class="element-card' + kindClass + '" data-id="' + escapeHtml(el.id) + '" data-timegroup="' + escapeHtml(el.timeGroup || '') + '" data-doc="' + (el.source && el.source.file ? escapeHtml(el.source.file) : '') + '">' +
    '<div class="element-header ' + (el.status || 'pending') + archivedClass + '">' +
    '<span>' + statusIcon(el.status) + ' ' + escapeHtml(el.name) + '</span>' +
    '<span class="element-meta">' +
    timeBadge +
    unknownBadge +
    '<span class="element-type-tag">' + escapeHtml(el.elementType) + '</span>' +
    sourceHtml +
    '</span>' +
    '</div>';

  if (el.summary) {
    html += '<div class="element-summary">' + escapeHtml(el.summary) + '</div>';
  }

  if (el.tags && el.tags.length > 0) {
    html += '<div class="element-tags">';
    for (var i = 0; i < el.tags.length; i++) {
      html += '<span class="tag">' + escapeHtml(el.tags[i]) + '</span>';
    }
    html += '</div>';
  }

  // Render all children (no timeGroup filtering)
  if (el.children && el.children.length > 0) {
    html += '<div class="element-children">';
    for (var i = 0; i < el.children.length; i++) {
      html += renderSubElement(el.children[i]);
    }
    html += '</div>';
  }

  html += '</div>';
  return html;
}

function renderSubElement(el) {
  var sourceHtml = '';
  if (el.source && el.source.file) {
    sourceHtml = '<a class="source-badge" href="/' + escapeHtml(el.source.file) + '" target="_blank" title="' + escapeHtml(el.source.file) + '">' +
      escapeHtml((el.source.title || el.source.file).substring(0, 20)) + '</a>';
  }

  // Milestone tooltip
  var tooltipHtml = '';
  if (el.elementType === 'milestone' && (el.timeLabel || el.summary)) {
    tooltipHtml = '<span class="milestone-tooltip">' +
      (el.timeLabel ? '<strong>验收信号：</strong>' + escapeHtml(el.timeLabel) + '<br>' : '') +
      (el.summary ? escapeHtml(el.summary) : '') +
      '</span>';
  }

  // Time badge for sub-elements
  var timeBadge = '';
  if (el.timeGroup === 'past') timeBadge = '<span class="time-badge time-past-badge">历史</span>';
  else if (el.timeGroup === 'current') timeBadge = '<span class="time-badge time-current-badge">进行中</span>';
  else if (el.timeGroup === 'future') timeBadge = '<span class="time-badge time-future-badge">未来</span>';

  var html = '<div class="sub-element" data-id="' + escapeHtml(el.id) + '" data-doc="' + (el.source && el.source.file ? escapeHtml(el.source.file) : '') + '" style="position:relative">' +
    '<span>' + statusIcon(el.status) + ' ' + escapeHtml(el.name) + '</span>' +
    timeBadge +
    tooltipHtml +
    sourceHtml +
    '</div>';

  // Render grandchildren
  if (el.children && el.children.length > 0) {
    html += '<div class="element-children" style="margin-left:16px">';
    for (var i = 0; i < el.children.length; i++) {
      html += renderSubElement(el.children[i]);
    }
    html += '</div>';
  }

  return html;
}

function updateElementCount(count) {
  var el = document.getElementById('element-count');
  if (el) el.textContent = count + ' 项';
}

// ---- Category Tab Setup ----
function setupCategoryTabs(timeline) {
  var tabs = document.querySelectorAll('#category-tabs .cat-tab');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', function() {
      // Update active state
      var allTabs = document.querySelectorAll('#category-tabs .cat-tab');
      for (var j = 0; j < allTabs.length; j++) {
        allTabs[j].classList.remove('active');
      }
      this.classList.add('active');

      var cat = this.getAttribute('data-cat');
      renderTimeline(timeline, cat);
    });
  }
}

// ---- ref 双向跳转 ----
function attachDocClickHandlers() {
  var cards = document.querySelectorAll('.element-card[data-doc]');
  for (var i = 0; i < cards.length; i++) {
    cards[i].addEventListener('click', function(e) {
      if (e.target.closest('.source-badge')) return;
      var docPath = this.getAttribute('data-doc');
      if (docPath) {
        if (typeof openFloatingPreview === 'function') {
          openFloatingPreview(docPath);
        }
        highlightRelatedEvents(docPath);
      }
    });
  }
}

function highlightRelatedEvents(docPath) {
  var prev = document.querySelectorAll('.event-item.highlighted');
  for (var i = 0; i < prev.length; i++) {
    prev[i].classList.remove('highlighted');
  }

  var items = document.querySelectorAll('.event-item .doc-ref[data-doc]');
  for (var i = 0; i < items.length; i++) {
    var itemDoc = items[i].getAttribute('data-doc');
    if (itemDoc === docPath) {
      var eventItem = items[i].closest('.event-item');
      if (eventItem) {
        eventItem.classList.add('highlighted');
        eventItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }
}
