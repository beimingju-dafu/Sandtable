function renderTimeline(journalIndex) {
  const container = document.getElementById('timeline-container');

  if (!journalIndex.events || journalIndex.events.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>暂无历史记录</h3>
        <p>当 docs/ 下的 .md 文件包含 SUMMARY 摘要块，且运行 build 后，
        这里会显示按时间排序的项目事件瀑布流。</p>
      </div>`;
    return;
  }

  let html = '<div class="timeline">';
  for (const event of journalIndex.events) {
    html += `
      <div class="timeline-event">
        <div class="timeline-date">${event.date}</div>
        <div class="timeline-title">
          ${event.title}
          <span class="timeline-status ${event.status}">${event.status}</span>
        </div>
        <div class="timeline-summary">${event.summary || ''}</div>
        ${event.tags.length > 0 ? `<div class="timeline-tags">tags: ${event.tags.join(' ')}</div>` : ''}
      </div>`;
  }
  html += '</div>';
  container.innerHTML = html;
}
