"""Fake users and roles. No password, no real authentication.

    Student       -> owns a quota, can reserve hardware
    Technician    -> manages hardware and simulates temperature
    Administrator -> Technician powers + unblock students / add quota
"""


class User:
    def __init__(self, user_id, name, role):
        self.id = user_id
        self.name = name
        self.role = role


class Student(User):
    def __init__(self, user_id, name, quota_hours=20):
        super().__init__(user_id, name, "Student")
        self.quota_hours = quota_hours   # hours still available
        self.frozen_hours = 0            # hours locked by reservations
        self.blocked = False             # blocked students cannot reserve

    def freeze_hours(self, hours):
        """Move hours from the available quota to the frozen part."""
        if self.quota_hours < hours:
            return False
        self.quota_hours -= hours
        self.frozen_hours += hours
        return True

    def refund_hours(self, hours):
        """Give frozen hours back to the available quota."""
        amount = min(self.frozen_hours, hours)
        self.frozen_hours -= amount
        self.quota_hours += amount

    def consume_hours(self, hours):
        """Burn frozen hours (a session that really ran)."""
        self.frozen_hours -= min(self.frozen_hours, hours)


class Technician(User):
    def __init__(self, user_id, name):
        super().__init__(user_id, name, "Technician")


class Administrator(User):
    def __init__(self, user_id, name):
        super().__init__(user_id, name, "Administrator")
