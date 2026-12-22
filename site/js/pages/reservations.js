document.addEventListener('DOMContentLoaded', () => {
  const platform = new window.SmartDevLabPlatform();
  const { buildDecoratedEnvironment } = window.SmartDevLabDecorator;
  const { escapeHtml, showFeedback, initHeader } = window.SmartDevLabUI;

  const resourceSelect = document.getElementById('reserve-resource');
  const hoursInput = document.getElementById('reserve-hours');
  const decoratorBox = document.getElementById('decorator-box');
  const decoratorPreview = document.getElementById('decorator-preview');
  const addonChecks = Array.from(document.querySelectorAll('.addon-check'));
  const roleHint = document.getElementById('role-hint');
  const listEl = document.getElementById('reservations-list');
  const feedbackEl = document.getElementById('page-feedback');

  function getSelectedAddons() {
    return addonChecks.filter((c) => c.checked).map((c) => c.value);
  }

  function updateDecoratorPreview() {
    const selectedRes = platform.resources.find((r) => r.id === Number(resourceSelect.value));
    const isCompute = selectedRes && selectedRes.category === 'Compute';
    decoratorBox.style.display = isCompute ? 'flex' : 'none';
    if (!isCompute) return;

    const hours = Math.max(1, Number(hoursInput.value) || 2);
    const env = buildDecoratedEnvironment(getSelectedAddons());
    decoratorPreview.textContent = `${env.getDescription()} = ${hours * env.getCostPerHour()}h total`;
  }

  function render() {
    const prev = resourceSelect.value;
    resourceSelect.innerHTML = platform.resources
      .map(
        (r) =>
          `<option value="${r.id}" ${String(r.id) === String(prev) ? 'selected' : ''}>#${r.id} ${escapeHtml(r.name)} (${r.category})</option>`
      )
      .join('');

    roleHint.textContent =
      platform.activeUser.role === 'Student'
        ? `Reserving as ${platform.activeUser.name}`
        : 'Switch Role to Student to reserve';

    document.querySelector('#reserve-form button[type="submit"]').disabled = !platform.isStudent();

    updateDecoratorPreview();

    if (platform.reservations.length === 0) {
      listEl.innerHTML = '<p class="muted">No reservations yet. Pick a resource above to start.</p>';
      return;
    }

    listEl.innerHTML = platform.reservations
      .map((res) => {
        const mine = res.student.id === platform.activeUser.id;
        const actions = [];
        if (mine && res.state.code === 'approved' && !res.completed) {
          if (res.resource.category === 'Compute' && !res.active) {
            actions.push(`<button class="btn btn-sm btn-primary" data-act="deploy" data-id="${res.id}">Deploy SSH</button>`);
          }
          if (res.resource.category === 'Mobile' && !res.active) {
            actions.push(`<button class="btn btn-sm btn-primary" data-act="scan" data-qr="${escapeHtml(res.qrCode)}">Scan QR</button>`);
          }
          if (res.resource.category === 'Mobile' && res.active) {
            actions.push(
              `<button class="btn btn-sm btn-accent" data-act="return-ok" data-id="${res.id}">Return</button>`,
              `<button class="btn btn-sm btn-danger" data-act="return-late" data-id="${res.id}">Late Return</button>`
            );
          }
          if (!res.active) {
            actions.push(`<button class="btn btn-sm btn-secondary" data-act="cancel" data-id="${res.id}">Cancel</button>`);
          }
        }

        const extra = res.qrCode
          ? `QR: <code>${escapeHtml(res.qrCode)}</code>`
          : res.environmentDesc
            ? `<code>${escapeHtml(res.environmentDesc)}</code>`
            : '';
        const ssh = res.active && res.resource.sshAccess ? ` &bull; <code>${escapeHtml(res.resource.sshAccess)}</code>` : '';

        return `
          <div class="item-box">
            <div>
              <div><strong>#${res.id} ${escapeHtml(res.resource.name)}</strong> (${res.hours}h &rarr; ${res.totalCost}h quota)</div>
              <div class="muted">${escapeHtml(res.student.name)} ${extra ? '&bull; ' + extra : ''}${ssh}</div>
            </div>
            <div class="row">
              <span class="badge state-${res.state.code}">${escapeHtml(res.state.name)}</span>
              ${actions.join('')}
            </div>
          </div>
        `;
      })
      .join('');
  }

  const header = initHeader('reservations', platform, render);

  resourceSelect.addEventListener('change', updateDecoratorPreview);
  hoursInput.addEventListener('input', updateDecoratorPreview);
  addonChecks.forEach((c) => c.addEventListener('change', updateDecoratorPreview));

  document.getElementById('reserve-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = platform.reserve(resourceSelect.value, hoursInput.value, getSelectedAddons());
    showFeedback(feedbackEl, res.ok, res.message);
    header.renderUserBar();
    render();
  });

  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    let res;

    if (act === 'deploy') res = platform.deployCompute(btn.dataset.id);
    if (act === 'scan') res = platform.scanQR(btn.dataset.qr);
    if (act === 'return-ok') res = platform.returnGear(btn.dataset.id, false);
    if (act === 'return-late') res = platform.returnGear(btn.dataset.id, true);
    if (act === 'cancel') res = platform.cancelReservation(btn.dataset.id);

    if (res) showFeedback(feedbackEl, res.ok, res.message);
    header.renderUserBar();
    render();
  });

  render();
});
