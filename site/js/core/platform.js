/**
 * SmartDevLab Platform Engine
 * Connects all 4 Design Patterns:
 *  - Factory Pattern (ComputeFactory / MobileFactory)
 *  - State Pattern (Reservation states)
 *  - Observer Pattern (TemperatureMonitor -> 4 Observers)
 *  - Decorator Pattern (ComputeEnvironment + Add-on Decorators)
 */

const STORAGE_KEY = 'smartdevlab_state_v2';

class SmartDevLabPlatform {
  constructor() {
    const { ComputeFactory, MobileFactory } = window.SmartDevLabFactory;
    const {
      TemperatureMonitor,
      OverheatGuardObserver,
      TechnicianObserver,
      StudentObserver,
      TerminalObserver,
      NotificationObserver,
      ResourceAvailabilityMonitor,
      AvailableResourceObserver,
    } = window.SmartDevLabObserver;

    this.computeFactory = new ComputeFactory();
    this.mobileFactory = new MobileFactory();
    this.temperatureMonitor = new TemperatureMonitor();
    this.resourceMonitor = new ResourceAvailabilityMonitor();

    this.resources = [];
    this.reservations = [];
    this.observerFeed = [];
    this.terminalLogs = [];
    this.notifications = [];
    this.users = [];
    this.activeUser = null;
    this.loginComplete = false;
    this._nextResId = 1;
    this._nextReservationId = 1;

    this._setupObservers(
      NotificationObserver,
      OverheatGuardObserver,
      TechnicianObserver,
      StudentObserver,
      TerminalObserver,
      AvailableResourceObserver
    );

    if (!this._loadFromStorage()) {
      this._initDefaultData();
      this._saveToStorage();
    }
  }

  _setupObservers(
    NotificationObserver,
    OverheatGuardObserver,
    TechnicianObserver,
    StudentObserver,
    TerminalObserver,
    AvailableResourceObserver
  ) {
    // Observer 5: in-app notification for the student who owns the session.
    // Attached first so the reservation is still active when it reacts.
    this.temperatureMonitor.attach(
      new NotificationObserver((event) => {
        const active = this.reservations.find(
          (r) => r.resource.id === event.node.id && r.active
        );
        if (!active) return;
        this._notifyUser(
          active.student.id,
          `${event.node.name}: ${event.temperature}°C for ${event.overheatMinutes} min (${event.level}).`,
          event.level
        );
      })
    );

    this.temperatureMonitor.attach(
      new OverheatGuardObserver((event) => {
        const activeRes = this.reservations.find(
          (r) => r.resource.id === event.node.id && r.active
        );
        if (activeRes) {
          this._interruptOverheatedSession(activeRes, event);
        } else {
          this._pushObserverLog(
            'OverheatGuardObserver',
            'critical',
            `Critical temp on ${event.node.name} (${event.temperature}°C / ${event.overheatMinutes}m) — no active session.`
          );
        }
      })
    );

    this.temperatureMonitor.attach(
      new TechnicianObserver((msg, event) => {
        this._pushObserverLog('TechnicianObserver', event.level, msg);
      })
    );

    this.temperatureMonitor.attach(
      new StudentObserver((msg, event) => {
        this._pushObserverLog('StudentObserver', event.level, msg);
      })
    );

    this.temperatureMonitor.attach(
      new TerminalObserver((event) => {
        this._pushObserverLog(
          'TerminalObserver',
          event.level,
          `${event.node.name}: ${event.temperature}°C (overheat: ${event.overheatMinutes} min)`
        );
      })
    );

    // Observer 6 (second subject): when a resource is freed, every student
    // receives a notification saying it can be reserved again.
    this.resourceMonitor.attach(
      new AvailableResourceObserver((event) => {
        this._notifyAllStudents(
          `${event.resource.name} is now FREE — ${event.reason}${event.releasedBy ? ` by ${event.releasedBy}` : ''}. You can reserve it again.`,
          'ok'
        );
        this._pushObserverLog(
          'AvailableResourceObserver',
          'ok',
          `${event.resource.name} released (${event.reason}) — all students notified.`
        );
        this._saveToStorage();
      })
    );
  }

  _initDefaultData() {
    const { Student, Technician, Administrator } = window.SmartDevLabUsers;
    // Multiple fake users across all 3 roles
    this.users = [
      new Student(1, 'Amine', 20),
      new Student(2, 'Sara', 14),
      new Student(3, 'Youssef', 5),
      new Technician(4, 'Karim'),
      new Technician(5, 'Leila'),
      new Administrator(6, 'Nadia'),
    ];
    this.activeUser = this.users[0];
    this.loginComplete = false;
    this.resources = [];
    this.reservations = [];
    this.observerFeed = [];
    this.notifications = [];
    this.terminalLogs = [
      {
        timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
        type: 'info',
        text: 'SmartDevLab Terminal ready. Type "help" to see commands.',
      },
    ];
    this._nextResId = 1;
    this._nextReservationId = 1;

    this._createResourceObject('compute', 'GPU Node A100', 'NVIDIA A100 80GB | 64GB RAM');
    this._createResourceObject('compute', 'IoT Cluster Jetson', 'Jetson Orin | 4 ARM Nodes');
    this._createResourceObject('mobile', 'VR Headset Quest 3', 'LOCKER-A1');
  }

  _createResourceObject(type, name, detail) {
    const id = this._nextResId++;
    const isCompute = type === 'compute' || type === 'gpu';
    const factory = isCompute ? this.computeFactory : this.mobileFactory;
    const resource = factory.createResource({
      id,
      name,
      specs: isCompute ? detail : undefined,
      lockerId: !isCompute ? detail : undefined,
    });
    this.resources.push(resource);
    return resource;
  }

  _saveToStorage() {
    if (typeof localStorage === 'undefined') return;
    const snapshot = {
      nextResId: this._nextResId,
      nextReservationId: this._nextReservationId,
      activeUserId: this.activeUser ? this.activeUser.id : 1,
      loginComplete: Boolean(this.loginComplete),
      users: this.users.map((u) => ({ ...u })),
      resources: this.resources.map((r) => ({ ...r })),
      reservations: this.reservations.map((r) => ({
        id: r.id,
        studentId: r.student.id,
        resourceId: r.resource.id,
        hours: r.hours,
        addons: r.addons || [],
        environmentDesc: r.environmentDesc,
        totalCost: r.totalCost,
        stateCode: r.state.code,
        stateReason: r.state.reason || null,
        qrCode: r.qrCode,
        active: r.active,
        completed: r.completed,
      })),
      observerFeed: this.observerFeed,
      terminalLogs: this.terminalLogs,
      notifications: this.notifications,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  _loadFromStorage() {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    try {
      const data = JSON.parse(raw);
      const { Student, Technician, Administrator } = window.SmartDevLabUsers;
      const { ComputeNode, MobileGear } = window.SmartDevLabFactory;
      const {
        Reservation,
        PendingState,
        ApprovedState,
        RejectedState,
        CancelledState,
      } = window.SmartDevLabState;

      this._nextResId = data.nextResId || 1;
      this._nextReservationId = data.nextReservationId || 1;

      this.users = (data.users || []).map((u) => {
        if (u.role === 'Student') {
          const s = new Student(u.id, u.name, u.quotaHours);
          s.frozenHours = u.frozenHours || 0;
          s.blocked = Boolean(u.blocked);
          return s;
        }
        if (u.role === 'Administrator') return new Administrator(u.id, u.name);
        return new Technician(u.id, u.name);
      });

      this.activeUser =
        this.users.find((u) => u.id === data.activeUserId) || this.users[0];
      this.loginComplete = Boolean(data.loginComplete);

      this.resources = (data.resources || []).map((r) => {
        const inst =
          r.category === 'Compute'
            ? new ComputeNode(r.id, r.name, r.specs)
            : new MobileGear(r.id, r.name, r.lockerId);
        Object.assign(inst, r);
        return inst;
      });

      const stateFactory = {
        pending: () => new PendingState(),
        approved: () => new ApprovedState(),
        rejected: (reason) => new RejectedState(reason || 'Criteria not met'),
        cancelled: () => new CancelledState(),
      };

      this.reservations = (data.reservations || [])
        .map((r) => {
          const student = this.users.find((u) => u.id === r.studentId);
          const resource = this.resources.find((res) => res.id === r.resourceId);
          if (!student || !resource) return null;
          const res = new Reservation({
            id: r.id,
            student,
            resource,
            hours: r.hours,
            addons: r.addons || [],
            environmentDesc: r.environmentDesc || null,
            totalCost: r.totalCost ?? r.hours,
          });
          res.qrCode = r.qrCode;
          res.active = Boolean(r.active);
          res.completed = Boolean(r.completed);
          res.setState((stateFactory[r.stateCode] || stateFactory.pending)(r.stateReason));
          return res;
        })
        .filter(Boolean);

      this.observerFeed = data.observerFeed || [];
      this.terminalLogs = data.terminalLogs || [];
      this.notifications = data.notifications || [];
      return this.users.length > 0 && this.resources.length > 0;
    } catch (_err) {
      return false;
    }
  }

  resetDemo() {
    this._initDefaultData();
    this._saveToStorage();
  }

  /* ------------------------------------------------------------------
     ROLE RULES (single source of truth — UI and terminal both go through these)
       Student       : reserve / deploy / scan / return / cancel  -> own reservations only
       Technician    : create hardware, isolate/restore, simulate temperature
       Administrator : same as Technician + unblock students / add quota
     ------------------------------------------------------------------ */
  isStudent() {
    return this.activeUser.role === 'Student';
  }

  isStaff() {
    return this.activeUser.role === 'Technician' || this.activeUser.role === 'Administrator';
  }

  isAdmin() {
    return this.activeUser.role === 'Administrator';
  }

  ownsReservation(reservation) {
    return Boolean(reservation) && reservation.student.id === this.activeUser.id;
  }

  _deny(message) {
    return { ok: false, message };
  }

  _pushObserverLog(observerName, level, message) {
    this.observerFeed.unshift({
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      observerName,
      level,
      message,
    });
    if (this.observerFeed.length > 30) this.observerFeed.pop();
  }

  _pushNotification(userId, text, level = 'info') {
    this.notifications.unshift({
      id: `n${Date.now()}${Math.floor(Math.random() * 1000)}`,
      userId: Number(userId),
      text,
      level,
      time: new Date().toLocaleTimeString('en-US', { hour12: false }),
      read: false,
    });
    if (this.notifications.length > 40) this.notifications.pop();
  }

  _notifyUser(userId, text, level = 'info') {
    this._pushNotification(userId, text, level);
    this._saveToStorage();
  }

  // Sends the same notification to every student account
  _notifyAllStudents(text, level = 'info') {
    const students = this.users.filter((u) => u.role === 'Student');
    for (const student of students) {
      this._pushNotification(student.id, text, level);
    }
    return students.length;
  }

  // Announces that a resource is free again (Observer, second subject)
  _announceResourceFree(resource, releasedBy = null, reason = 'released') {
    if (!this.resourceMonitor) return;
    this.resourceMonitor.publish(resource, releasedBy, reason);
  }

  pushTerminalLog(type, text) {
    this.terminalLogs.push({
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      type,
      text,
    });
    if (this.terminalLogs.length > 80) this.terminalLogs.shift();
    this._saveToStorage();
  }

  clearTerminalLogs() {
    this.terminalLogs = [];
    this._saveToStorage();
  }

  // Direct login by role (picks first user of that role)
  loginByRole(role) {
    const found = this.users.find((u) => u.role.toLowerCase() === String(role).toLowerCase());
    if (!found) return { ok: false, message: `Role "${role}" not found.` };
    this.activeUser = found;
    this.loginComplete = true;
    this._saveToStorage();
    return { ok: true, message: `Logged in directly as ${found.name} (${found.role}).` };
  }

  // Direct login by user id or name
  switchUser(nameOrId) {
    const found = this.users.find(
      (u) =>
        String(u.id) === String(nameOrId) ||
        u.name.toLowerCase().includes(String(nameOrId).toLowerCase()) ||
        u.role.toLowerCase().includes(String(nameOrId).toLowerCase())
    );
    if (!found) return { ok: false, message: `User "${nameOrId}" not found.` };
    this.activeUser = found;
    this.loginComplete = true;
    this._saveToStorage();
    return { ok: true, message: `Logged in as ${found.name} (${found.role}).` };
  }

  /** Called by the login gate: pick a fake user and mark the session as logged in. */
  loginAs(userId) {
    return this.switchUser(userId);
  }

  // [FACTORY PATTERN] (Technician or Administrator)
  createResource(type, name, detail) {
    if (!this.isStaff()) {
      return this._deny(`Only Technician or Administrator can create hardware (you are ${this.activeUser.role}).`);
    }
    const resource = this._createResourceObject(type, name, detail);
    this._saveToStorage();
    return { ok: true, resource, message: `[FACTORY] Created #${resource.id} ${resource.name}.` };
  }

  // [STATE + DECORATOR PATTERNS]
  reserve(resourceId, hours = 2, addons = []) {
    const { Reservation } = window.SmartDevLabState;
    const { buildDecoratedEnvironment } = window.SmartDevLabDecorator;

    if (this.activeUser.role !== 'Student') {
      return {
        ok: false,
        message: `Logged in as ${this.activeUser.role}. Select Student role to create a reservation.`,
      };
    }

    const student = this.activeUser;
    const resource = this.resources.find((r) => r.id === Number(resourceId));
    if (!resource) return { ok: false, message: `Resource #${resourceId} not found.` };

    const duration = Math.max(1, Number(hours) || 2);
    let environmentDesc = null;
    let totalCost = duration;

    if (resource.category === 'Compute') {
      const env = buildDecoratedEnvironment(addons);
      environmentDesc = env.getDescription();
      totalCost = duration * env.getCostPerHour();
    }

    const reservation = new Reservation({
      id: this._nextReservationId++,
      student,
      resource,
      hours: duration,
      addons: resource.category === 'Compute' ? addons : [],
      environmentDesc,
      totalCost,
    });

    this.reservations.unshift(reservation);
    const result = reservation.process();
    this._notifyUser(
      student.id,
      result.ok
        ? `Reservation #${reservation.id} approved — ${reservation.totalCost}h frozen (${reservation.state.name}).`
        : `Reservation #${reservation.id} rejected — ${reservation.state.reason || 'criteria not met'}.`,
      result.ok ? 'ok' : 'error'
    );
    this._saveToStorage();

    const decoratorNote = environmentDesc ? ` [DECORATOR: ${environmentDesc}]` : '';
    return {
      ok: result.ok,
      reservation,
      message: `[STATE: ${reservation.state.name}]${decoratorNote} ${result.message}`,
    };
  }

  deployCompute(reservationId) {
    const res = this.reservations.find((r) => r.id === Number(reservationId));
    if (!res) return { ok: false, message: `Reservation #${reservationId} not found.` };
    if (!this.ownsReservation(res)) {
      return this._deny(`Reservation #${res.id} belongs to ${res.student.name}, not ${this.activeUser.name}.`);
    }
    if (res.state.code !== 'approved') {
      return { ok: false, message: `Cannot deploy: current state is ${res.state.name}.` };
    }
    if (res.resource.category !== 'Compute') {
      return { ok: false, message: 'Mobile gear uses QR locker scan, not SSH deploy.' };
    }
    if (res.active) return { ok: false, message: `Session #${res.id} is already running.` };

    res.active = true;
    const msg = res.resource.use();
    this.temperatureMonitor.setTemperature(res.resource, res.resource.temperature, 0);
    this._saveToStorage();
    return {
      ok: true,
      message: `${msg}${res.environmentDesc ? ` (${res.environmentDesc})` : ''}`,
    };
  }

  // [OBSERVER PATTERN]
  setServerTemperature(nodeId, temperature, overheatMinutes = 0) {
    if (!this.isStaff()) {
      return this._deny(`Only Technician or Administrator can simulate hardware temperature (you are ${this.activeUser.role}).`);
    }
    const node = this.resources.find((r) => r.id === Number(nodeId));
    if (!node || node.category !== 'Compute') {
      return { ok: false, message: `Compute node #${nodeId} not found.` };
    }
    const event = this.temperatureMonitor.setTemperature(
      node,
      Number(temperature),
      Number(overheatMinutes) || 0
    );
    this._saveToStorage();
    return {
      ok: true,
      event,
      message: `[OBSERVER] ${node.name} temp=${event.temperature}°C (${event.overheatMinutes}m) -> ${event.level.toUpperCase()}`,
    };
  }

  _interruptOverheatedSession(reservation, event) {
    reservation.active = false;
    reservation.completed = true;

    const usedCost = Math.max(1, Math.floor(reservation.totalCost / 2));
    const refunded = Math.max(0, reservation.totalCost - usedCost);
    reservation.student.consumeHours(usedCost);
    reservation.student.refundHours(refunded);
    reservation.resource.release();
    this._notifyUser(
      reservation.student.id,
      `Session #${reservation.id} auto-stopped at ${event.temperature}°C — ${refunded}h refunded.`,
      'critical'
    );
    this._announceResourceFree(reservation.resource, reservation.student.name, 'auto-stopped');

    const msg = `Session #${reservation.id} (${reservation.student.name}) auto-stopped (${event.temperature}°C for ${event.overheatMinutes} min). Error log sent; ${refunded}h refunded; node freed.`;
    this._pushObserverLog('OverheatGuardObserver', 'critical', msg);
    this.terminalLogs.push({
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      type: 'err',
      text: `[OBSERVER -> OverheatGuard] ${msg}`,
    });
  }

  scanQR(qrCode) {
    const res = this.reservations.find(
      (r) => r.qrCode && r.qrCode.toUpperCase() === String(qrCode).trim().toUpperCase()
    );
    if (!res) return { ok: false, message: `Invalid QR code: ${qrCode}` };
    if (!this.ownsReservation(res)) {
      return this._deny(`This locker belongs to ${res.student.name}, not ${this.activeUser.name}.`);
    }
    if (res.state.code !== 'approved') {
      return { ok: false, message: `Locker denied: state is ${res.state.name}.` };
    }
    if (res.active) return { ok: false, message: `Gear already picked up for #${res.id}.` };

    res.active = true;
    const msg = res.resource.use();
    this._saveToStorage();
    return { ok: true, message: `${msg} Loan timer started.` };
  }

  returnGear(reservationId, isLate = false) {
    const res = this.reservations.find((r) => r.id === Number(reservationId));
    if (!res) return { ok: false, message: `Reservation #${reservationId} not found.` };
    if (!this.ownsReservation(res)) {
      return this._deny(`Reservation #${res.id} belongs to ${res.student.name}, not ${this.activeUser.name}.`);
    }
    if (!res.active || res.resource.category !== 'Mobile') {
      return { ok: false, message: `No active mobile loan for #${reservationId}.` };
    }

    res.active = false;
    res.completed = true;
    res.student.consumeHours(res.totalCost);
    res.resource.release();
    this._announceResourceFree(res.resource, res.student.name, 'returned');

    if (isLate) {
      res.student.applyLatePenalty(3);
      this._saveToStorage();
      return {
        ok: false,
        message: `Late return! ${res.student.name} is now BLOCKED (-3h penalty).`,
      };
    }
    this._saveToStorage();
    return { ok: true, message: `${res.resource.name} returned on time. Locker closed.` };
  }

  cancelReservation(reservationId) {
    const res = this.reservations.find((r) => r.id === Number(reservationId));
    if (!res) return { ok: false, message: `Reservation #${reservationId} not found.` };
    if (!this.ownsReservation(res)) {
      return this._deny(`Reservation #${res.id} belongs to ${res.student.name}, not ${this.activeUser.name}.`);
    }
    const wasApproved = res.state.code === 'approved';
    const result = res.cancel();
    if (result.ok && wasApproved) {
      this._announceResourceFree(res.resource, res.student.name, 'cancelled');
    }
    this._saveToStorage();
    return result;
  }

  toggleMaintenance(resourceId) {
    if (this.activeUser.role === 'Student') {
      return {
        ok: false,
        message: 'Switch role to Technician or Administrator to isolate/restore hardware.',
      };
    }
    const resource = this.resources.find((r) => r.id === Number(resourceId));
    if (!resource) return { ok: false, message: `Resource #${resourceId} not found.` };

    resource.inMaintenance = !resource.inMaintenance;
    if (resource.inMaintenance) {
      resource.available = false;
      const impacted = this.reservations.filter(
        (r) => r.resource.id === resource.id && r.state.code === 'approved' && !r.completed
      );
      for (const r of impacted) {
        r.active = false;
        r.completed = true;
        r.student.refundHours(r.totalCost);
        r.setState(new window.SmartDevLabState.CancelledState());
      }
      this._saveToStorage();
      return { ok: true, message: `${resource.name} isolated for maintenance by ${this.activeUser.name}.` };
    }

    resource.release();
    if (resource.category === 'Compute') {
      this.temperatureMonitor.setTemperature(resource, 40, 0);
    }
    this._saveToStorage();
    return { ok: true, message: `${resource.name} restored to service by ${this.activeUser.name}.` };
  }

  unblockAndAddQuota(studentId = null, hours = 10) {
    if (!this.isAdmin()) {
      return this._deny(`Only Administrator can unblock students or add quota (you are ${this.activeUser.role}).`);
    }
    const target = studentId
      ? this.users.find((u) => u.role === 'Student' && u.id === Number(studentId))
      : this.users.find((u) => u.role === 'Student' && u.blocked) ||
        this.users.find((u) => u.role === 'Student');
    if (!target) return { ok: false, message: 'Student not found.' };

    target.blocked = false;
    target.quotaHours += Math.max(1, Number(hours) || 10);
    this._notifyUser(
      target.id,
      `Account unblocked by ${this.activeUser.name}. Quota is now ${target.quotaHours}h.`,
      'ok'
    );
    this._saveToStorage();
    return {
      ok: true,
      message: `${target.name} unblocked! Quota is now ${target.quotaHours}h.`,
    };
  }
}

window.SmartDevLabPlatform = SmartDevLabPlatform;
