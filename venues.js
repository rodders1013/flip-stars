// A venue changes the scenery and mat, never apparatus dimensions or scoring.
// The club map and the 3D sky use the same small procedural panoramas.
(() => {
  'use strict';
  const list=[
    {id:'club',name:'Home gym',need:0},
    {id:'bay',name:'Sunset Bay',need:3,sky:['#5634b1','#f4738c','#ffda8d'],carpet:0x126cbf,border:0xffbe50,surround:0x19aeae,
      stands:[0xb84880,0xc96562,0xb45071,0x8b488e],board:['#b02e70','#19428d','#0f6878','#bd3959']},
    {id:'peak',name:'Aurora Peak',need:12,sky:['#0a1754','#065b98','#6aded4'],carpet:0x233cb1,border:0x46ffdc,surround:0x2a77bc,
      stands:[0x073868,0x10568a,0x147196,0x158997],board:['#14418d','#5637b0','#165d89','#1c327a']},
    {id:'orbit',name:'Orbit Arena',need:30,sky:['#070f39','#331775','#e26cf1'],carpet:0x2b278d,border:0x2dedff,surround:0x731fb3,
      stands:[0x172265,0x411c81,0x632693,0x82249a],board:['#35126a','#64108f','#27218a','#481687']},
    {id:'city',name:'Victory City',need:75,sky:['#0a1650','#234298','#ff9966'],carpet:0x122986,border:0xffd247,surround:0x253e96,
      stands:[0x131957,0x2b2f91,0x1b2564,0x344695],board:['#27277f','#92216a','#213965','#d43f45']},
    {id:'grand',name:'Grand Arena',need:110,sky:['#60183d','#ed655d','#ffd4a1'],carpet:0x7d1943,border:0xfed280,surround:0x381341,
      stands:[0x831844,0xbc2d50,0x562441,0xe07537],board:['#7d1943','#ae2842','#502448','#d05932']},
    {id:'legends',name:'Hall of Legends',need:148,sky:['#111839','#553370','#ffc157'],carpet:0x272248,border:0xffcd3a,surround:0x0f1327,
      stands:[0x3b275f,0x635080,0x222243,0xc27b22],board:['#67468b','#191635','#604156','#956320']}
  ];
  // Count individual skills, never repetition, completion flags or exhibition playback.
  const medals=d=>Object.values(d.mastery || {}).filter(m=>m?.won>0).length;
  const current=d=>list.find(v=>v.id===d.path?.venue && v.need<=medals(d)) || list[0];
  function sky(venue,scale=1){
    const canvas=document.createElement('canvas');
    const w=1536,h=512;
    canvas.width=w*scale;canvas.height=h*scale;
    const g=canvas.getContext('2d');
    g.scale(scale,scale);
    let seed=317;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    function gradient(y,Y,...colours){
      const grad=g.createLinearGradient(0,y,0,Y);
      colours.forEach((c,i)=>grad.addColorStop(i/(colours.length-1),c));
      return grad;
    }
    function fill(c,x=0,y=0,W=w,H=h){g.fillStyle=c;g.fillRect(x,y,W,H)}
    function disc(x,y,r,c){
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    function poly(c,...coords){
      g.fillStyle=c;g.beginPath();
      for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
      g.closePath();g.fill();
    }
    function glow(x,y,r,c){
      const grad=g.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+'00');disc(x,y,r,grad);
    }
    fill(gradient(0,452,...venue.sky));
    if(venue.id!=='bay'){
      for(let i=0;i<460;i++){
        const x=rand()*w,y=rand()*420,r=.4+rand()*1.4;
        disc(x,y,r,'#ffffff99');
        if(i%15===0){fill('#ffe7b8',x-4,y,8,1);fill('#ffffff',x,y-4,1,8)}
      }
    }
    if(venue.id==='bay'){
      for(const x of [340,1110]){
        glow(x,326,175,'#ffdf95b0');
        disc(x,326,60,gradient(275,380,'#ffffd6','#ffd764'));
        for(let i=0;i<4;i++)fill('#ff8a71',x-64,347+i*9,128,2+i);
      }
      for(let i=0;i<43;i++){
        const x=rand()*w,y=120+rand()*245;
        fill('#ffc89e50',x,y,rand()*105+23,3+rand()*6);
      }
      fill(gradient(435,h,'#43bdbd','#1c6496'),0,435);
      for(let i=0;i<240;i++)fill('#ffe9b577',rand()*w,434+rand()*78,rand()*68+8,2);
      // Leaning palms on the far shore.
      for(let i=0;i<12;i++){
        const x=74+i*127,y=286+rand()*110,lean=rand()*70-35;
        poly('#55346b',x-8,443,x+8,443,x+lean+3,y,x+lean-3,y);
        for(let k=0;k<8;k++){
          const a=(k-3.5)*.52-1.55,dx=Math.cos(a)*(54+rand()*42),dy=Math.sin(a)*48+27;
          g.beginPath();g.moveTo(x+lean,y);
          g.quadraticCurveTo(x+lean+dx*.6,y+dy-42,x+lean+dx,y+dy+8);
          g.quadraticCurveTo(x+lean+dx*.6,y+dy-16,x+lean,y);
          g.fillStyle=k%2?'#55346b':'#713d79';g.fill();
        }
      }
    }
    if(venue.id==='peak'){
      for(let r=0;r<2;r++)for(let x=0;x<w;x+=2){
        const t=x/w*Math.PI*2,base=246+47*Math.sin(t*3+r*3)+27*Math.sin(t*7)+56*r;
        const col=r?'#b5fb99':'#71ffea', height=174+43*Math.sin(2*t);
        g.globalAlpha=.64+.15*Math.sin(x*.33);
        fill(gradient(base-height,base,col+'00',col+'44',col+'bd'),x,base-height,2,height);
      }
      g.globalAlpha=1;
      for(let row=0;row<2;row++){
        for(let i=-1;i<=12;i++){
          const x=128*i+row*41,y=390-rand()*123+54*row;
          poly(row?'#1c457c':'#629bc4',x-177,490,x,y,x+183,490);
          poly(row?'#2a6498':'#3775ad',x,490,x,y,x+183,490);
          poly(row?'#a4d1e9':'#e1f8ff',x,y,x+62,y+(490-y)*.34,x+25,y+26,x+17,y+55,x-6,y+31,x-63,y+(490-y)*.36);
        }
      }
      fill('#152757',0,470);
      for(let i=0;i<180;i++){
        const x=rand()*w,y=380+rand()*100;
        for(let k=0;k<4;k++)poly('#17285d',x,y+k*17,x+9+k*4,y+36+k*17,x-9-k*4,y+36+k*17);
      }
    }
    if(venue.id==='eclipse'){
      // Low on the horizon so the corona frames the gymnast on close shots.
      for(const x of [353,1121]){
        const y=315;
        glow(x,y,248,'#ff8830cc');
        for(let i=0;i<96;i++){
          const a=i*Math.PI/48,r=114+rand()*84;
          poly('#ffca771e',x,y,x+r*Math.cos(a),y+r*Math.sin(a),
            x+98*Math.cos(a+.14),y+98*Math.sin(a+.14));
        }
        disc(x,y,94,gradient(y-94,y+94,'#ffedba','#ffa446'));
        disc(x+2,y-2,89,gradient(y-90,y+90,'#0a0b34','#2d1544'));
        glow(x-67,y+62,58,'#ffdb70f0');
        disc(x-67,y+62,6,'#fff8dc');
      }
      for(let i=0;i<32;i++){
        const x=i*48,y=350+rand()*110;
        poly('#27103e',x-78,512,x,y,x+79,512);
        poly('#7a3159',x,y,x+79,512,x+33,512);
      }
    }
    if(venue.id==='orbit'){
      for(const [x,y,r] of [[420,290,107],[1175,304,78]]){
        glow(x,y,r+119,'#40c1ff80');
        g.save();g.translate(x,y);g.rotate(-.39);
        function ring(start,end){
          for(let i=0;i<3;i++){
            g.strokeStyle=['#ffc668','#ff737b','#ffe275'][i];g.lineWidth=8-i*2;
            g.beginPath();g.ellipse(0,0,r*(1.68+i*.18),r*(.24+i*.03),0,start,end);g.stroke();
          }
        }
        ring(Math.PI,2*Math.PI);
        disc(0,0,r,gradient(-r,r,'#99fffc','#267adb','#38156b'));
        g.save();g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.clip();
        for(let i=0;i<9;i++)fill('#68ccff50',-r,-r+rand()*2*r,r*2,rand()*14);
        g.restore();ring(0,Math.PI);g.restore();
        disc(x+185,y-88,20,gradient(y-118,y-70,'#fff494','#e576d9'));
      }
      for(let i=0;i<23;i++){
        const x=rand()*w,y=80+rand()*330;
        poly('#8ee9ff80',x,y,x+4,y+2,x+99,y-35);
      }
    }
    if(venue.id==='city'){
      for(let i=0;i<9;i++){
        const x=i*172+78,y=155+rand()*152,r=51+rand()*57;
        const col=['#ffec94','#ff8cbd','#72e9ff'][i%3];
        glow(x,y,r,col+'60');
        for(let k=0;k<32;k++){
          const a=Math.PI*2*k/32,dx=Math.cos(a),dy=Math.sin(a);
          for(let j=.15;j<1;j+=.08)disc(x+dx*j*r,y+dy*j*r+j*j*19,1.7*j+.4,col);
        }
      }
      for(let i=0;i<55;i++){
        const x=i*28,y=320+rand()*112;
        fill('#1a2558',x,y,28,h-y);fill('#111d44',x+19,y,9,h-y);
        fill('#ffda68',x,y,28,2);
        for(let j=y+10;j<490;j+=10)for(let k=x+4;k<x+18;k+=6)
          if(rand()<.6)fill(i%2?'#ffd768':'#74d8ff',k,j,3,4);
      }
    }
    if(venue.id==='grand'||venue.id==='legends'){
      const hall=venue.id==='legends',ink=hall?'#20153b':'#571432';
      for(const x of [375,1143]){
        glow(x,310,228,'#ffcf4aa8');
        disc(x,310,107,gradient(220,400,'#fffec4','#ff8f3f'));
        if(hall)for(let i=0;i<16;i++){
          const a=i*Math.PI/8;
          poly('#ffde8b44',x,310,x+Math.cos(a)*355,310+Math.sin(a)*355,
            x+Math.cos(a+.12)*355,310+Math.sin(a+.12)*355);
        }
      }
      for(let i=0;i<12;i++){
        const x=i*128,y=307+22*Math.cos(i*Math.PI/3);
        fill(ink,x-14,y,28,234);fill('#ffd76d',x-18,y,36,7);
        fill('#f5ab39',x-12,y,3,210);
        if(hall){
          fill(ink,x-43,y-19,86,18);
          poly(ink,x-43,y-19,x-43,y-56,x-18,y-37,x,y-74,x+18,y-37,x+43,y-56,x+43,y-19);
          disc(x,y-42,7,'#ffcd55');
        }else{
          fill(ink,x-2,y-103,4,103);
          poly(i%2?'#a61843':'#ec5932',x,y-102,x+74,y-81,x,y-63);
        }
        for(let k=0;k<32;k++)disc(x+rand()*128,rand()*405,rand()*2.8,'#ffe89d');
      }
      fill(ink,0,440);
    }
    // Feather the seam where two copies meet around the cylindrical horizon.
    if(scale===1)for(let i=0;i<24;i++){
      g.globalAlpha=(24-i)/24;
      g.drawImage(canvas,w-1-i,0,1,h,i,0,1,h);
    }
    return canvas;
  }
  // Small cached postcards double as a view through the gym windows.
  const cards=new Map();
  function postcard(v){
    if(!cards.has(v.id))cards.set(v.id,sky(v,.375).toDataURL('image/jpeg',.9));
    return cards.get(v.id);
  }
  function surround(THREE,env,v){
    const map=new THREE.CanvasTexture(sky(v));
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=THREE.RepeatWrapping;
    map.repeat.x=2;
    const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(36,36,36,64,1,true),
      new THREE.MeshBasicMaterial({map,fog:false,side:THREE.BackSide}));
    cylinder.position.y=17;
    env.add(cylinder);
  }
  window.Venues={list,medals,current,postcard,surround};
})();
