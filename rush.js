// One run, one history. Falls clear the multiplier but cannot refresh stale moves.
(function (root) {
  const links = [
    ['Tumbling trio', 1000, a => a.slice(-3).join() === 'roundoff,backHandspring,backTuck'],
    ['Triple threat', 1500, a => new Set(a.slice(-3).filter(id => /Tuck|Pike|Layout|doubleFront|trampFront|trampDouble|frontFull/.test(id))).size === 3],
    ['Big finish', 2500, a => a.slice(-3).join() === 'hbGiant,hbGiant,hbDoubleBack'],
    ['Feet of gold', 3000, (_, sticks) => sticks === 5]
  ];
  // Clean moves, different skills, multiplier, callout.
  const levels = [[25,10,10,'Legendary!'],[15,7,8,'Unstoppable!'],[10,5,5,'On fire!'],[6,3,3,'Amazing!'],[3,1,2,'Great!']];
  const freshness = [[1,1],[.75,.7],[.4,.3],[.15,0],[.05,0]];
  const variety = new Map([[3,['Mix of three',500]],[5,['Five skills',1500]],[10,['All-rounder',5000]]]);
  const equipment = new Map([[3,['Three stations',2500]],[6,['Full circuit',10000]]]);

  class Rush {
    constructor() {
      this.flow = 100;
      this.best = 0;
      this.discovered = [];
      this.recent = [];
      this.unique = new Set();
      this.apparatus = new Set();
      this.clean = 0;
      this.challenges = 0;
      this.checkpoints = 0;
      this.active = 0;
      this.resetChain();
    }
    resetChain() {
      this.chain = [];
      this.skills = new Set();
      this.sticks = 0;
      this.mult = 1;
    }
    tick(seconds, station) {
      this.active = Math.max(0, this.active - seconds);
      this.flow = Math.max(0, this.flow - seconds * (station ? 2.6 : 4.1));
    }
    fall() {
      this.resetChain();
      this.active = 0;
      this.flow = Math.max(0, this.flow - 16);
    }
    land(id, stuck, {clean=true, station='floor', dismount=false}={}) {
      // Only a completed move on a new apparatus refreshes the rolling window.
      if (this.station !== station) {
        this.station = station;
        this.recent = [];
        this.visits = new Map();
      }
      const seen = this.visits.get(id) || 0;
      this.visits.set(id,seen+1);
      const count = this.recent.filter(move => move === id).length;
      this.recent.push(id);
      if (this.recent.length > 8) this.recent.shift();
      // Rotating through a long list on one station cannot keep it alive forever.
      const tier = Math.min(4, Math.max(count,station==='floor' ? 0 : seen-1));
      const [points,flow] = freshness[tier];
      const repeat = tier >= 2;
      const result = {points,repeat,bonus:0,title:repeat?'Mix it up!':''};
      this.flow = Math.min(100, this.flow + (stuck ? 17 : clean ? 13 : 6)*flow);
      if (!clean || repeat) this.resetChain();
      if (repeat) { this.sticks=0; return result; }
      this.active = 5;
      this.unique.add(id);
      if (!clean) return result;
      this.clean++;
      this.chain.push(id);
      this.skills.add(id);
      this.best = Math.max(this.best,this.chain.length);
      this.sticks = stuck ? this.sticks + 1 : 0;
      const level = levels.find(([moves,different]) => this.chain.length >= moves && this.skills.size >= different);
      if (level && level[2] > this.mult) { this.mult=level[2]; result.title=level[3]; }
      const award = pair => {
        if (!pair || this.discovered.includes(pair[0])) return;
        this.discovered.push(pair[0]);
        result.title = pair[0];
        result.bonus += pair[1];
      };
      award(variety.get(this.skills.size));
      if (station !== 'floor') {
        this.apparatus.add(station);
        award(equipment.get(this.apparatus.size));
      }
      if (dismount) { result.bonus+=750; result.title='Clean dismount!'; }
      for (const link of links) if (link[2](this.chain,this.sticks)) award(link);
      return result;
    }
  }
  root.FlipRush = Rush;
})(globalThis);
