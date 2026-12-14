// Runs inside the existing Floor frame. The shadow is a recording, never a
// controller. Only a real series of judged, successful landings can finish a run.
(() => {
  const parts = ['pelvis','chest','head','uarmL','uarmR','farmL','farmR',
    'thighL','thighR','shinL','shinR','footL','footR'];
  const stride = 5 + parts.length * 7;
  const maxFrames = 360;
  const el = id => document.getElementById(id);
  let run, body, shadow, targets;
  const material = [];
  // Positions in millimetres, components of unit quaternions in thousandths.
  // New recordings use centiseconds, so kids can pause between tricks.
  // Accept the original millisecond recordings already saved on devices.
  function unpack(code) {
    if (typeof code !== 'string' || !code || code.length > maxFrames*stride*3) return;
    try {
      const long=code.startsWith('2.');
      const bytes = Uint8Array.from(atob(long?code.slice(2):code), c => c.charCodeAt(0));
      if (!bytes.length || bytes.length % (stride*2)) return;
      const clip = Int32Array.from(new Int16Array(bytes.buffer));
      for(let i=0;i<clip.length;i+=stride) {
        if(long)clip[i]*=10;
        if(clip[i]<0 || i && clip[i]<=clip[i-stride])return;
      }
      return clip;
    } catch { return; }
  }
  function pack(track) {
    if(!track.length || track[track.length-stride]>327670)return '';
    const bytes = new Uint8Array(Int16Array.from(track,(n,i)=>i%stride?n:Math.round(n/10)).buffer);
    let s='';
    for (let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return '2.'+btoa(s);
  }
  function start(plan) {
    if (body) body.visible=false;
    const opts=plan?.studio;
    run=opts ? {plan, performing:opts.action==='perform', steps:[], track:[], at:0} : null;
    if (run?.performing && opts.ghost && !matchMedia('(prefers-reduced-motion:reduce)').matches)
      run.ghost=unpack(opts.best?.clip);
    el('lessonSlow').hidden=!!run?.performing;
    const text = el('lessonComplete').querySelector('strong').lastChild;
    text.textContent=run?run.performing?'Routine complete!':'Ready to perform!':'Lesson complete!';
    document.body.classList.toggle('studioPerform',!!run?.performing);
  }
  function move(time,frame) {
    if (!run || run.done) return;
    run.move={time,frame};
    if (!run.steps.length) {
      run.start=time;
      run.track=[];
      run.interval=80;
      run.at=0;
    }
  }
  function land(m,time,frame) {
    if (!run || run.done || !run.move) return;
    const {steps,plan}=run;
    if (!m.success || m.fall || plan.steps[steps.length].id!==m.id) {
      const restartAt=Math.round((run.move.time-run.start)*1000);
      steps.length=0;
      run.start=undefined;
      if (body) body.visible=false;
      if (!m.success || m.fall || plan.steps[0].id!==m.id) return;
      // Starting again with the first trick keeps the frames just recorded.
      let first=0;
      while(first<run.track.length && run.track[first]<restartAt)first+=stride;
      run.track=run.track.slice(first);
      for(let i=0;i<run.track.length;i+=stride)run.track[i]-=restartAt;
      run.interval=80; run.at=0; run.start=run.move.time;
    }
    steps.push({id:m.id,clean:!!m.clean,points:m.clean?100:60,
      start:run.move.frame,end:frame,ms:Math.round((time-run.start)*1000)});
    run.done=steps.length===plan.steps.length;
    run.move=null;
    return steps.at(-1).points;
  }
  const score=()=>run.steps.reduce((sum,x)=>sum+x.points,0);
  function tip(index,feedback) {
    if (!run?.performing) return;
    const {plan}=run;
    const previous=plan.studio.best;
    if (feedback && !index) return 'Start with '+Signatures.command(plan.steps[0].id).name;
    if (!floorPad.idle()) return 'Watch your landing';
    return Signatures.command(plan.steps[index].id).name +
      (previous ? ' · Best '+previous.score : '');
  }
  function result() {
    if (!run?.done) return;
    return {steps:run.steps,score:score(),clip:run.performing?pack(run.track):''};
  }
  // A solo Free Play ghost shares the pose codec and meshes with Studio,
  // but cannot enter the Studio scoring path. Start at the first player input.
  let solo;
  function soloStart(enabled,clip){
    solo=enabled?{track:[],interval:90,move:true,at:0,performing:true,
      ghost:clip && !matchMedia('(prefers-reduced-motion:reduce)').matches?unpack(clip):null}:null;
    if(body)body.visible=false;
  }
  function soloInput(time){
    if(solo && solo.start===undefined)solo.start=time;
  }
  function soloClip(){
    return solo && solo.track.length>=stride*2 ? pack(solo.track) : '';
  }
  function sample(ms,rig,gymnast,run) {
    const {track}=run;
    const elapsed=track.length?ms-track[track.length-stride]:Infinity;
    if (elapsed<run.interval || !run.move && elapsed<500) return;
    if (track.length>=(run===solo?180:maxFrames)*stride) {
      // Keep the whole line within the same storage limit, even during a
      // long pause. Decimate only when the recording fills up.
      for(let i=0;i<track.length;i+=stride*2)track.copyWithin(i/2,i,i+stride);
      track.length/=2;
      run.interval*=2;
    }
    const save=v=>Math.round(v*1000);
    track.push(ms,save(rig.position.x),save(rig.position.y),save(rig.position.z),save(rig.rotation.y));
    for(const name of parts) {
      const b=gymnast.parts[name].body, t=b.translation(), q=b.rotation();
      track.push(save(t.x),save(t.y),save(t.z),save(q.x),save(q.y),save(q.z),save(q.w));
    }
  }
  function build(THREE,scene,geometry) {
    body=new THREE.Group();
    body.name='Personal best';
    shadow=new THREE.Quaternion();
    material.push(new THREE.MeshBasicMaterial({color:0x90fffb,transparent:true,opacity:.53,depthWrite:false}),
      new THREE.MeshBasicMaterial({color:0x133d9c,transparent:true,opacity:.58,depthWrite:false,side:THREE.BackSide}));
    targets=parts.map(name=>{
      const part=new THREE.Group();
      for (const piece of geometry(name)) {
        material.forEach((mat,i)=>{
          const mesh=new THREE.Mesh(piece.geo,mat);
          mesh.position.set(0,piece.y,piece.z);
          const scale=i?1.15:1;
          mesh.scale.set(piece.sx*scale,scale,piece.sz*scale);
          mesh.rotation.x=piece.rx;
          part.add(mesh);
        });
      }
      body.add(part);
      return part;
    });
    scene.add(body);
  }
  function render(time,rig,gymnast,THREE,scene,geometry,camera,replaying=false) {
    if(replaying){if(body)body.visible=false;return;}
    const recording=run||solo;
    draw(recording,time,rig,gymnast,THREE,scene,geometry,camera);
  }
  function draw(run,time,rig,gymnast,THREE,scene,geometry,camera) {
    if (body) body.visible=false;
    if (!run?.performing) return;
    if (run.start===undefined || run.done) return;
    const ms=Math.round((time-run.start)*1000);
    sample(ms,rig,gymnast,run);
    const clip=run.ghost;
    if (!clip || ms>clip[clip.length-stride]) return;
    if (!body) build(THREE,scene,geometry);
    while(run.at+stride<clip.length && clip[run.at+stride]<=ms)run.at+=stride;
    const a=run.at, b=Math.min(a+stride,clip.length-stride);
    const u=a===b?0:Math.max(0,(ms-clip[a])/(clip[b]-clip[a]));
    const v=i=>(clip[a+i]+(clip[b+i]-clip[a+i])*u)/1000;
    // Put the shadow half a lane behind the gymnast. It never affects framing,
    // contacts or judging, and follows the recorded direction through turns.
    body.position.set(v(1),v(2),v(3));
    body.position.x+=camera.matrixWorld.elements[0]*.52;
    body.position.z+=camera.matrixWorld.elements[2]*.52;
    body.rotation.y=clip[a+4]/1000;
    for(let i=0;i<targets.length;i++) {
      const part=targets[i], k=5+7*i;
      part.position.set(v(k),v(k+1),v(k+2));
      const q=(dest,p)=>dest.set(clip[p+k+3],clip[p+k+4],clip[p+k+5],clip[p+k+6]).normalize();
      q(part.quaternion,a).slerp(q(shadow,b),u);
    }
    body.visible=true;
  }
  window.StudioRun={soloStart,soloInput,soloClip,get capturing(){return !!solo},start,move,land,render,tip,result,score,get active(){return !!run},
    get performing(){return !!run?.performing}};
})();
