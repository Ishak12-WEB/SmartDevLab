"""SmartDevLab - small terminal demo of four design patterns.

    State      patterns/state.py      reservation lifecycle
    Factory    patterns/factory.py    hardware creation
    Observer   patterns/observer.py   temperature alerts
    Decorator  patterns/decorator.py  compute add-ons

Run from this folder:  python main.py
"""

from core.platform import SmartDevLabPlatform
from patterns.decorator import build_decorated_environment

LINE = "-" * 62


# ----------------------------------------------------------------------
# Small input / display helpers
# ----------------------------------------------------------------------
def title(text):
    print("\n" + LINE)
    print(" " + text)
    print(LINE)


def ask(prompt, default=None):
    try:
        raw = input(prompt).strip()
    except EOFError:
        print()
        raise SystemExit(0)
    if raw == "" and default is not None:
        return str(default)
    return raw


def ask_int(prompt, default=None):
    while True:
        raw = ask(prompt, default)
        if raw == "":
            return None
        try:
            return int(raw)
        except ValueError:
            print("  ! Please type a number.")


def user_line(user):
    if user.role == "Student":
        extra = "%sh" % user.quota_hours
        if user.blocked:
            extra += "  BLOCKED"
        return "%-8s %-13s %s" % (user.name, user.role, extra)
    return "%-8s %s" % (user.name, user.role)


def resource_line(resource):
    if resource.in_maintenance:
        state = "MAINTENANCE"
    else:
        state = "AVAILABLE" if resource.available else "BUSY"

    if resource.category == "Compute":
        detail = "%s | %s C" % (resource.specs, resource.temperature)
    else:
        detail = "locker %s" % resource.locker_id

    return "  #%-2s %-20s %-8s %-11s %s" % (
        resource.id,
        resource.name,
        resource.category,
        state,
        detail,
    )


def reservation_line(res):
    line = "  #%-2s %-18s %-8s %-9s %sh" % (
        res.id,
        res.resource.name,
        res.student.name,
        res.state.name,
        res.hours,
    )
    if res.total_cost != res.hours:
        line += " -> %sh quota" % res.total_cost
    if res.environment_desc:
        line += "\n       env: %s" % res.environment_desc
    if getattr(res.state, "reason", None):
        line += "\n       reason: %s" % res.state.reason
    return line


# ----------------------------------------------------------------------
# Login (fake, no password)
# ----------------------------------------------------------------------
def login(platform):
    while True:
        title("DEMO LOGIN - pick a user type (fake accounts, no password)")
        print("  1) Student        (reserve + use hardware)")
        print("  2) Technician     (hardware + temperature)")
        print("  3) Administrator  (hardware + student quotas)")
        print("  0) Quit")

        choice = ask("User type: ")
        if choice == "0":
            raise SystemExit(0)

        role = {"1": "Student", "2": "Technician", "3": "Administrator"}.get(choice)
        if not role:
            print("  ! Choose 1, 2, 3 or 0.")
            continue

        users = [u for u in platform.users if u.role == role]
        print("\n  %s account(s):" % role)
        for index, user in enumerate(users, 1):
            print("   %d) %s" % (index, user_line(user)))

        pick = ask_int("  Pick a user (0 = back): ")
        if not pick:
            continue
        if pick < 1 or pick > len(users):
            print("  ! No such user.")
            continue

        print("  -> %s" % platform.login_as(users[pick - 1].id)["message"])
        return


# ----------------------------------------------------------------------
# Actions
# ----------------------------------------------------------------------
def show_resources(platform):
    title("RESOURCES")
    for resource in platform.resources:
        print(resource_line(resource))


def new_reservation(platform):
    title("NEW RESERVATION (State + Decorator)")
    for resource in platform.resources:
        print(resource_line(resource))

    resource_id = ask_int("\n  Resource id (0 = back): ")
    if not resource_id:
        return

    resource = next((r for r in platform.resources if r.id == resource_id), None)
    if not resource:
        print("  ! No resource with that id.")
        return

    hours = max(1, ask_int("  Hours (default 2): ", 2) or 2)

    addons = []
    if resource.category == "Compute":
        print("\n  Add-ons (Decorator): pytorch +1h/h, gpu +2h/h, backup +1h/h")
        raw = ask("  Add-ons (blank = none): ")
        addons = [a for a in raw.replace(",", " ").split() if a]

        environment = build_decorated_environment(addons)
        print(
            "  Preview: %s = %sh/h -> %sh total"
            % (
                environment.get_description(),
                environment.get_cost_per_hour(),
                hours * environment.get_cost_per_hour(),
            )
        )

    print("\n  -> %s" % platform.reserve(resource_id, hours, addons)["message"])


def cancel_reservation(platform):
    title("CANCEL A RESERVATION (State)")
    mine = [
        r
        for r in platform.reservations
        if r.student.id == platform.active_user.id
    ]
    if not mine:
        print("  (you have no reservation)")
        return

    for res in mine:
        print(reservation_line(res))

    res_id = ask_int("\n  Reservation id (0 = back): ")
    if not res_id:
        return
    print("  -> %s" % platform.cancel(res_id)["message"])


def deploy_reservation(platform):
    title("DEPLOY A COMPUTE SESSION")
    mine = [
        r
        for r in platform.reservations
        if r.student.id == platform.active_user.id
        and r.state.code == "approved"
        and r.resource.category == "Compute"
        and not r.active
    ]
    if not mine:
        print("  (no approved compute reservation)")
        return

    for res in mine:
        print(reservation_line(res))

    res_id = ask_int("\n  Reservation id (0 = back): ")
    if not res_id:
        return
    print("  -> %s" % platform.deploy(res_id)["message"])


def create_hardware(platform):
    title("CREATE HARDWARE (Factory)")
    print("  1) Compute node (GPU / IoT)")
    print("  2) Mobile gear (VR / locker)")

    kind = ask("  Type (1/2): ", "1")
    if kind not in ("1", "2"):
        print("  ! Cancelled.")
        return

    name = ask("  Name: ")
    if not name:
        print("  ! Cancelled.")
        return

    detail = ask("  Detail (optional): ")
    print(
        "  -> %s"
        % platform.create_resource(
            "compute" if kind == "1" else "mobile", name, detail or None
        )["message"]
    )


def simulate_temperature(platform):
    title("SIMULATE TEMPERATURE (Observer)")
    nodes = [r for r in platform.resources if r.category == "Compute"]
    if not nodes:
        print("  ! No compute nodes.")
        return

    for node in nodes:
        print("  #%-2s %-20s %s C" % (node.id, node.name, node.temperature))

    node_id = ask_int("\n  Node id (0 = back): ")
    if not node_id:
        return

    temperature = ask_int("  Temperature C: ")
    if temperature is None:
        return
    minutes = ask_int("  Overheat minutes (default 0): ", 0)

    print("  -> %s" % platform.set_temperature(node_id, temperature, minutes)["message"])


def unblock_student(platform):
    title("UNBLOCK STUDENT / ADD QUOTA")
    students = [u for u in platform.users if u.role == "Student"]
    for student in students:
        print(
            "  %d) %-8s %2sh%s"
            % (
                student.id,
                student.name,
                student.quota_hours,
                "  BLOCKED" if student.blocked else "",
            )
        )

    student_id = ask_int("\n  Student id (blank = first blocked): ")
    hours = ask_int("  Hours to add (default 10): ", 10)
    print("  -> %s" % platform.unblock(student_id, hours)["message"])


# ----------------------------------------------------------------------
# Menus
# ----------------------------------------------------------------------
def student_menu(platform):
    while True:
        user = platform.active_user
        title(
            "MENU - %s (Student, %sh%s)"
            % (user.name, user.quota_hours, " - BLOCKED" if user.blocked else "")
        )
        print("  1) New reservation        (State + Decorator)")
        print("  2) Cancel a reservation   (State)")
        print("  3) Deploy a session")
        print("  4) Show resources")
        print("  5) Switch user")
        print("  0) Quit")

        choice = ask("> ")
        if choice == "0":
            raise SystemExit(0)
        elif choice == "1":
            new_reservation(platform)
        elif choice == "2":
            cancel_reservation(platform)
        elif choice == "3":
            deploy_reservation(platform)
        elif choice == "4":
            show_resources(platform)
        elif choice == "5":
            return
        else:
            print("  ! Unknown choice.")


def staff_menu(platform):
    admin = platform.is_admin()
    switch = "5" if admin else "4"

    while True:
        user = platform.active_user
        title("MENU - %s (%s)" % (user.name, user.role))
        print("  1) Show resources")
        print("  2) Create hardware        (Factory)")
        print("  3) Simulate temperature   (Observer)")
        if admin:
            print("  4) Unblock student / add quota")
        print("  %s) Switch user" % switch)
        print("  0) Quit")

        choice = ask("> ")
        if choice == "0":
            raise SystemExit(0)
        elif choice == "1":
            show_resources(platform)
        elif choice == "2":
            create_hardware(platform)
        elif choice == "3":
            simulate_temperature(platform)
        elif admin and choice == "4":
            unblock_student(platform)
        elif choice == switch:
            return
        else:
            print("  ! Unknown choice.")


# ----------------------------------------------------------------------
def main():
    platform = SmartDevLabPlatform()
    print("=" * 62)
    print(" SMARTDEVLAB - Python terminal demo")
    print(" Patterns: State | Factory | Observer | Decorator")
    print("=" * 62)

    while True:
        login(platform)
        if platform.is_student():
            student_menu(platform)
        else:
            staff_menu(platform)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nBye.")
