"""STATE pattern.

A reservation behaves differently depending on its state:

    PendingState --(rules ok)--> ApprovedState
                 --(rules ko)--> RejectedState
    ApprovedState --(cancel)----> CancelledState

Reservation is the *context*: it stores the current state object and
delegates process() and cancel() to it. No long if/elif chain in the caller.
"""


def result(ok, message):
    return {"ok": ok, "message": message}


class ReservationState:
    """Common interface of every state."""

    name = "State"
    code = "state"

    def handle(self, reservation):
        raise NotImplementedError

    def cancel(self, reservation):
        return result(False, "Cannot cancel from %s state." % self.name)


class PendingState(ReservationState):
    """Checks the rules, then moves to Approved or Rejected."""

    name = "Pending"
    code = "pending"

    def handle(self, reservation):
        student = reservation.student
        resource = reservation.resource

        if student.blocked:
            reservation.set_state(RejectedState("Student is blocked"))
            return result(False, "Rejected: %s is blocked." % student.name)

        if not resource.is_available():
            reservation.set_state(RejectedState("Resource unavailable"))
            return result(False, "Rejected: %s is unavailable." % resource.name)

        if student.quota_hours < reservation.total_cost:
            reservation.set_state(RejectedState("Not enough quota"))
            return result(
                False,
                "Rejected: %s needs %sh (has %sh)."
                % (student.name, reservation.total_cost, student.quota_hours),
            )

        # Every rule passed: approve.
        student.freeze_hours(reservation.total_cost)
        resource.available = False
        reservation.set_state(ApprovedState())
        return result(
            True,
            "Approved #%s for %s (%sh frozen)."
            % (reservation.id, student.name, reservation.total_cost),
        )


class ApprovedState(ReservationState):
    """The reservation is confirmed; cancelling refunds the quota."""

    name = "Approved"
    code = "approved"

    def handle(self, reservation):
        return result(True, "Reservation #%s is active." % reservation.id)

    def cancel(self, reservation):
        if reservation.active or reservation.completed:
            return result(False, "Cannot cancel: already started or completed.")
        reservation.student.refund_hours(reservation.total_cost)
        reservation.resource.release()
        reservation.set_state(CancelledState())
        return result(
            True,
            "Reservation #%s cancelled (%sh refunded)."
            % (reservation.id, reservation.total_cost),
        )


class RejectedState(ReservationState):
    name = "Rejected"
    code = "rejected"

    def __init__(self, reason):
        self.reason = reason

    def handle(self, reservation):
        return result(False, "Reservation #%s rejected: %s" % (reservation.id, self.reason))


class CancelledState(ReservationState):
    name = "Cancelled"
    code = "cancelled"

    def handle(self, reservation):
        return result(False, "Reservation #%s is cancelled." % reservation.id)


class Reservation:
    """Context: keeps a state object and delegates to it."""

    def __init__(self, res_id, student, resource, hours,
                 addons=None, environment_desc=None, total_cost=None):
        self.id = res_id
        self.student = student
        self.resource = resource
        self.hours = hours
        self.addons = list(addons or [])
        self.environment_desc = environment_desc
        self.total_cost = hours if total_cost is None else total_cost
        self.state = PendingState()
        self.active = False
        self.completed = False

    def set_state(self, new_state):
        self.state = new_state

    def process(self):
        return self.state.handle(self)

    def cancel(self):
        return self.state.cancel(self)
