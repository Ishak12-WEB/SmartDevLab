/**
 * Shared Header, Direct Role+User Login & Feedback Helpers
 */

window.SmartDevLabUI = {
  escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  },

  showFeedback(el, ok, message, customLevel = null) {
    if (!el) return;
    const level = customLevel || (ok ? 'ok' : 'err');
    el.className = `feedback show ${level}`;
    el.textContent = message;
  },

  initHeader(activePage, platform, onUpdate) {
    const header = document.getElementById('app-header');
    if (!header) return;
    const escapeHtml = (text) => window.SmartDevLabUI.escapeHtml(text);

    const links = [
      { id: 'reservations', href: 'index.html', label: 'Reservations', tag: 'State + Decorator', cls: 'tag-state' },
      { id: 'resources', href: 'resources.html', label: 'Resources', tag: 'Factory', cls: 'tag-factory' },
      { id: 'monitor', href: 'monitor.html', label: 'Temp Monitor', tag: 'Observer', cls: 'tag-observer' },
      { id: 'terminal', href: 'terminal.html', label: 'Terminal', tag: 'CLI', cls: 'tag-terminal' },
    ];

    header.innerHTML = `
      <div class="topbar-inner">
        <a href="index.html" class="brand">
          <span class="logo-dot"></span>
          <span>SmartDevLab</span>
        </a>
        <div class="user-bar">
          <label for="global-role-select" class="muted">Role:</label>
          <select id="global-role-select" aria-label="User Type">
            <option value="Student">Student</option>
            <option value="Technician">Technician</option>
            <option value="Administrator">Administrator</option>
          </select>
          <select id="global-user-select" aria-label="Fake User"></select>
          <span id="global-quota-pill" class="quota-pill"></span>
          <span class="notif-wrap">
            <button id="notif-btn" type="button" class="notif-btn" aria-label="Notifications" title="Notifications">&#128276;<span id="notif-count" class="notif-count" hidden></span></button>
            <div id="notif-panel" class="notif-panel" hidden></div>
          </span>
          <button id="global-switch-btn" type="button" class="btn btn-sm btn-accent">Switch user</button>
          <button id="global-reset-btn" type="button" class="btn btn-sm btn-secondary">Reset</button>
        </div>
      </div>
      <nav class="nav" aria-label="Main Navigation">
        ${links
          .map(
            (l) =>
              `<a href="${l.href}" class="nav-link ${l.id === activePage ? 'active' : ''}">${l.label} <span class="tag ${l.cls}">${l.tag}</span></a>`
          )
          .join('')}
      </nav>
    `;

    const roleSelect = document.getElementById('global-role-select');
    const userSelect = document.getElementById('global-user-select');
    const quotaPill = document.getElementById('global-quota-pill');
    const notifBtn = document.getElementById('notif-btn');
    const notifPanel = document.getElementById('notif-panel');
    const notifCount = document.getElementById('notif-count');

    const renderNotifications = () => {
      const mine = (platform.notifications || []).filter(
        (n) => n.userId === platform.activeUser.id
      );
      const unread = mine.filter((n) => !n.read).length;
      notifCount.hidden = unread === 0;
      notifCount.textContent = unread > 9 ? '9+' : String(unread);
      notifPanel.innerHTML = mine.length
        ? mine
            .map(
              (n) =>
                `<div class="notif-item ${n.read ? '' : 'unread'} ${n.level}">
                   <span>${escapeHtml(n.text)}</span>
                   <span class="n-meta">${n.time}</span>
                 </div>`
            )
            .join('')
        : '<p class="notif-empty">No notifications for this user.</p>';
    };

    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifPanel.hidden = !notifPanel.hidden;
      if (!notifPanel.hidden) {
        (platform.notifications || []).forEach((n) => {
          if (n.userId === platform.activeUser.id) n.read = true;
        });
        platform._saveToStorage();
        renderNotifications();
      }
    });

    document.addEventListener('click', (e) => {
      if (!notifPanel.hidden && !e.target.closest('.notif-wrap')) {
        notifPanel.hidden = true;
      }
    });

    const renderUserBar = () => {
      const activeRole = platform.activeUser.role;
      roleSelect.value = activeRole;

      const usersOfRole = platform.users.filter((u) => u.role === activeRole);
      userSelect.innerHTML = usersOfRole
        .map(
          (u) =>
            `<option value="${u.id}" ${u.id === platform.activeUser.id ? 'selected' : ''}>${
              u.role === 'Student' ? `${u.name} (${u.quotaHours}h)` : u.name
            }</option>`
        )
        .join('');

      const u = platform.activeUser;
      if (u.role === 'Student') {
        quotaPill.className = `quota-pill ${u.blocked ? 'blocked' : ''}`;
        quotaPill.textContent = `${u.name}: ${u.quotaHours}h | ${u.blocked ? 'BLOCKED' : 'Active'}`;
      } else {
        quotaPill.className = 'quota-pill';
        quotaPill.textContent = `${u.name} (${u.role})`;
      }

      renderNotifications();
    };

    // Choosing user type logs in directly as the first fake user of that type
    roleSelect.addEventListener('change', (e) => {
      platform.loginByRole(e.target.value);
      renderUserBar();
      if (onUpdate) onUpdate();
    });

    // Choosing a specific fake user logs in directly
    userSelect.addEventListener('change', (e) => {
      platform.switchUser(e.target.value);
      renderUserBar();
      if (onUpdate) onUpdate();
    });

    document.getElementById('global-reset-btn').addEventListener('click', () => {
      platform.resetDemo();
      renderUserBar();
      if (!platform.loginComplete) openLoginGate();
      if (onUpdate) onUpdate();
    });

    /* ---------------- Fake login gate (no password, no backend) ---------------- */

    const ROLE_INFO = {
      Student: { icon: '🎓', desc: 'Reserve GPU / VR gear and spend quota hours.' },
      Technician: { icon: '🛠️', desc: 'Create resources via the Factory, isolate hardware.' },
      Administrator: { icon: '🛡️', desc: 'Unblock students and grant extra quota.' },
    };

    const gate = document.createElement('div');
    gate.id = 'login-gate';
    gate.className = 'login-gate';
    gate.innerHTML = `
      <div class="login-card" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <div>
          <h2 id="login-title">SmartDevLab <span class="tag tag-decorator">demo login</span></h2>
          <p class="muted">Pick a user type — you are logged in instantly. No password, every account is fake.</p>
        </div>
        <div class="login-roles" id="login-roles">
          ${Object.entries(ROLE_INFO)
            .map(
              ([role, info]) => `
              <button type="button" class="role-card" data-role="${role}">
                <span class="role-icon">${info.icon}</span>
                <span class="role-name">${role}</span>
                <span class="role-desc">${info.desc}</span>
              </button>`
            )
            .join('')}
        </div>
        <div class="login-users" id="login-users"></div>
        <p class="muted" id="login-hint">Choose a role to see its users.</p>
      </div>
    `;
    document.body.appendChild(gate);

    const rolesEl = gate.querySelector('#login-roles');
    const usersEl = gate.querySelector('#login-users');
    const hintEl = gate.querySelector('#login-hint');

    const showUsersOfRole = (role) => {
      rolesEl.querySelectorAll('.role-card').forEach((b) => {
        b.classList.toggle('active', b.dataset.role === role);
      });
      const usersOfRole = platform.users.filter((u) => u.role === role);
      hintEl.textContent = `${usersOfRole.length} ${role} account(s) — click one to log in.`;
      usersEl.innerHTML = usersOfRole
        .map(
          (u) => `
          <button type="button" class="user-pick" data-user="${u.id}">
            <span>${escapeHtml(u.name)}</span>
            <span class="u-meta">${
              u.role === 'Student'
                ? `${u.quotaHours}h${u.blocked ? ' · BLOCKED' : ''}`
                : u.role
            }</span>
          </button>`
        )
        .join('');
    };

    function openLoginGate() {
      const activeRole = platform.activeUser ? platform.activeUser.role : 'Student';
      showUsersOfRole(activeRole);
      gate.classList.add('show');
      const first = gate.querySelector('.role-card');
      if (first) first.focus();
    }

    function closeLoginGate() {
      gate.classList.remove('show');
    }

    rolesEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.role-card');
      if (btn) showUsersOfRole(btn.dataset.role);
    });

    usersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.user-pick');
      if (!btn) return;
      const result = platform.loginAs(btn.dataset.user);
      if (!result.ok) return;
      closeLoginGate();
      renderUserBar();
      if (onUpdate) onUpdate();
    });

    document
      .getElementById('global-switch-btn')
      .addEventListener('click', openLoginGate);

    renderUserBar();
    if (!platform.loginComplete) openLoginGate();
    return { renderUserBar, openLoginGate };
  },
};
