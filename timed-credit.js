// In Time Attack the director and the player can pick the very same move.
// Bind each input to a start (or an accepted midair change), never to a
// result alone. A new input replaces the queue but not the flight in progress.
globalThis.TimedCredit = class TimedCredit {
  constructor() { this.reset(); }

  reset() {
    this.pending = null;
    this.active = null;
    this.previous = new WeakMap();
  }

  plan(id, context, events = []) {
    // interrupt() emits synchronously. Two presses before the physics loop
    // drains its events must not assign the second press to the first start.
    for (const ev of events) {
      if (!this.previous.has(ev)) this.previous.set(ev, this.pending);
    }
    this.pending = {ids: id.split('+'), context};
  }

  event(ev) {
    if (ev.type === 'fall' || ev.type === 'skipped') {
      this.reset();
      return;
    }
    const plan = this.previous.has(ev) ? this.previous.get(ev) : this.pending;
    if (ev.type === 'skillStart') {
      this.active = {id: ev.id, chosen: false};
      if (!plan) return;
      const id = ev.id.replace(/^e_/, '');
      if (id === plan.ids[0]) {
        this.active.chosen = true;
        plan.ids.shift();
      } else {
        // A pick on approach waits through the run-up and matching mount.
        const ctx = plan.context;
        if (id === 'run' && ['vault','bar','rings'].includes(ctx)) return;
        if (ctx === 'bar' && id === 'hbFlowMount') return;
        if (ctx === 'rings' && id === 'rgFlowMount') return;
        if (id === 'roundoff' && ev.entry === 'hurdle') return;
        plan.ids.length = 0;
      }
    } else if (ev.type === 'morph' || ev.type === 'shape') {
      // A successful swipe or air button changes the existing flight. The
      // engine still reports its original id at landing.
      if (this.active) this.active.chosen = true;
      if (ev.type === 'morph' && plan?.ids[0] === ev.id.replace(/^e_/, '')) plan.ids.shift();
    }
    if (plan && !plan.ids.length && plan === this.pending) this.pending = null;
  }

  take(result) {
    const active = this.active;
    this.active = null;
    return !!active?.chosen && active.id === result.id && !result.link &&
      !result.missed && result.ok !== false && result.landing !== 'fall';
  }
};
