// Visual reactions only. All emitters sample the live rig after it has been placed
// in the hall. Trails stay behind in hall space as the gymnast turns or rebounds.
window.ArcadeShow = function ArcadeShow(T, scene) {
  const origin = new T.Vector3(), other = new T.Vector3();
  const tint = new T.Color(), white = new T.Color(0xffffff), gold = new T.Color(0xffce42);
  const count = 96, particles = [];
  let owner, arena, dust, ripple, rail = [], lights = [];
  let next = 0, trail = 0, impact = 0, grip = false, nova = false;
  let bend = 0, velocity = 0, heat = 0, cheer = 0, gripDelay = 0;

  // A single small, reusable batch for mist, sparks and the earned Nova burst.
  function makeEffects() {
    const geometry = new T.BufferGeometry();
    for (const [name,n] of [['position',3],['tint',3],['sprite',3]])
      geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<count;i++)particles.push({p:new T.Vector3(),v:new T.Vector3(),life:0});
    const material = new T.ShaderMaterial({
      transparent:true, depthWrite:false, toneMapped:false,
      uniforms:{pixels:{value:1}},
      vertexShader:`
        attribute vec3 tint,sprite;
        varying vec4 colour;
        varying float star;
        uniform float pixels;
        void main(){
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.);
          gl_Position = p;
          gl_PointSize = clamp(sprite.x * pixels * projectionMatrix[1][1] / max(.1,p.w),1.,72.);
          colour = vec4(tint,sprite.y);
          star = sprite.z;
        }`,
      fragmentShader:`
        varying vec4 colour;
        varying float star;
        void main(){
          vec2 xy = abs(gl_PointCoord*2.-1.);
          float d = length(xy);
          float a = 1.-smoothstep(.02,1.,d);
          if(star>.5) a = 1.-smoothstep(.83,1.,xy.x+xy.y+5.*xy.x*xy.y);
          gl_FragColor = vec4(colour.rgb,colour.a*a);
          #include <colorspace_fragment>
        }`
    });
    dust = new T.Points(geometry,material);
    const viewport = new T.Vector2();
    dust.onBeforeRender = renderer=>{material.uniforms.pixels.value=renderer.getDrawingBufferSize(viewport).y*.5};
    dust.name='Arcade chalk';
    dust.frustumCulled=false;
    dust.visible=false;
    // A short, shaded annular crease moving out from the feet. The rug
    // springs back without displacing the collider or the athlete's feet.
    const shape=new T.RingGeometry(.56,1,40,4);
    shape.rotateX(-Math.PI/2);
    const colours=[];
    for(let i=0;i<shape.attributes.position.count;i++){
      const t=Math.floor(i/41);
      const shade=[0,.025,.16,1,.8][t];
      colours.push(shade,shade,shade,t===0 || t===4 ? 0 : 1);
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(colours,4));
    ripple=new T.Mesh(shape,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,toneMapped:false}));
    ripple.name='Mat rebound';
    ripple.visible=false;
    scene.add(ripple,dust);
  }

  function particle(point,colour,size,life,speed,vy,star=false) {
    const i=next, p=particles[i], angle=Math.random()*Math.PI*2;
    next=(next+1)%count;
    p.p.copy(point);
    p.v.set(speed*Math.cos(angle),vy,speed*Math.sin(angle));
    p.size=size;
    p.life=p.max=life;
    p.star=star;
    dust.geometry.attributes.tint.setXYZ(i,colour.r,colour.g,colour.b);
  }
  function draw(dt) {
    const {position,tint,sprite}=dust.geometry.attributes;
    let active=false;
    for(let i=0;i<count;i++){
      const p=particles[i];
      if(p.life<=0)continue;
      active=true;
      p.life=Math.max(0,p.life-dt);
      const k=p.life/p.max;
      p.v.y-=dt*(p.star?6:1.2);
      p.p.addScaledVector(p.v,dt);
      position.setXYZ(i,p.p.x,p.p.y,p.p.z);
      sprite.setXYZ(i,p.size*(p.star ? k : 1.7-k),p.star?Math.min(1,3*k):k*.57,+p.star);
    }
    dust.visible=active;
    if(active)position.needsUpdate=tint.needsUpdate=sprite.needsUpdate=true;
    if(ripple.visible){
      const state=ripple.userData;
      const t=state.age=Math.min(1,state.age+dt/.34);
      const radius=.2+state.force*(1-(1-t)**3);
      ripple.scale.setScalar(radius);
      ripple.material.opacity=.42*(1-t)**2;
      ripple.visible=t<1;
    }
  }

  // Both bar models start as one straight cylinder per rail. Give only those
  // cylinders extra sections so the centre can flex while the ends stay fixed.
  function fitRails(app,equipment){
    if(!equipment || (app!=='hbar' && app!=='pbars'))return;
    const parallel=app==='pbars';
    for(const grip of equipment.grips){
      const mesh=equipment.group.children.find(m=>m.geometry?.type==='CylinderGeometry' &&
        m.position.y===grip.pos[1] && m.position.z===grip.pos[2] && m.geometry.parameters.height===grip.length);
      if(!mesh)continue;
      for(const m of [mesh,...mesh.children]){
        const src=m.geometry, p=src.parameters;
        if(!p?.radiusTop)continue;
        if(p.heightSegments===1){
          const g=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,p.radialSegments,12,p.openEnded);
          if(parallel){
            src.computeBoundingBox();
            const size=src.boundingBox.getSize(new T.Vector3());
            g.rotateZ(Math.PI/2);
            g.scale(1,size.y,size.z);
          }
          m.geometry=g;
          src.dispose();
        }
        const pos=m.geometry.attributes.position;
        const axis=parallel?1:0, rest=[], weight=[];
        for(let i=0;i<pos.count;i++){
          const x=(parallel?pos.getX(i):pos.getY(i))*2/grip.length;
          rest.push(pos.array[3*i+axis]);
          weight.push(Math.max(0,1-x*x));
        }
        rail.push({pos,axis,rest,weight});
      }
    }
  }
  function setBend(value){
    for(const {pos,axis,rest,weight} of rail){
      for(let i=0;i<pos.count;i++)pos.array[3*i+axis]=rest[i]-value*weight[i];
      pos.needsUpdate=true;
    }
  }
  function clear(){
    if(dust){
      dust.visible=ripple.visible=false;
      for(const p of particles)p.life=0;
      dust.geometry.attributes.sprite.array.fill(0);
    }
    setBend(0);
    for(const {mat,opacity} of lights)mat.opacity=opacity;
    rail=[];lights=[];
    owner=arena=null;
    bend=velocity=heat=cheer=trail=gripDelay=0;
  }
  function contact(ev){
    if(ev.type==='touchdown')impact=Math.max(impact,ev.impact??3);
    if(ev.type==='grab'||ev.type==='hands')grip=true;
    if(ev.type==='result' && ['Perfect','Stuck'].includes(ev.result?.grade))nova=true;
  }
  function render({dt,game,gym,env,app,apparatus,rig,gear,level,paused}){
    if(!level || !gym || !game || !rig || !env){
      if(owner)clear();
      return;
    }
    if(owner!==game || arena!==env){
      if(owner)clear();
      owner=game;arena=env;
      fitRails(app,apparatus);
      for(const mesh of env.children){
        if(mesh.geometry?.type==='ConeGeometry' && mesh.material.blending===T.AdditiveBlending)
          lights.push({mat:mesh.material,opacity:mesh.material.opacity});
      }
    }
    if(paused)return;
    dt=Math.min(.1,dt);
    const grips=gym.kit.grips;
    if(rail.length){
      const held=grips.L || grips.R;
      const load=held?(app==='pbars' ? .012 : .014+.009*Math.cos(gym.st.theta)):0;
      if(grip && gripDelay<=0)velocity+=.42;
      // Integrate the damped rail spring in small steps on low frame rates.
      for(let left=dt;left>0;left-=.01){
        const step=Math.min(.01,left);
        velocity+=((load-bend)*1200-velocity*15)*step;
        bend+=velocity*step;
      }
      setBend(Math.min(.032,bend));
    }
    heat+=((level-1)*.25-heat)*(1-Math.exp(-dt*4));
    for(const {mat,opacity} of lights)mat.opacity=opacity*(1+heat);
    cheer-=dt;
    if(level>=3 && cheer<=0){
      env.userData.react?.('crowd.combo',{level});
      cheer=1.2;
    }
    const air=['air','flight','liveSwing','circle','giant'].includes(gym.st.phase);
    const streak=air && level>=2 && !gym.st.ragdoll;
    const hit=impact>1.5, catchBar=grip && gripDelay<=0, celebrate=nova && gear?.arcadeBurst;
    gripDelay-=dt;
    trail-=dt;
    if(streak || hit || catchBar || celebrate){
      if(!dust)makeEffects();
      tint.set(gear?.arcadeChalk || (level>=5 ? 0xffdd63 : level>=3 ? 0x93efff : 0xf6ffff));
      if(hit || celebrate){
        origin.copy(gym.parts.footL.body.translation());
        other.copy(gym.parts.footR.body.translation());
        const base=Math.min(origin.y,other.y);
        origin.lerp(other,.5);
        origin.y=base;
        rig.localToWorld(origin);
        if(hit){
          ripple.visible=true;
          ripple.position.copy(origin);
          ripple.userData.age=0;
          ripple.userData.force=Math.min(1,.22+impact*.078);
          for(let i=0;i<12+level*2;i++)
            particle(origin,i%3?tint:white,.13+Math.random()*.22,.25+Math.random()*.36,.4+Math.random()*1.8,.15+Math.random()*.55);
        }
        if(celebrate){
          for(let i=0;i<36;i++)particle(origin,i%3?gold:white,.1+Math.random()*.15,.46+Math.random()*.52,1+Math.random()*2,2.4+Math.random()*2,true);
        }
      }
      if(catchBar || (streak && trail<=0)){
        for(const side of ['L','R']){
          if(catchBar || !grips[side])origin.fromArray(gym.kit.handPos(side));
          else origin.copy(gym.parts['foot'+side].body.translation());
          rig.localToWorld(origin);
          if(catchBar){
            for(let i=0;i<5;i++)particle(origin,i%2?tint:white,.11,.24+Math.random()*.18,.35+Math.random(),.4);
          }else{
            particle(origin,tint,.075+.011*level,.18+.04*level,.08,.14);
            if(level>=4)particle(origin,level===5?gold:white,.085,.32,.34,.24,true);
          }
        }
        if(catchBar)gripDelay=.24;
        trail=1/(12+level*5);
      }
    }
    if(dust)draw(dt);
  }
  return {contact,update(frame){
    render(frame);
    impact=0;
    grip=nova=false;
  }};
};
