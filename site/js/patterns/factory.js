/**
 * FACTORY PATTERN
 * ResourceFactory creates ComputeNode (GPU/IoT) or MobileGear (VR/Sensors)
 * behind one shared Resource interface.
 */

class Resource {
  constructor(id, name, category) {
    this.id = id;
    this.name = name;
    this.category = category; // 'Compute' | 'Mobile'
    this.available = true;
    this.inMaintenance = false;
  }

  isAvailable() {
    return this.available && !this.inMaintenance;
  }

  use() {
    throw new Error('use() must be implemented by subclasses.');
  }

  release() {
    if (!this.inMaintenance) {
      this.available = true;
    }
  }
}

class ComputeNode extends Resource {
  constructor(id, name, specs) {
    super(id, name, 'Compute');
    this.specs = specs;
    this.temperature = 42;
    this.overheatMinutes = 0;
    this.sshAccess = null;
  }

  use() {
    this.available = false;
    this.temperature = 62;
    this.overheatMinutes = 0;
    this.sshAccess = `ssh student@node-${this.id}.smartdevlab.edu`;
    return `Container started on ${this.name} (${this.sshAccess})`;
  }

  release() {
    super.release();
    this.temperature = 40;
    this.overheatMinutes = 0;
    this.sshAccess = null;
  }
}

class MobileGear extends Resource {
  constructor(id, name, lockerId) {
    super(id, name, 'Mobile');
    this.lockerId = lockerId;
    this.lockerLocked = true;
  }

  use() {
    this.available = false;
    this.lockerLocked = false;
    return `Locker ${this.lockerId} unlocked for ${this.name}.`;
  }

  release() {
    super.release();
    this.lockerLocked = true;
  }
}

class ResourceFactory {
  createResource(_config) {
    throw new Error('createResource(config) must be implemented.');
  }
}

class ComputeFactory extends ResourceFactory {
  createResource({ id, name, specs }) {
    return new ComputeNode(id, name, specs || 'GPU RTX 4090 | 64GB RAM');
  }
}

class MobileFactory extends ResourceFactory {
  createResource({ id, name, lockerId }) {
    return new MobileGear(id, name, lockerId || `LOCKER-${id}`);
  }
}

window.SmartDevLabFactory = {
  Resource,
  ComputeNode,
  MobileGear,
  ResourceFactory,
  ComputeFactory,
  MobileFactory,
};
