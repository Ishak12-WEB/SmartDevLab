document.addEventListener('DOMContentLoaded', () => {
  const platform = new window.SmartDevLabPlatform();
  const { escapeHtml, showFeedback, initHeader } = window.SmartDevLabUI;

  const nodesEl = document.getElementById('nodes-list');
  const feedEl = document.getElementById('observer-feed');
  const feedbackEl = document.getElementById('page-feedback');

  function render() {
    const computeNodes = platform.resources.filter((r) => r.category === 'Compute');
    nodesEl.innerHTML = computeNodes
      .map((n) => {
        const level = platform.temperatureMonitor.getLevel(n.temperature);
        const badgeCls = level === 'critical' ? 'state-rejected' : level === 'warning' ? 'badge-maint' : 'badge-ok';

        return `
          <div class="item-box">
            <div>
              <div><strong>#${n.id} ${escapeHtml(n.name)}</strong> <span class="badge ${badgeCls}">${n.temperature}°C (${level.toUpperCase()})</span></div>
              <div class="muted">${n.available ? 'Idle' : 'Running active job'} &bull; Overheat duration: ${n.overheatMinutes} min</div>
            </div>
            ${
              platform.isStaff()
                ? `<div class="row">
              <button class="btn btn-sm btn-secondary" data-temp="42" data-min="0" data-id="${n.id}">42°C Normal</button>
              <button class="btn btn-sm btn-warn" data-temp="79" data-min="2" data-id="${n.id}">79°C Warning</button>
              <button class="btn btn-sm btn-danger" data-temp="92" data-min="6" data-id="${n.id}">92°C (6m) Overheat</button>
            </div>`
                : `<span class="muted">Read-only (Technician only)</span>`
            }
          </div>
        `;
      })
      .join('');

    if (platform.observerFeed.length === 0) {
      feedEl.innerHTML = '<p class="muted">No temperature events yet. Click a temperature button above.</p>';
      return;
    }

    feedEl.innerHTML = platform.observerFeed
      .map(
        (item) => `
          <div class="obs-item ${item.level}">
            <div class="obs-meta">
              <strong>[OBSERVER] ${escapeHtml(item.observerName)}</strong>
              <span>${escapeHtml(item.timestamp)}</span>
            </div>
            <div>${escapeHtml(item.message)}</div>
          </div>
        `
      )
      .join('');
  }

  const header = initHeader('monitor', platform, render);

  nodesEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-temp]');
    if (!btn) return;
    const res = platform.setServerTemperature(btn.dataset.id, btn.dataset.temp, btn.dataset.min);
    if (!res.ok) {
      showFeedback(feedbackEl, false, res.message);
      header.renderUserBar();
      render();
      return;
    }
    const level = res.event.level === 'critical' ? 'err' : res.event.level === 'warning' ? 'warn' : 'ok';
    showFeedback(feedbackEl, res.ok, res.message, level);
    header.renderUserBar();
    render();
  });

  render();
});
