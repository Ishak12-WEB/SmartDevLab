/**
 * STATE PATTERN
 * Reservation delegates lifecycle actions to State objects:
 * PendingState -> ApprovedState | RejectedState | CancelledState
 */

class ReservationState {
  constructor(name, code) {
    this.name = name;
    this.code = code;
  }

  handle(_reservation) {
    throw new Error('handle(reservation) must be implemented.');
  }

  approve(_reservation) {
    return { ok: false, message: `Cannot approve from ${this.name} state.` };
  }

  cancel(_reservation) {
    return { ok: false, message: `Cannot cancel from ${this.name} state.` };
  }
}

class PendingState extends ReservationState {
  constructor() {
    super('Pending', 'pending');
  }

  handle(reservation) {
    const { student, resource, totalCost } = reservation;

    if (student.blocked) {
      reservation.setState(new RejectedState('Student blocked due to late return'));
      return { ok: false, message: `Rejected: ${student.name} is blocked.` };
    }
    if (!resource.isAvailable()) {
      reservation.setState(new RejectedState('Resource unavailable or in maintenance'));
      return { ok: false, message: `Rejected: ${resource.name} is unavailable.` };
    }
    if (student.quotaHours < totalCost) {
      reservation.setState(new RejectedState(`Insufficient quota (needs ${totalCost}h)`));
      return {
        ok: false,
        message: `Rejected: ${student.name} needs ${totalCost}h quota (has ${student.quotaHours}h).`,
      };
    }

    return this.approve(reservation);
  }

  approve(reservation) {
    reservation.student.freezeHours(reservation.totalCost);
    reservation.resource.available = false;
    reservation.setState(new ApprovedState());
    return {
      ok: true,
      message: `Approved #${reservation.id} for ${reservation.student.name} (${reservation.totalCost}h frozen).`,
    };
  }

  cancel(reservation) {
    reservation.setState(new CancelledState());
    return { ok: true, message: `Reservation #${reservation.id} cancelled.` };
  }
}

class ApprovedState extends ReservationState {
  constructor() {
    super('Approved', 'approved');
  }

  handle(reservation) {
    return { ok: true, message: `Reservation #${reservation.id} is active.` };
  }

  cancel(reservation) {
    if (reservation.active || reservation.completed) {
      return { ok: false, message: 'Cannot cancel: already started or completed.' };
    }
    reservation.student.refundHours(reservation.totalCost);
    reservation.resource.release();
    reservation.setState(new CancelledState());
    return {
      ok: true,
      message: `Reservation #${reservation.id} cancelled (${reservation.totalCost}h refunded).`,
    };
  }
}

class RejectedState extends ReservationState {
  constructor(reason) {
    super('Rejected', 'rejected');
    this.reason = reason;
  }

  handle(reservation) {
    return { ok: false, message: `Reservation #${reservation.id} rejected: ${this.reason}` };
  }
}

class CancelledState extends ReservationState {
  constructor() {
    super('Cancelled', 'cancelled');
  }

  handle(reservation) {
    return { ok: false, message: `Reservation #${reservation.id} is cancelled.` };
  }
}

class Reservation {
  constructor({ id, student, resource, hours, addons = [], environmentDesc = null, totalCost = null }) {
    this.id = id;
    this.student = student;
    this.resource = resource;
    this.hours = hours;
    this.addons = addons;
    this.environmentDesc = environmentDesc;
    this.totalCost = totalCost !== null ? totalCost : hours;
    this.state = new PendingState();
    this.qrCode = resource.category === 'Mobile' ? `QR-${id}-${resource.id}` : null;
    this.active = false;
    this.completed = false;
  }

  setState(newState) {
    this.state = newState;
  }

  process() {
    return this.state.handle(this);
  }

  cancel() {
    return this.state.cancel(this);
  }
}

window.SmartDevLabState = {
  ReservationState,
  PendingState,
  ApprovedState,
  RejectedState,
  CancelledState,
  Reservation,
};
