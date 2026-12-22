"""SmartDevLab engine - connects the four design patterns.

    Factory   : create hardware without naming concrete classes
    State     : reservation lifecycle
    Observer  : temperature alerts
    Decorator : add-ons that change the environment and its price
"""

from models.users import Administrator, Student, Technician
from patterns.decorator import build_decorated_environment
from patterns.factory import ComputeFactory, MobileFactory
from patterns.observer import (
    OverheatGuardObserver,
    StudentObserver,
    TechnicianObserver,
    TemperatureMonitor,
    TerminalObserver,
)
from patterns.state import Reservation


class SmartDevLabPlatform:
    def __init__(self):
        self.compute_factory = ComputeFactory()
        self.mobile_factory = MobileFactory()
        self.monitor = TemperatureMonitor()

        self.users = []
        self.resources = []
        self.reservations = []
        self.active_user = None
        self._next_resource_id = 1
        self._next_reservation_id = 1

        self._setup_observers()
        self._init_data()

    # ------------------------------------------------------------------
    # Observer pattern: who reacts to a temperature change
    # ------------------------------------------------------------------
    def _setup_observers(self):
        def on_overheat(event):
            reservation = next(
                (
                    r
                    for r in self.reservations
                    if r.resource.id == event.node.id and r.active
                ),
                None,
            )
            if reservation:
                self._auto_stop(reservation, event)
            else:
                print(
                    "  [Observer] OverheatGuard: no active session on %s."
                    % event.node.name
                )

        # Order matters: warn first, stop last, so the student notice still
        # sees the node as busy.
        self.monitor.attach(
            TerminalObserver(
                lambda e: print(
                    "  [Observer] Terminal: %s %s C (overheat %s min)"
                    % (e.node.name, e.temperature, e.overheat_minutes)
                )
            )
        )
        self.monitor.attach(
            TechnicianObserver(
                lambda msg, e: print("  [Observer] Technician: %s" % msg)
            )
        )
        self.monitor.attach(
            StudentObserver(lambda msg, e: print("  [Observer] Student: %s" % msg))
        )
        self.monitor.attach(OverheatGuardObserver(on_overheat))

    # ------------------------------------------------------------------
    # Default data (the Factory pattern builds the initial hardware)
    # ------------------------------------------------------------------
    def _init_data(self):
        self.users = [
            Student(1, "Amine", 20),
            Student(2, "Sara", 14),
            Student(3, "Youssef", 5),
            Technician(4, "Karim"),
            Technician(5, "Leila"),
            Administrator(6, "Nadia"),
        ]
        self.users[2].blocked = True  # Youssef starts blocked (demo for the admin)
        self.active_user = self.users[0]

        self._create_resource("compute", "GPU Node A100", "NVIDIA A100 80GB | 64GB RAM")
        self._create_resource("compute", "IoT Cluster Jetson", "Jetson Orin | 4 ARM Nodes")
        self._create_resource("mobile", "VR Headset Quest 3", "LOCKER-A1")

    def _create_resource(self, type_, name, detail=None):
        """Private helper: choose a factory, let it build the product."""
        resource_id = self._next_resource_id
        self._next_resource_id += 1

        is_compute = type_ in ("compute", "gpu")
        factory = self.compute_factory if is_compute else self.mobile_factory

        config = {"id": resource_id, "name": name}
        if is_compute:
            config["specs"] = detail
        else:
            config["locker_id"] = detail

        resource = factory.create_resource(config)
        self.resources.append(resource)
        return resource

    # ------------------------------------------------------------------
    # Roles: one place decides what each user may do
    # ------------------------------------------------------------------
    def is_student(self):
        return self.active_user.role == "Student"

    def is_staff(self):
        return self.active_user.role in ("Technician", "Administrator")

    def is_admin(self):
        return self.active_user.role == "Administrator"

    def owns(self, reservation):
        return bool(reservation) and reservation.student.id == self.active_user.id

    def _deny(self, message):
        return {"ok": False, "message": message}

    # ------------------------------------------------------------------
    # Login (fake, no password)
    # ------------------------------------------------------------------
    def login_as(self, user_id):
        user = next((u for u in self.users if u.id == int(user_id)), None)
        if not user:
            return {"ok": False, "message": "User %s not found." % user_id}
        self.active_user = user
        return {"ok": True, "message": "Logged in as %s (%s)." % (user.name, user.role)}

    # ------------------------------------------------------------------
    # Factory pattern: staff can add hardware
    # ------------------------------------------------------------------
    def create_resource(self, type_, name, detail=None):
        if not self.is_staff():
            return self._deny(
                "Only Technician or Administrator can create hardware (you are %s)."
                % self.active_user.role
            )
        resource = self._create_resource(type_, name, detail)
        return {
            "ok": True,
            "message": "[FACTORY] Created #%s %s." % (resource.id, resource.name),
        }

    # ------------------------------------------------------------------
    # State + Decorator patterns: create a reservation
    # ------------------------------------------------------------------
    def reserve(self, resource_id, hours=2, addons=None):
        addons = addons or []

        if not self.is_student():
            return {"ok": False, "message": "Only a Student can reserve."}

        resource = next((r for r in self.resources if r.id == int(resource_id)), None)
        if not resource:
            return {"ok": False, "message": "Resource #%s not found." % resource_id}

        duration = max(1, int(hours or 2))
        environment_desc = None
        total_cost = duration

        # Decorator: only compute environments get add-ons.
        if resource.category == "Compute":
            environment = build_decorated_environment(addons)
            environment_desc = environment.get_description()
            total_cost = duration * environment.get_cost_per_hour()

        reservation = Reservation(
            self._next_reservation_id,
            self.active_user,
            resource,
            duration,
            addons=addons if resource.category == "Compute" else [],
            environment_desc=environment_desc,
            total_cost=total_cost,
        )
        self._next_reservation_id += 1
        self.reservations.insert(0, reservation)

        outcome = reservation.process()  # State pattern decides

        tag = "[STATE: %s]" % reservation.state.name
        if environment_desc:
            tag += " [DECORATOR: %s]" % environment_desc
        return {
            "ok": outcome["ok"],
            "reservation": reservation,
            "message": "%s %s" % (tag, outcome["message"]),
        }

    def deploy(self, reservation_id):
        reservation = next(
            (r for r in self.reservations if r.id == int(reservation_id)), None
        )
        if not reservation:
            return {"ok": False, "message": "Reservation #%s not found." % reservation_id}
        if not self.owns(reservation):
            return self._deny(
                "Reservation #%s belongs to %s."
                % (reservation.id, reservation.student.name)
            )
        if reservation.state.code != "approved":
            return {
                "ok": False,
                "message": "Cannot deploy: state is %s." % reservation.state.name,
            }
        if reservation.resource.category != "Compute":
            return {"ok": False, "message": "Only compute nodes can be deployed."}
        if reservation.active:
            return {
                "ok": False,
                "message": "Session #%s is already running." % reservation.id,
            }

        reservation.active = True
        message = reservation.resource.use()
        self.monitor.set_temperature(
            reservation.resource, reservation.resource.temperature, 0
        )
        if reservation.environment_desc:
            message += " (%s)" % reservation.environment_desc
        return {"ok": True, "message": message}

    def cancel(self, reservation_id):
        reservation = next(
            (r for r in self.reservations if r.id == int(reservation_id)), None
        )
        if not reservation:
            return {"ok": False, "message": "Reservation #%s not found." % reservation_id}
        if not self.owns(reservation):
            return self._deny(
                "Reservation #%s belongs to %s."
                % (reservation.id, reservation.student.name)
            )
        return reservation.cancel()

    # ------------------------------------------------------------------
    # Observer pattern: staff simulate a temperature
    # ------------------------------------------------------------------
    def set_temperature(self, node_id, temperature, minutes=0):
        if not self.is_staff():
            return self._deny(
                "Only Technician or Administrator can simulate temperature (you are %s)."
                % self.active_user.role
            )

        node = next((r for r in self.resources if r.id == int(node_id)), None)
        if not node or node.category != "Compute":
            return {"ok": False, "message": "Compute node #%s not found." % node_id}

        event = self.monitor.set_temperature(node, int(temperature), int(minutes or 0))
        return {
            "ok": True,
            "message": "[OBSERVER] %s %s C (%s min) -> %s"
            % (node.name, event.temperature, event.overheat_minutes, event.level.upper()),
        }

    def _auto_stop(self, reservation, event):
        """Called by OverheatGuardObserver: stop the session and refund hours."""
        reservation.active = False
        reservation.completed = True

        used = max(1, reservation.total_cost // 2)
        refunded = reservation.total_cost - used
        reservation.student.consume_hours(used)
        reservation.student.refund_hours(refunded)
        reservation.resource.release()

        print(
            "  [Observer] OverheatGuard: session #%s (%s) auto-stopped at %s C; "
            "%sh refunded; node freed."
            % (reservation.id, reservation.student.name, event.temperature, refunded)
        )

    # ------------------------------------------------------------------
    # Administrator: unblock a student / add quota
    # ------------------------------------------------------------------
    def unblock(self, student_id=None, hours=10):
        if not self.is_admin():
            return self._deny(
                "Only Administrator can unblock students or add quota (you are %s)."
                % self.active_user.role
            )

        if student_id:
            target = next(
                (u for u in self.users if u.role == "Student" and u.id == int(student_id)),
                None,
            )
        else:
            target = next(
                (u for u in self.users if u.role == "Student" and u.blocked), None
            )

        if not target:
            return {"ok": False, "message": "Student not found."}

        target.blocked = False
        target.quota_hours += max(1, int(hours or 10))
        return {
            "ok": True,
            "message": "%s unblocked, quota is now %sh."
            % (target.name, target.quota_hours),
        }
