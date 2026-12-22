/**
 * SmartDevLab Fake Users & Roles
 * User -> Student | Technician | Administrator
 */

class User {
  constructor(id, name, role) {
    this.id = id;
    this.name = name;
    this.role = role; // 'Student' | 'Technician' | 'Administrator'
  }
}

class Student extends User {
  constructor(id, name, quotaHours = 20) {
    super(id, name, 'Student');
    this.quotaHours = quotaHours;
    this.frozenHours = 0;
    this.blocked = false;
  }

  freezeHours(hours) {
    if (this.quotaHours < hours) return false;
    this.quotaHours -= hours;
    this.frozenHours += hours;
    return true;
  }

  refundHours(hours) {
    const amount = Math.min(this.frozenHours, hours);
    this.frozenHours -= amount;
    this.quotaHours += amount;
  }

  consumeHours(hours) {
    const amount = Math.min(this.frozenHours, hours);
    this.frozenHours -= amount;
  }

  applyLatePenalty(penalty = 3) {
    this.blocked = true;
    this.quotaHours = Math.max(0, this.quotaHours - penalty);
  }
}

class Technician extends User {
  constructor(id, name) {
    super(id, name, 'Technician');
  }
}

class Administrator extends User {
  constructor(id, name) {
    super(id, name, 'Administrator');
  }
}

window.SmartDevLabUsers = {
  User,
  Student,
  Technician,
  Administrator,
};
