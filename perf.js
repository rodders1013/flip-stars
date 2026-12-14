// ================= frame rate + battery (polish thread) =================
// FSPerf(renderer, { sun, idle }) returns { tick(dt) -> true when this frame should be drawn }.
// - Older iPads: if frames run slower than ~45 fps for 1.5 s, lower the render resolution a step
//   (2 -> 1.5 -> 1.25 -> 1x), then halve the shadow map, then switch shadows off. Below 30 fps, allow the 3D scene to drop to 0.8x. It steps back up after 8 s of
//   smooth 57+ fps, and stops trying to step up if the step up made it slow again.
// - Battery: nothing is drawn while the page is hidden or the frame is not on screen (0 px wide, e.g. the game frame
//   behind the menus); idle moments (opts.idle(), e.g. paused with no replay) redraw at most eight times a second.
// - Debug: add "fps" to the URL hash to see fps / resolution / shadows in the corner.
(function () {
  if (typeof window === 'undefined' || window.FSPerf) return;
  window.FSPerf = function (renderer, o = {}) {
    const top = Math.min(window.devicePixelRatio || 1, o.maxPR || 2);
    const steps = [top, ...[1.5, 1.25, 1].filter(x => x < top - 0.01)];
    let reduced = false, lvl = 0, avg = 1 / 60, slowT = 0, fastT = 0, shadow = 2, lockUp = false, lastUpT = -1e9, t = 0, idleAt = -1;
    let fps = 60, fc = 0, fT = 0, hud = null;
    // Keep real frame times separate from the capped physics clock.
    const samples=new Float32Array(600);
    let cursor=0, previous;
    document.addEventListener('visibilitychange',()=>{previous=undefined});
    function timing(){
      const sorted=Array.from(samples.subarray(0,Math.min(cursor,samples.length))).sort((a,b)=>a-b);
      const pct=n=>Math.round(sorted[Math.ceil(sorted.length*n/100)-1]||0);
      return {frames:sorted.length,p50:pct(50),p95:pct(95),p99:pct(99),worst:pct(100),
        hitches:sorted.filter(t=>t>50).length};
    }
    let sun = o.sun;
    function setShadow(s) {
      if (!sun) return;
      shadow = s;
      // Shadows off without flipping castShadow: flipping it makes three.js rebuild every lit shader mid-run (a
      // 150-250 ms freeze, QA #12). Fade the shadow to 0 and stop drawing the shadow map instead.
      if (s === 0) { sun.shadow.intensity = 0; renderer.shadowMap.autoUpdate = false; }
      else { sun.shadow.intensity = 1; renderer.shadowMap.autoUpdate = true; const m = s === 2 ? 1024 : 512; if (sun.shadow.mapSize.x !== m) { sun.shadow.mapSize.set(m, m); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
    }
    function down() {
      if (lvl < steps.length - 1) { lvl++; renderer.setPixelRatio(steps[lvl]); }
      else if (shadow > 0 && sun) setShadow(shadow - 1);
      else if (!reduced && avg > 1 / 30 && top >= 1) { reduced = true; renderer.setPixelRatio(0.8); }
      else return;
      slowT = 0; fastT = 0; avg = 1 / 60;
      if (t - lastUpT < 10) lockUp = true;     // the last step up was too much for this device: stay here
    }
    function up() {
      if (lockUp) return;
      if (reduced) { reduced = false; renderer.setPixelRatio(steps[lvl]); }
      else if (shadow < 2 && sun) setShadow(shadow + 1);
      else if (lvl > 0) { lvl--; renderer.setPixelRatio(steps[lvl]); }
      else return;
      fastT = 0; lastUpT = t;
    }
    const api = {
      setSun(next) {
        sun = next;
        setShadow(shadow);
        if (sun && !shadow) renderer.shadowMap.needsUpdate = true;
      },
      timing,
      tick(dt) {
        if (document.hidden || window.innerWidth === 0) return false;
        t += dt;
        const idle = o.idle?.();
        const now=performance.now();
        if(idle){
          previous=undefined;
          if(now-idleAt<125 && idleAt>=0)return false;
          idleAt=now;
          return true;
        }
        idleAt=-1;
        if(previous!=null)samples[cursor++%samples.length]=now-previous;
        previous=now;
        if (dt > 0 && dt < 0.25) {                       // ignore resumes after a pause / tab switch
          avg += (dt - avg) * 0.06;
          if (avg > 1 / 45) { slowT += dt; fastT = 0; if (slowT > (avg > 1 / 30 ? 0.65 : 1.5)) down(); }
          else if (avg < 1 / 57) { fastT += dt; slowT = Math.max(0, slowT - dt); if (fastT > 8) up(); }
          else { slowT = Math.max(0, slowT - dt); fastT = 0; }
        }
        fc++; fT += dt; if (fT >= 1) { fps = fc / fT; fc = 0; fT = 0; if (hud) hud.textContent = `${fps.toFixed(0)} fps · ${reduced ? 0.8 : steps[lvl]}x · shadows ${['off', 'low', 'on'][shadow]}`; }
        return true;
      },
      get stats() { return { fps, pixelRatio: reduced ? 0.8 : steps[lvl], shadows: ['off', 'low', 'on'][shadow], lockUp }; },
    };
    if (/fps/.test(location.hash)) { hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99999;background:rgba(0,0,0,.6);color:#0f0;font:12px monospace;padding:3px 6px;border-radius:4px;pointer-events:none'; document.body.appendChild(hud); }
    window.__perf = api;
    return api;
  };
  // For scene subtrees that own their GPU resources. Geometry and maps may be shared within a group.
  window.FSPerf.disposeGroup = (group, shared) => {
    const resources = new Set();
    group.traverse(o => {
      if (o.isInstancedMesh) resources.add(o);
      if (!o.isSprite && o.geometry && !shared?.has(o.geometry)) resources.add(o.geometry);
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (shared?.has(m)) continue;
        resources.add(m);
        if (m.map && !o.isSprite) resources.add(m.map);
      }
    });
    for (const item of resources) item.dispose();
  };
})();
