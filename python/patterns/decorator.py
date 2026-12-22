"""DECORATOR pattern.

ComputeEnvironment is the base object. Each decorator wraps another
environment and adds its own description and cost, at runtime:

    Base Linux Container        1h/h
      + PyTorch AI              1h/h
      + GPU Boost               2h/h
      + Auto-Backup             1h/h

No subclass per combination: the caller just stacks the wrappers it needs.
"""


class ComputeEnvironment:
    def get_description(self):
        return "Base Linux Container"

    def get_cost_per_hour(self):
        return 1


class EnvironmentDecorator(ComputeEnvironment):
    """Base decorator: holds the wrapped object and delegates to it."""

    def __init__(self, wrapped_env):
        self.wrapped_env = wrapped_env

    def get_description(self):
        return self.wrapped_env.get_description()

    def get_cost_per_hour(self):
        return self.wrapped_env.get_cost_per_hour()


class PyTorchDecorator(EnvironmentDecorator):
    def get_description(self):
        return "%s + PyTorch AI" % super().get_description()

    def get_cost_per_hour(self):
        return super().get_cost_per_hour() + 1


class GpuBoostDecorator(EnvironmentDecorator):
    def get_description(self):
        return "%s + GPU Boost" % super().get_description()

    def get_cost_per_hour(self):
        return super().get_cost_per_hour() + 2


class AutoBackupDecorator(EnvironmentDecorator):
    def get_description(self):
        return "%s + Auto-Backup" % super().get_description()

    def get_cost_per_hour(self):
        return super().get_cost_per_hour() + 1


def build_decorated_environment(addons=None):
    """Stack the decorators requested by the user, in a fixed order."""
    env = ComputeEnvironment()
    normalized = [str(a).lower().strip() for a in (addons or [])]

    if "pytorch" in normalized:
        env = PyTorchDecorator(env)
    if "gpu" in normalized:
        env = GpuBoostDecorator(env)
    if "backup" in normalized:
        env = AutoBackupDecorator(env)

    return env
