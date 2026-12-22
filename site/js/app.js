/**
 * SmartDevLab UI & Interactive Terminal Controller (English, Simplified)
 */

document.addEventListener('DOMContentLoaded', () => {
  const platform = new window.SmartDevLabPlatform();

  const userSelect = document.getElementById('user-select');
  const userBadge = document.getElementById('user-badge');
  const resourcesList = document.getElementById('resources-list');
  const reserveResourceSelect = document.getElementById('reserve-resource');
  const reserveHoursInput = document.getElementById('reserve-hours');
  const reservationsList = document.getElementById('reservations-list');
  const observerFeed = document.getElementById('observer-feed');
  const terminalOutput = document.getElementById('terminal-output');
  const terminalInput = document.getElementById('terminal-input');

  const history = [];
  let historyIndex = -1;
  let gpuCounter = 2;
  let vrCounter = 2;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function logTerminal(type, text) {
    platform.pushTerminalLog(type, text);
    renderTerminal();
  }

  function renderTerminal() {
    terminalOutput.innerHTML = platform.terminalLogs
      .map(
        (entry) =>
          `<div class="term-line term-${entry.type}">[${entry.timestamp}] ${escapeHtml(entry.text)}</div>`
      )
      .join('');
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
  }

  function renderUsers() {
    userSelect.innerHTML = platform.users
      .map(
        (u) =>
          `<option value="${u.id}" ${u.id === platform.activeUser.id ? 'selected' : ''}>${escapeHtml(u.name)} (${u.role})</option>`
      )
      .join('');

    const u = platform.activeUser;
    if (u.role === 'Student') {
      userBadge.className = `user-badge ${u.blocked ? 'blocked' : ''}`;
      userBadge.textContent = `Quota: ${u.quotaHours}h | Frozen: ${u.frozenHours}h | ${
        u.blocked ? 'BLOCKED' : 'Active'
      }`;
    } else {
      userBadge.className = 'user-badge';
      userBadge.textContent = `Role: ${u.role} (Maintenance & Monitoring)`;
    }
  }

  function renderResources() {
    resourcesList.innerHTML = platform.resources
      .map((r) => {
        const pill = r.inMaintenance
          ? '<span class="status-pill status-maint">Maintenance</span>'
          : r.available
            ? '<span class="status-pill status-ok">Available</span>'
            : '<span class="status-pill status-busy">In Use</span>';

        const detail =
          r.category === 'Compute'
            ? `<div class="muted">${escapeHtml(r.specs)} &bull; Temp: <strong>${r.temperature}°C</strong> (${r.overheatMinutes}m)</div>`
            : `<div class="muted">Smart Locker: <strong>${escapeHtml(r.lockerId)}</strong> (${
                r.lockerLocked ? 'Locked' : 'Unlocked'
              })</div>`;

        const tempControls =
          r.category === 'Compute'
            ? `
              <button class="btn btn-sm btn-warn" data-action="temp-warn" data-id="${r.id}">79°C (2m)</button>
              <button class="btn btn-sm btn-danger" data-action="temp-crit" data-id="${r.id}">92°C (6m)</button>
              <button class="btn btn-sm btn-secondary" data-action="temp-cool" data-id="${r.id}">42°C</button>
            `
            : '';

        const maintBtn = `<button class="btn btn-sm btn-secondary" data-action="maint" data-id="${r.id}">${
          r.inMaintenance ? 'Restore' : 'Isolate'
        }</button>`;

        return `
          <div class="item-box">
            <div>
              <div><strong>#${r.id} ${escapeHtml(r.name)}</strong> ${pill}</div>
              ${detail}
            </div>
            <div class="item-actions">${tempControls}${maintBtn}</div>
          </div>
        `;
      })
      .join('');

    const prev = reserveResourceSelect.value;
    reserveResourceSelect.innerHTML = platform.resources
      .map(
        (r) =>
          `<option value="${r.id}" ${String(r.id) === String(prev) ? 'selected' : ''}>#${r.id} ${escapeHtml(r.name)} (${r.category})</option>`
      )
      .join('');
  }

  function renderReservations() {
    if (platform.reservations.length === 0) {
      reservationsList.innerHTML =
        '<div class="muted">No reservations yet. Reserve a resource above or run <code>reserve 1 2</code>.</div>';
      return;
    }

    reservationsList.innerHTML = platform.reservations
      .map((res) => {
        const actions = [];
        if (res.state.code === 'approved' && !res.completed) {
          if (res.resource.category === 'Compute' && !res.active) {
            actions.push(
              `<button class="btn btn-sm btn-primary" data-res-action="deploy" data-id="${res.id}">Deploy SSH</button>`
            );
          }
          if (res.resource.category === 'Mobile' && !res.active) {
            actions.push(
              `<button class="btn btn-sm btn-primary" data-res-action="scan" data-qr="${escapeHtml(res.qrCode)}">Scan QR</button>`
            );
          }
          if (res.resource.category === 'Mobile' && res.active) {
            actions.push(
              `<button class="btn btn-sm btn-accent" data-res-action="return-ok" data-id="${res.id}">Return</button>`,
              `<button class="btn btn-sm btn-danger" data-res-action="return-late" data-id="${res.id}">Late Return</button>`
            );
          }
          if (!res.active) {
            actions.push(
              `<button class="btn btn-sm btn-secondary" data-res-action="cancel" data-id="${res.id}">Cancel</button>`
            );
          }
        }

        const extra = res.qrCode
          ? `QR: <code>${escapeHtml(res.qrCode)}</code>`
          : res.resource.sshAccess && res.active
            ? `<code>${escapeHtml(res.resource.sshAccess)}</code>`
            : '';

        return `
          <div class="item-box">
            <div>
              <div><strong>#${res.id}</strong> ${escapeHtml(res.resource.name)} (${res.hours}h)</div>
              <div class="muted">${escapeHtml(res.student.name)} ${extra ? '&bull; ' + extra : ''}</div>
            </div>
            <div class="item-actions">
              <span class="state-badge state-${res.state.code}">${escapeHtml(res.state.name)}</span>
              ${actions.join('')}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderObserverFeed() {
    if (platform.observerFeed.length === 0) {
      observerFeed.innerHTML =
        '<div class="muted">Waiting for server temperature events (try 79°C or 92°C for 6m)...</div>';
      return;
    }

    observerFeed.innerHTML = platform.observerFeed
      .map(
        (item) => `
          <div class="obs-item ${item.level}">
            <div class="obs-meta">
              <span class="obs-name">[OBSERVER] ${escapeHtml(item.observerName)}</span>
              <span>${escapeHtml(item.timestamp)}</span>
            </div>
            <div>${escapeHtml(item.message)}</div>
          </div>
        `
      )
      .join('');
  }

  function renderAll() {
    renderUsers();
    renderResources();
    renderReservations();
    renderObserverFeed();
  }

  function runCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    history.unshift(trimmed);
    historyIndex = -1;
    logTerminal('cmd', `smartdevlab> ${trimmed}`);

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case 'help':
        logTerminal(
          'info',
          [
            'Commands:',
            '  reserve <resId> [hours]       - [STATE] Reserve a resource',
            '  deploy <resId>                - Start SSH container on compute node',
            '  temp <nodeId> <degC> [min]    - [OBSERVER] Update server temperature',
            '  scan <qrCode>                 - Unlock mobile locker with QR code',
            '  return <resId> [late]         - Return mobile gear (add "late" for penalty)',
            '  cancel <resId>                - [STATE] Cancel an approved reservation',
            '  create <gpu|mobile> <name>    - [FACTORY] Create a new lab resource',
            '  login <amine|karim>           - Switch user',
            '  unblock                       - Unblock student & add +10h quota',
            '  status                        - Show current resources and quota',
            '  clear                         - Clear terminal output',
          ].join('\n')
        );
        break;

      case 'status': {
        const student = platform.users.find((u) => u.role === 'Student');
        const lines = platform.resources.map(
          (r) =>
            `  #${r.id} ${r.name} [${r.category}] - ${
              r.inMaintenance ? 'MAINTENANCE' : r.available ? 'AVAILABLE' : 'IN USE'
            }${r.category === 'Compute' ? ` (${r.temperature}°C)` : ''}`
        );
        logTerminal(
          'info',
          `Active: ${platform.activeUser.name} | Student Quota: ${student.quotaHours}h (Blocked=${student.blocked})\n${lines.join('\n')}`
        );
        break;
      }

      case 'login': {
        const res = platform.switchUser(args.join(' '));
        logTerminal(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'create': {
        const type = args[0]?.toLowerCase();
        const name = args.slice(1).join(' ');
        if (!type || !name) {
          logTerminal('warn', 'Usage: create <gpu|mobile> <name>');
          break;
        }
        const created = platform.createResource(type === 'gpu' ? 'compute' : 'mobile', name);
        logTerminal('ok', `[FACTORY] Created #${created.id} ${created.name} (${created.category}).`);
        break;
      }

      case 'reserve': {
        if (!args[0]) {
          logTerminal('warn', 'Usage: reserve <resourceId> [hours]');
          break;
        }
        const res = platform.reserve(args[0], args[1] || 2);
        logTerminal(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'deploy': {
        const res = platform.deployCompute(args[0]);
        logTerminal(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'temp': {
        if (!args[0] || !args[1]) {
          logTerminal('warn', 'Usage: temp <nodeId> <degC> [overheatMinutes]');
          break;
        }
        const res = platform.setServerTemperature(args[0], args[1], args[2] || 0);
        const type = !res.ok
          ? 'err'
          : res.event.level === 'critical'
            ? 'err'
            : res.event.level === 'warning'
              ? 'warn'
              : 'ok';
        logTerminal(type, res.message);
        break;
      }

      case 'scan': {
        const res = platform.scanQR(args[0]);
        logTerminal(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'return': {
        const res = platform.returnGear(args[0], args[1]?.toLowerCase() === 'late');
        logTerminal(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'cancel': {
        const res = platform.cancelReservation(args[0]);
        logTerminal(res.ok ? 'ok' : 'err', `[STATE] ${res.message}`);
        break;
      }

      case 'unblock': {
        const res = platform.unblockAndAddQuota(10);
        logTerminal('ok', res.message);
        break;
      }

      case 'clear':
        platform.terminalLogs = [];
        renderTerminal();
        return;

      default:
        logTerminal('err', `Unknown command: "${cmd}". Type "help".`);
    }

    renderAll();
  }

  // UI Listeners
  userSelect.addEventListener('change', (e) => {
    const res = platform.switchUser(e.target.value);
    logTerminal('info', res.message);
    renderAll();
  });

  document.getElementById('btn-unblock').addEventListener('click', () => {
    const res = platform.unblockAndAddQuota(5);
    logTerminal('ok', res.message);
    renderAll();
  });

  document.getElementById('btn-add-gpu').addEventListener('click', () => {
    const created = platform.createResource(
      'compute',
      `GPU Node RTX-${gpuCounter++}`,
      'NVIDIA RTX 4090 | 64GB RAM'
    );
    logTerminal('ok', `[FACTORY: ComputeFactory] Created #${created.id} ${created.name}`);
    renderAll();
  });

  document.getElementById('btn-add-vr').addEventListener('click', () => {
    const created = platform.createResource(
      'mobile',
      `VR Kit #${vrCounter}`,
      `LOCKER-B${vrCounter++}`
    );
    logTerminal('ok', `[FACTORY: MobileFactory] Created #${created.id} ${created.name}`);
    renderAll();
  });

  document.getElementById('reserve-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = platform.reserve(reserveResourceSelect.value, reserveHoursInput.value);
    logTerminal(res.ok ? 'ok' : 'err', res.message);
    renderAll();
  });

  resourcesList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;

    if (action === 'temp-warn') {
      logTerminal('warn', platform.setServerTemperature(id, 79, 2).message);
    } else if (action === 'temp-crit') {
      logTerminal('err', platform.setServerTemperature(id, 92, 6).message);
    } else if (action === 'temp-cool') {
      logTerminal('ok', platform.setServerTemperature(id, 42, 0).message);
    } else if (action === 'maint') {
      logTerminal('info', platform.toggleMaintenance(id).message);
    }
    renderAll();
  });

  reservationsList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-res-action]');
    if (!btn) return;
    const action = btn.dataset.resAction;
    let res;

    if (action === 'deploy') res = platform.deployCompute(btn.dataset.id);
    if (action === 'scan') res = platform.scanQR(btn.dataset.qr);
    if (action === 'return-ok') res = platform.returnGear(btn.dataset.id, false);
    if (action === 'return-late') res = platform.returnGear(btn.dataset.id, true);
    if (action === 'cancel') {
      const r = platform.cancelReservation(btn.dataset.id);
      res = { ok: r.ok, message: `[STATE] ${r.message}` };
    }

    if (res) logTerminal(res.ok ? 'ok' : 'err', res.message);
    renderAll();
  });

  document.getElementById('terminal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(terminalInput.value);
    terminalInput.value = '';
  });

  terminalInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      historyIndex = Math.min(history.length - 1, historyIndex + 1);
      terminalInput.value = history[historyIndex];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      historyIndex = Math.max(-1, historyIndex - 1);
      terminalInput.value = historyIndex === -1 ? '' : history[historyIndex];
    }
  });

  document.getElementById('quick-commands').addEventListener('click', (e) => {
    const chip = e.target.closest('button[data-cmd]');
    if (!chip) return;
    runCommand(chip.dataset.cmd);
  });

  document.getElementById('btn-clear-terminal').addEventListener('click', () => {
    platform.terminalLogs = [];
    renderTerminal();
  });

  logTerminal('info', 'SmartDevLab ready. Type "help" or click a quick command above.');
  renderAll();
});
