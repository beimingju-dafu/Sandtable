function renderRoadmap(roadmap) {
  const container = document.getElementById('roadmap-container');

  if (!roadmap.phases || roadmap.phases.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>暂无 Roadmap 数据</h3>
        <p>请在 docs/plan/ 下创建 roadmap.md、milestones.md、task-board.md，
        然后运行 <code>npx sandtable build</code> 生成数据。</p>
      </div>`;
    updateProgressBadge(roadmap);
    return;
  }

  let html = '';
  for (const phase of roadmap.phases) {
    html += `
      <div class="phase-card">
        <div class="phase-header ${phase.status}">
          <span>${statusIcon(phase.status)} ${phase.name}</span>
          <span>${phase.status}</span>
        </div>
        <div class="phase-body">`;

    for (const ms of (phase.milestones || [])) {
      html += `
          <div style="padding:4px 0; font-weight:600; font-size:13px;">
            ${statusIcon(ms.status)} ${ms.id} · ${ms.name}
            <span class="milestone-owner">${ms.owner || ''}</span>
          </div>`;

      for (const st of (ms.subtasks || [])) {
        html += `
          <div class="milestone-item">
            <span class="milestone-status">${statusIcon(st.status)}</span>
            <span>${st.name}</span>
            <span class="milestone-owner">${st.type || ''}</span>
          </div>`;
      }
    }

    html += `</div></div>`;
  }

  container.innerHTML = html;
  updateProgressBadge(roadmap);
}

function updateProgressBadge(roadmap) {
  const badge = document.getElementById('progress-badge');
  let completed = 0;
  let total = 0;
  for (const phase of roadmap.phases) {
    for (const ms of (phase.milestones || [])) {
      total++;
      if (ms.status === 'completed') completed++;
      for (const st of (ms.subtasks || [])) {
        total++;
        if (st.status === 'completed') completed++;
      }
    }
  }
  if (total > 0) {
    badge.textContent = `${completed}/${total} 完成`;
    badge.style.background = completed === total ? '#e8f5e9' : '#fff3e0';
    badge.style.color = completed === total ? '#2e7d32' : '#e65100';
  } else {
    badge.textContent = '无任务';
    badge.style.background = '#f5f5f5';
    badge.style.color = '#999';
  }
}
