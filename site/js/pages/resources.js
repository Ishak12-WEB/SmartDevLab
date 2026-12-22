document.addEventListener('DOMContentLoaded', () => {
  const platform = new window.SmartDevLabPlatform();
  const { escapeHtml, showFeedback, initHeader } = window.SmartDevLabUI;

  const listEl = document.getElementById('resources-list');
  const studentSelect = document.getElementById('admin-student-select');
  const quotaHoursInput = document.getElementById('admin-quota-hours');
  const feedbackEl = document.getElementById('page-feedback');

  function render() {
    const students = platform.users.filter((u) => u.role === 'Student');
    const prevStudent = studentSelect.value;
    studentSelect.innerHTML = students
      .map(
        (s) =>
          `<option value="${s.id}" ${String(s.id) === String(prevStudent) ? 'selected' : ''}>${escapeHtml(s.name)} (${s.quotaHours}h${s.blocked ? ' - BLOCKED' : ''})</option>`
      )
      .join('');

    // Only show the actions this role is allowed to perform
    document.getElementById('factory-form').closest('.card').style.display = platform.isStaff() ? '' : 'none';
    document.getElementById('btn-unblock-student').closest('.card').style.display = platform.isAdmin() ? '' : 'none';

    listEl.innerHTML = platform.resources
      .map((r) => {
        const statusCls = r.inMaintenance ? 'badge-maint' : r.available ? 'badge-ok' : 'badge-busy';
        const statusTxt = r.inMaintenance ? 'Maintenance' : r.available ? 'Available' : 'In Use';
        const info =
          r.category === 'Compute'
            ? `${escapeHtml(r.specs)} &bull; Temp: ${r.temperature}°C`
            : `Smart Locker: ${escapeHtml(r.lockerId)} (${r.lockerLocked ? 'Locked' : 'Unlocked'})`;

        return `
          <div class="item-box">
            <div>
              <div><strong>#${r.id} ${escapeHtml(r.name)}</strong> <span class="badge ${statusCls}">${statusTxt}</span></div>
              <div class="muted">[${r.category}] ${info}</div>
            </div>
            <div class="row">
              ${
                platform.isStaff()
                  ? `<button class="btn btn-sm btn-secondary" data-maint="${r.id}">${
                      r.inMaintenance ? 'Restore' : 'Isolate'
                    }</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  const header = initHeader('resources', platform, render);

  document.getElementById('factory-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (platform.activeUser.role === 'Student') {
      showFeedback(feedbackEl, false, 'Switch role to Technician or Administrator to create hardware.');
      return;
    }

    const type = document.getElementById('factory-type').value;
    const nameEl = document.getElementById('factory-name');
    const detailEl = document.getElementById('factory-detail');

    const created = platform.createResource(type, nameEl.value.trim(), detailEl.value.trim() || undefined);
    showFeedback(feedbackEl, created.ok, created.message);
    if (!created.ok) return;
    nameEl.value = '';
    detailEl.value = '';
    render();
  });

  document.getElementById('btn-unblock-student').addEventListener('click', () => {
    if (platform.activeUser.role !== 'Administrator') {
      showFeedback(feedbackEl, false, 'Switch role to Administrator to unblock or add quota.');
      return;
    }
    const res = platform.unblockAndAddQuota(studentSelect.value, quotaHoursInput.value);
    showFeedback(feedbackEl, res.ok, res.message);
    header.renderUserBar();
    render();
  });

  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-maint]');
    if (!btn) return;
    const res = platform.toggleMaintenance(btn.dataset.maint);
    showFeedback(feedbackEl, res.ok, res.message, res.ok ? 'warn' : 'err');
    header.renderUserBar();
    render();
  });

  render();
});
