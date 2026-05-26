/**
 * Conventions Viewer — renders abbreviations and terms in the footer bar.
 * v2: Checks `configured` flag; shows placeholder until user manually configures.
 */
function renderConventions(conventions) {
  var container = document.getElementById('conventions-bar');
  if (!container) return;

  // v2: check configured flag — show placeholder if not configured
  if (conventions.configured === false ||
      (!('configured' in conventions) && (!conventions.abbreviations || conventions.abbreviations.length === 0) && (!conventions.terms || conventions.terms.length === 0))) {
    container.innerHTML = '<span class="conventions-placeholder">' +
      '待配置 — ' +
      '<span title="编辑 data/conventions.json，手动添加 abbreviations 和 terms 条目，然后将 configured 设为 true">如何配置？</span>' +
      '</span>';
    return;
  }

  // v1 compat or configured:true — render normally
  var abbrItems = (conventions.abbreviations || []).map(function(a) {
    return { label: a.short, tooltip: a.full, kind: 'abbr' };
  });
  var termItems = (conventions.terms || []).map(function(t) {
    return { label: t.term, tooltip: t.def, kind: 'term' };
  });
  var items = abbrItems.concat(termItems).slice(0, 8);

  if (items.length === 0) {
    container.innerHTML = '<span style="color:#999;">暂无约定数据</span>';
    return;
  }

  container.innerHTML = items.map(function(item) {
    var cls = item.kind === 'term' ? ' convention-tag term-tag' : 'convention-tag';
    return '<span class="' + cls + '" title="' + escapeHtml(item.tooltip) + '">' + escapeHtml(item.label) + '</span>';
  }).join(' · ');
}
