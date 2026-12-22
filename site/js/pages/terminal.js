document.addEventListener('DOMContentLoaded', () => {
  const platform = new window.SmartDevLabPlatform();
  const { escapeHtml, initHeader } = window.SmartDevLabUI;

  const outputEl = document.getElementById('terminal-output');
  const inputEl = document.getElementById('terminal-input');
  const history = [];
  let historyIndex = -1;

  function renderTerminal() {
    outputEl.innerHTML = platform.terminalLogs
      .map(
        (entry) =>
          `<div class="term-line term-${entry.type}">[${entry.timestamp}] ${escapeHtml(entry.text)}</div>`
      )
      .join('');
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  const header = initHeader('terminal', platform, renderTerminal);

  function log(type, text) {
    platform.pushTerminalLog(type, text);
    renderTerminal();
  }

  function runCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    history.unshift(trimmed);
    historyIndex = -1;
    log('cmd', `smartdevlab> ${trimmed}`);

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case 'help':
        log(
          'info',
          [
            'Commands:',
            '  login <name|role>                - Direct login (amine, sara, youssef, karim, leila, nadia)',
            '  reserve <id> [h] [addons...]     - [STATE + DECORATOR] addons: pytorch, gpu, backup',
            '  deploy <resaId>                  - Start SSH container',
            '  temp <nodeId> <degC> [min]       - [OBSERVER] Update server temperature',
            '  scan <qrCode>                    - Unlock mobile locker',
            '  return <resaId> [late]           - Return mobile gear',
            '  cancel <resaId>                  - [STATE] Cancel reservation',
            '  create <gpu|mobile> <name>       - [FACTORY] Create resource',
            '  unblock [studentId] [hours]      - Unblock student & add quota',
            '  status                           - Show users, resources & quota',
            '  clear                            - Clear terminal',
          ].join('\n')
        );
        break;

      case 'status': {
        const usersLine = platform.users
          .map((u) =>
            u.role === 'Student'
              ? `${u.name}(${u.quotaHours}h${u.blocked ? ',BLOCKED' : ''})`
              : `${u.name}(${u.role})`
          )
          .join(' | ');
        const lines = platform.resources.map(
          (r) =>
            `  #${r.id} ${r.name} [${r.category}] - ${
              r.inMaintenance ? 'MAINTENANCE' : r.available ? 'AVAILABLE' : 'IN USE'
            }${r.category === 'Compute' ? ` (${r.temperature}°C)` : ''}`
        );
        log('info', `Active: ${platform.activeUser.name} (${platform.activeUser.role})\nUsers: ${usersLine}\n${lines.join('\n')}`);
        break;
      }

      case 'login': {
        const res = platform.switchUser(args.join(' '));
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'create': {
        const type = args[0]?.toLowerCase();
        const name = args.slice(1).join(' ');
        if (!type || !name) {
          log('warn', 'Usage: create <gpu|mobile> <name>');
          break;
        }
        const created = platform.createResource(type === 'gpu' ? 'compute' : 'mobile', name);
        log(created.ok ? 'ok' : 'err', created.message);
        break;
      }

      case 'reserve': {
        const resId = args[0];
        const hours = args[1] || 2;
        const addons = args.slice(2);
        const res = platform.reserve(resId, hours, addons);
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'deploy': {
        const res = platform.deployCompute(args[0]);
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'temp': {
        if (!args[0] || !args[1]) {
          log('warn', 'Usage: temp <nodeId> <degC> [minutes]');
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
        log(type, res.message);
        break;
      }

      case 'scan': {
        const res = platform.scanQR(args[0]);
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'return': {
        const res = platform.returnGear(args[0], args[1]?.toLowerCase() === 'late');
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'cancel': {
        const res = platform.cancelReservation(args[0]);
        log(res.ok ? 'ok' : 'err', `[STATE] ${res.message}`);
        break;
      }

      case 'unblock': {
        const res = platform.unblockAndAddQuota(args[0] || null, args[1] || 10);
        log(res.ok ? 'ok' : 'err', res.message);
        break;
      }

      case 'clear':
        platform.clearTerminalLogs();
        renderTerminal();
        return;

      default:
        log('err', `Unknown command: "${cmd}". Type "help".`);
    }

    header.renderUserBar();
    renderTerminal();
  }

  document.getElementById('terminal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(inputEl.value);
    inputEl.value = '';
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      historyIndex = Math.min(history.length - 1, historyIndex + 1);
      inputEl.value = history[historyIndex];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      historyIndex = Math.max(-1, historyIndex - 1);
      inputEl.value = historyIndex === -1 ? '' : history[historyIndex];
    }
  });

  document.getElementById('quick-commands').addEventListener('click', (e) => {
    const chip = e.target.closest('button[data-cmd]');
    if (!chip) return;
    runCommand(chip.dataset.cmd);
  });

  document.getElementById('btn-clear').addEventListener('click', () => {
    platform.clearTerminalLogs();
    renderTerminal();
  });

  renderTerminal();
});
