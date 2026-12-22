"""OBSERVER pattern.

TemperatureMonitor is the subject: it knows nothing about who listens.
Each observer reacts in its own way when a temperature event is notified.

    TemperatureMonitor
        +-- TerminalObserver      logs every change
        +-- TechnicianObserver    alerts the technician
        +-- StudentObserver       warns the student running the job
        +-- OverheatGuardObserver stops the session if it is too hot too long
"""

from datetime import datetime


class TemperatureEvent:
    def __init__(self, node, temperature, overheat_minutes, level):
        self.node = node
        self.temperature = temperature
        self.overheat_minutes = overheat_minutes
        self.level = level  # normal | warning | critical
        self.timestamp = datetime.now().strftime("%H:%M:%S")


class Observer:
    def update(self, event):
        raise NotImplementedError


class Subject:
    """Attach / detach observers and notify them all."""

    def __init__(self):
        self.observers = []

    def attach(self, observer):
        if observer not in self.observers:
            self.observers.append(observer)

    def detach(self, observer):
        self.observers = [o for o in self.observers if o is not observer]

    def notify(self, event):
        for observer in self.observers:
            observer.update(event)


class TemperatureMonitor(Subject):
    """Subject: turns a temperature into an event and notifies everyone."""

    def __init__(self):
        super().__init__()
        self.warning_threshold = 75
        self.critical_threshold = 85

    def get_level(self, temperature):
        if temperature >= self.critical_threshold:
            return "critical"
        if temperature >= self.warning_threshold:
            return "warning"
        return "normal"

    def set_temperature(self, node, temperature, overheat_minutes=0):
        node.temperature = temperature
        node.overheat_minutes = overheat_minutes
        event = TemperatureEvent(
            node, temperature, overheat_minutes, self.get_level(temperature)
        )
        self.notify(event)
        return event


class OverheatGuardObserver(Observer):
    """Reacts only when it is critical for more than 5 minutes."""

    def __init__(self, on_auto_stop):
        self.on_auto_stop = on_auto_stop

    def update(self, event):
        if event.level == "critical" and event.overheat_minutes > 5:
            self.on_auto_stop(event)


class TechnicianObserver(Observer):
    """Warns the technician on warning or critical temperature."""

    def __init__(self, on_alert):
        self.on_alert = on_alert

    def update(self, event):
        if event.level == "critical":
            self.on_alert(
                "CRITICAL: %s at %s C for %s min!"
                % (event.node.name, event.temperature, event.overheat_minutes),
                event,
            )
        elif event.level == "warning":
            self.on_alert(
                "Warning: %s is getting hot (%s C)."
                % (event.node.name, event.temperature),
                event,
            )


class StudentObserver(Observer):
    """Warns the student only if the node is currently running a job."""

    def __init__(self, on_notice):
        self.on_notice = on_notice

    def update(self, event):
        if not event.node.available and event.level in ("warning", "critical"):
            self.on_notice(
                "Your session on %s reached %s C."
                % (event.node.name, event.temperature),
                event,
            )


class TerminalObserver(Observer):
    """Logs every temperature change."""

    def __init__(self, on_log):
        self.on_log = on_log

    def update(self, event):
        self.on_log(event)
