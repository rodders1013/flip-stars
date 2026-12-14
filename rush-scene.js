// Parallax scenery for the tour. These meshes live in the same scene and follow
// the same camera as the athlete. Physics and the shared seed never see them.
window.createRushVenue = function createRushVenue(THREE,parent,arena,seed) {
  const root=new THREE.Group();
  parent.add(root);
  let n=seed;
  function random(){
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  }
  const pick=a=>a[Math.floor(random()*a.length)];
  const world=arena.A.id;
  const accents={
    gym:['#1463dc','#54ecff','#ffd54b'], beach:['#0876a3','#a2f9fa','#ff9e61'],
    jungle:['#07604f','#6df5ac','#ffbf4f'], snow:['#2059b8','#d7f6ff','#ff7270'],
    candy:['#8234b4','#ff95df','#87f4ed'], space:['#32168d','#20e8ff','#ff53c7']
  }[world];
  function canvas(width,height){
    const c=document.createElement('canvas'); c.width=width;c.height=height;
    return c.getContext('2d');
  }
  function strip(ctx,w,h,x,y,repeats,group=root){
    const tex=new THREE.CanvasTexture(ctx.canvas);
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.wrapS=THREE.RepeatWrapping;
    tex.repeat.x=repeats;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    mesh.rotation.y=-Math.PI/2;mesh.position.set(x,y,0);group.add(mesh);
    return mesh;
  }
  const track=canvas(1024,128);
  const paint=track.createLinearGradient(0,0,0,128);
  paint.addColorStop(0,accents[0]);paint.addColorStop(.5,'#203d8b');paint.addColorStop(1,accents[0]);
  track.fillStyle=paint;track.fillRect(0,0,1024,128);
  for(const y of [4,121]){
    track.fillStyle=accents[1];track.fillRect(0,y,1024,3);
    for(let i=0;i<20;i++)track.fillRect(i*51.2,y===4?8:114,2,6);
    for(let i=0;i<4;i++){
      const x=i*256;
      track.fillStyle='#ffffffa6';
      track.beginPath();
      for(const [u,v] of [[x,0],[x+11,0],[x+35,7],[x+11,14],[x,14],[x+24,7]]) track.lineTo(u,v+(y===4?12:102));
      track.fill();
    }
  }
  const lane=strip(track,60,2.16,0,.004,5);
  lane.rotation.set(-Math.PI/2,-Math.PI/2,0,'YXZ');
  const surface=lane.material;
  lane.material=new THREE.MeshStandardMaterial({map:surface.map,roughness:.95});
  surface.dispose();
  lane.receiveShadow=true;
  let stand;
  // Let players see the planet and the starfield beyond the station deck.
  if(world==='space'){
    for(const obj of arena.root.children){
      if(obj.geometry?.type==='BoxGeometry'&&obj.position.x===7)obj.visible=false;
      if(obj.geometry?.type==='BoxGeometry'&&obj.position.x===3.2){
        obj.scale.y=.4;obj.position.y*=.4;
        obj.material.emissiveIntensity=.12;
      }
    }
  }
  if(world==='gym'){
    const rail=canvas(1024,64);
    rail.fillStyle='#0f245a'; rail.fillRect(0,0,1024,64);
    rail.fillStyle=accents[0]; rail.fillRect(0,5,1024,52);
    rail.fillStyle=accents[1]; rail.fillRect(0,3,1024,2);
    rail.fillStyle=accents[2];rail.fillRect(0,57,1024,3);
    for(let j=0;j<4;j++){
      const x=j*256;
      rail.font='italic 700 29px Fredoka,sans-serif';rail.textAlign='center';
      rail.fillStyle=j%2?'#b8daf7':accents[2];
      rail.fillText(j%2?'FLIP STARS':'FLIP RUSH',x+112,42);
      for(let k=0;k<2;k++){
        const u=x+211+k*16;
        rail.beginPath();
        for(const [a,b] of [[0,16],[10,16],[23,32],[9,48],[-1,48],[11,32]])rail.lineTo(u+a,b);
        rail.fill();
      }
    }
    strip(rail,60,.55,7.5,.275,5).material.color.set(0x303f6d);
    // Replace the editor's distant marker dots with four tiers of spectators.
    for(const o of arena.root.children) if(o.isInstancedMesh||o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='SphereGeometry')o.visible=false;
    stand=new THREE.Group();root.add(stand);
    const kits=['#77c7fa','#5582d9','#fc7653','#ffcb38','#4fdeca','#e4eeff'];
    const skin=['#ac643e','#9c533a','#f8ae7c','#ffc69a','#de9361'];
    const hair=['#15213e','#341e21','#40273e','#965435','#dda252'];
    // One painted texture per tier. Each has a different depth so the stands
    // have parallax with only eight triangles and no extra models on phones.
    for(let row=0;row<4;row++){
      const fans=canvas(512,80);
      const dot=(x,y,r,tint)=>{
        fans.fillStyle=tint;
        fans.beginPath();fans.arc(x,y,r,0,2*Math.PI);fans.fill();
      };
      fans.fillStyle='#19275b';fans.fillRect(0,0,512,80);
      for(let k=0;k<16;k++){
        const x=(k+.5)*32+(random()-.5)*5, y=25+random()*16;
        const face=pick(skin), shirt=pick(kits), cut=pick(hair);
        fans.strokeStyle=shirt;fans.lineCap='round';fans.lineWidth=9;
        for(const side of [-1,1]){
          const tx=x+side*14,ty=random()<.22?y-10:y+36;
          dot(tx,ty-2,4,face);
          fans.beginPath();fans.moveTo(x,y+19);fans.lineTo(tx,ty);fans.stroke();
        }
        dot(x,y+22,14,shirt);fans.fillStyle=shirt;fans.fillRect(x-12,y+20,24,36);
        dot(x,y,11,cut);dot(x,y+4,9,face);dot(x-3,y-5,7,cut);dot(x+4,y-5,6,cut);
        dot(x-4,y+4,1.5,cut);dot(x+4,y+4,1.5,cut);
        if(random()<.18)dot(x+3,y-12,5,cut);
      }
      const shadow=fans.createLinearGradient(0,0,0,80);
      shadow.addColorStop(0,'#102860e0');shadow.addColorStop(.5,'#0e215495');shadow.addColorStop(1,'#051037ff');
      fans.fillStyle=shadow;fans.fillRect(0,0,512,80);
      strip(fans,60,1.8,8.98+row*2,1.64+row*1.3,5,stand);
    }
    const flags=canvas(1024,128);
    flags.fillStyle='#0a1844';flags.fillRect(0,0,1024,128);
    for(let j=0;j<16;j++){
      const x=j*64;
      flags.fillStyle=[accents[0],'#e64e67',accents[2],'#188b9c'][j%4];
      flags.beginPath();flags.moveTo(x+5,0);flags.lineTo(x+59,0);flags.lineTo(x+59,86);flags.lineTo(x+32,110);flags.lineTo(x+5,86);flags.fill();
      flags.fillStyle='white';flags.beginPath();
      for(let k=0;k<10;k++){
        const r=k%2?8:18,t=k*Math.PI/5;
        flags.lineTo(x+32+r*Math.sin(t),50-r*Math.cos(t));
      }
      flags.fill();
    }
    strip(flags,72,2.3,15,7.37,3);
  }
  // Palm contact is hard to read with a single long stadium shadow. A soft
  // contact shadow fades into the track as each hand leaves the mat.
  const shade=canvas(64,64);
  const fade=shade.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'#000329');fade.addColorStop(1,'#00032900');
  shade.fillStyle=fade;shade.fillRect(0,0,64,64);
  const map=new THREE.CanvasTexture(shade.canvas);
  const contacts=['L','R'].map(side=>{
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.35,.39),
      new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;
    root.add(mesh);
    return {side,mesh};
  });
  return (z,t,heat,gym)=>{
    root.position.z=Math.round(z/12)*12;
    for(const {mesh,side} of contacts){
      const [x,y,handZ]=gym.kit.handPos(side);
      mesh.visible=y<.28;
      if(mesh.visible){
        mesh.position.set(x,.012,handZ-root.position.z);
        mesh.material.opacity=Math.min(.82,(.28-y)*3.5);
      }
    }
    if(stand)stand.position.y=heat*(.1+.11*Math.sin(t*16));
  };
};

// Keep the gold stars out of the thumb controls. Measure only when the pad
// layout changes, then project the stars on rendered frames. Pickup positions
// and scores are identical with the wheel, gestures or balloons.
window.createRushStarMask = function createRushStarMask(THREE,pad){
  const p=new THREE.Vector3(), nodes=pad.querySelectorAll('.padStick,.padMoves,.padQueue');
  let zones=[];
  const resize=()=>{
    zones=Array.from(nodes,el=>el.getBoundingClientRect()).filter(r=>r.width>0);
  };
  const observer=new ResizeObserver(resize);
  observer.observe(pad);
  for(const node of nodes)observer.observe(node);
  // Stars are collected in world space. Shrink one on screen when it
  // would cover a planted hand, a foot, the head or the centre of a flip.
  const points=['footL','footR','farmL','farmR','pelvis','head'].map(key=>({key,v:new THREE.Vector3()}));
  return (camera,stars,got,gym)=>{
    camera.updateMatrixWorld();
    const w=innerWidth/2,h=innerHeight/2;
    for(const {key,v} of points)v.copy(gym.parts[key].body.translation()).project(camera);
    for(const m of stars){
      if(got.has(m.userData.star))continue;
      let scale=.7;
      p.copy(m.position).project(camera);
      if(Math.abs(p.x)<1.15&&Math.abs(p.y)<1.15){
        const x=(1+p.x)*w,y=(1-p.y)*h;
        for(const {v} of points){
          const dx=(v.x-p.x)*w,dy=(v.y-p.y)*h;
          scale=Math.min(scale,Math.max(0,(dx*dx+dy*dy-196)/1800));
        }
        for(const box of zones){
          const gap=Math.max(box.left-x,x-box.right,box.top-y,y-box.bottom);
          scale=Math.min(scale,Math.max(0,(gap-7)/42));
        }
      }
      m.visible=scale>.02;m.scale.setScalar(scale);
    }
  };
};
