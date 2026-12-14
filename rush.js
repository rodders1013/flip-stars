// A run starts full. Only deliberate, completed tricks restore Flow.
(function (root) {
  const links = [
    ['Tumbling trio', 1000, a => a.slice(-3).join() === 'roundoff,backHandspring,backTuck'],
    ['Triple threat', 1500, a => new Set(a.slice(-3).filter(id => /Tuck|Pike|Layout|doubleFront|trampFront|trampDouble|frontFull/.test(id))).size === 3],
    ['Big finish', 2500, a => a.slice(-3).join() === 'hbGiant,hbGiant,hbDoubleBack'],
    ['Feet of gold', 3000, (_, sticks) => sticks === 5],
    ['All-rounder', 5000, a => new Set(a).size === 10]
  ];
  const levels = [[25,10,'Legendary!'],[15,8,'Unstoppable!'],[10,5,'On fire!'],[6,3,'Amazing!'],[3,2,'Great!']];
  class Rush {
    constructor() {
      this.flow = 100;
      this.best = 0;
      this.discovered = [];
      this.resetChain();
    }
    resetChain() {
      this.chain = [];
      this.sticks = 0;
      this.claimed = new Set();
      this.mult = 1;
    }
    tick(seconds, station) {
      this.flow = Math.max(0, this.flow - seconds * (station ? 2.6 : 4.1));
    }
    fall() {
      this.resetChain();
      this.flow = Math.max(0, this.flow - 16);
    }
    land(id, stuck) {
      const a = this.chain;
      const repeated = a.length >= 2 && a.at(-1) === id && a.at(-2) === id;
      if (repeated) {
        this.sticks = 0;
        this.flow = Math.max(0, this.flow - 5);
        return { repeat:true, bonus:0, title:'Mix it up!' };
      }
      this.flow = Math.min(100, this.flow + (stuck ? 17 : 13));
      a.push(id);
      this.best = Math.max(this.best, a.length);
      this.sticks = stuck ? this.sticks + 1 : 0;
      const level = levels.find(([n]) => a.length >= n);
      this.mult = level?.[1] || 1;
      const result = { bonus:0, title:level?.[0] === a.length ? level[2] : '' };
      for (const [name,bonus,hit] of links) {
        if (this.claimed.has(name) || !hit(a,this.sticks)) continue;
        this.claimed.add(name);
        result.title = name;
        result.bonus += bonus;
        if (!this.discovered.includes(name)) this.discovered.push(name);
      }
      return result;
    }
  }
  root.FlipRush = Rush;
})(globalThis);
