/**
 * OBSERVER PATTERN
 * Subject 1: TemperatureMonitor
 * Observers: OverheatGuardObserver, TechnicianObserver, StudentObserver,
 *            TerminalObserver, NotificationObserver
 * Subject 2: ResourceAvailabilityMonitor
 * Observer : AvailableResourceObserver (notifie tous les etudiants qu'une
 *            ressource vient d'etre liberee)
 */

class TemperatureEvent {
  constructor({ node, temperature, overheatMinutes, level }) {
    this.node = node;
    this.temperature = temperature;
    this.overheatMinutes = overheatMinutes;
    this.level = level; // 'normal' | 'warning' | 'critical'
    this.timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
  }
}

class Observer {
  update(_event) {
    throw new Error('update(event) must be implemented.');
  }
}

class Subject {
  constructor() {
    this.observers = [];
  }

  attach(observer) {
    if (!this.observers.includes(observer)) {
      this.observers.push(observer);
    }
  }

  detach(observer) {
    this.observers = this.observers.filter((obs) => obs !== observer);
  }

  notify(event) {
    for (const observer of this.observers) {
      observer.update(event);
    }
  }
}

class TemperatureMonitor extends Subject {
  constructor() {
    super();
    this.warningThreshold = 75;
    this.criticalThreshold = 85;
  }

  getLevel(temperature) {
    if (temperature >= this.criticalThreshold) return 'critical';
    if (temperature >= this.warningThreshold) return 'warning';
    return 'normal';
  }

  setTemperature(node, temperature, overheatMinutes = 0) {
    node.temperature = temperature;
    node.overheatMinutes = overheatMinutes;

    const event = new TemperatureEvent({
      node,
      temperature,
      overheatMinutes,
      level: this.getLevel(temperature),
    });

    this.notify(event);
    return event;
  }
}

// Observer 1: Stops session if temperature >= 85°C for > 5 minutes
class OverheatGuardObserver extends Observer {
  constructor(onAutoStop) {
    super();
    this.onAutoStop = onAutoStop;
  }

  update(event) {
    if (event.level === 'critical' && event.overheatMinutes > 5) {
      this.onAutoStop(event);
    }
  }
}

// Observer 2: Alerts lab technician on high or critical temperature
class TechnicianObserver extends Observer {
  constructor(onTechAlert) {
    super();
    this.onTechAlert = onTechAlert;
  }

  update(event) {
    if (event.level === 'warning' || event.level === 'critical') {
      const message =
        event.level === 'critical'
          ? `CRITICAL: ${event.node.name} at ${event.temperature}°C for ${event.overheatMinutes} min!`
          : `Warning: ${event.node.name} is getting hot (${event.temperature}°C).`;
      this.onTechAlert(message, event);
    }
  }
}

// Observer 3: Warns the student running a job on that node
class StudentObserver extends Observer {
  constructor(onStudentNotice) {
    super();
    this.onStudentNotice = onStudentNotice;
  }

  update(event) {
    if (event.node.available) return;
    if (event.level === 'warning' || event.level === 'critical') {
      this.onStudentNotice(
        `Your session on ${event.node.name} reached ${event.temperature}°C.`,
        event
      );
    }
  }
}

// Observer 5: Sends an in-app notification to the student who reserved the node
class NotificationObserver extends Observer {
  constructor(onNotifyStudent) {
    super();
    this.onNotifyStudent = onNotifyStudent;
  }

  update(event) {
    if (event.level === 'normal') return;
    this.onNotifyStudent(event);
  }
}

// Observer 4: Logs every temperature update to the terminal & live feed
class TerminalObserver extends Observer {
  constructor(onLog) {
    super();
    this.onLog = onLog;
  }

  update(event) {
    this.onLog(event);
  }
}

/* ------------------------------------------------------------------ *
 * Second subject: a resource has just been freed.
 * When a student finishes using a resource (return, cancellation or
 * automatic stop), every student is notified that the resource is
 * free again and can be reserved.
 * ------------------------------------------------------------------ */

class ResourceEvent {
  constructor({ resource, releasedBy = null, reason = 'released' }) {
    this.resource = resource;
    this.releasedBy = releasedBy;
    this.reason = reason; // 'returned' | 'cancelled' | 'overheat'
    this.timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
  }
}

class ResourceAvailabilityMonitor extends Subject {
  publish(resource, releasedBy = null, reason = 'released') {
    const event = new ResourceEvent({ resource, releasedBy, reason });
    this.notify(event);
    return event;
  }
}

// Observer 6: tells every student that the resource is available again
class AvailableResourceObserver extends Observer {
  constructor(onResourceFree) {
    super();
    this.onResourceFree = onResourceFree;
  }

  update(event) {
    this.onResourceFree(event);
  }
}

window.SmartDevLabObserver = {
  TemperatureEvent,
  Observer,
  Subject,
  TemperatureMonitor,
  OverheatGuardObserver,
  TechnicianObserver,
  StudentObserver,
  TerminalObserver,
  NotificationObserver,
  ResourceEvent,
  ResourceAvailabilityMonitor,
  AvailableResourceObserver,
};
