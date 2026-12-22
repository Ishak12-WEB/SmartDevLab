/**
 * DECORATOR PATTERN
 * Wraps a BaseEnvironment dynamically with optional compute add-ons
 * (PyTorch AI Stack, GPU Boost, Auto-Snapshot Backup) to compute
 * description and total quota cost per hour without subclass explosion.
 */

class ComputeEnvironment {
  getDescription() {
    return 'Base Linux Container';
  }

  getCostPerHour() {
    return 1;
  }
}

class EnvironmentDecorator extends ComputeEnvironment {
  constructor(wrappedEnv) {
    super();
    this.wrappedEnv = wrappedEnv;
  }

  getDescription() {
    return this.wrappedEnv.getDescription();
  }

  getCostPerHour() {
    return this.wrappedEnv.getCostPerHour();
  }
}

class PyTorchDecorator extends EnvironmentDecorator {
  getDescription() {
    return `${super.getDescription()} + PyTorch AI`;
  }

  getCostPerHour() {
    return super.getCostPerHour() + 1;
  }
}

class GpuBoostDecorator extends EnvironmentDecorator {
  getDescription() {
    return `${super.getDescription()} + GPU Boost`;
  }

  getCostPerHour() {
    return super.getCostPerHour() + 2;
  }
}

class AutoBackupDecorator extends EnvironmentDecorator {
  getDescription() {
    return `${super.getDescription()} + Auto-Backup`;
  }

  getCostPerHour() {
    return super.getCostPerHour() + 1;
  }
}

function buildDecoratedEnvironment(addons = []) {
  let env = new ComputeEnvironment();
  const normalized = addons.map((a) => String(a).toLowerCase().trim());

  if (normalized.includes('pytorch')) env = new PyTorchDecorator(env);
  if (normalized.includes('gpu')) env = new GpuBoostDecorator(env);
  if (normalized.includes('backup')) env = new AutoBackupDecorator(env);

  return env;
}

window.SmartDevLabDecorator = {
  ComputeEnvironment,
  EnvironmentDecorator,
  PyTorchDecorator,
  GpuBoostDecorator,
  AutoBackupDecorator,
  buildDecoratedEnvironment,
};
