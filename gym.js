// Flip Stars gym. Every scene is self-contained so home and the upgrade preview can coexist.
(() => {
  const tiers = [
    [1,'Local club','Your first training space'],
    [5,'Spring floor','Fresh mats and a sprung floor'],
    [10,'Pro equipment','Full rings rig and a vault table'],
    [15,'Foam pit','A soft landing for big tricks'],
    [20,'Regional centre','Club banners and spectator seats'],
    [30,'National centre','A new roof and spotlights'],
    [40,'Elite centre','A night skyline and a light show'],
    [50,'Championship arena','Golden stands and fireworks']
  ];
  const tierAt = level => tiers.reduce((t,[required],i) => level >= required ? i:t,0);
  const levelNow = () => window.Journey?.level?.() || 1;
  const times = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const box = (x,y,w,h,r,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const path = (d,c) => `<path d="${d}" fill="${c}"/>`;
  const stroke = (d,c,w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const group = (x,y,body,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
  const star = (x,y,size,fill) => group(x,y,path('M0-10L3-3L11-3L5 2L7 10L0 6L-7 10L-5 2L-11-3L-3-3Z',fill),size/10);
  const ink = '#102761', sky = '#57d5ff', gold='#ffcf38';
  const gearColor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : null;
  function stats(){
    const wins = Object.values(window.Journey?.state?.wins || {}).reduce((n,x)=>n+(Number(x)||0),0);
    const m = window.__shell?.store.get('career',null)?.medals || {};
    return {wins,g:m.g||0,s:m.s||0,b:m.b||0};
  }
  function cup(x,y,fill){
    return group(x,y, stroke('M-8 -25H-15Q-15 -12 -5 -12M8 -25H15Q15 -12 5 -12',fill,3)+path('M-11 -29H11Q11 -14 3 -11L2 -6H7V-4H-7V-6H-2L-3 -11Q-11 -14 -11 -29',fill)+box(-9,-4,18,5,1,ink)+star(0,-21,4,'#fff8cb'));
  }
  function cabinet(m,gilded){
    const trim = gilded ? gold : '#d9f6ff';
    const medals=[['g',gold],['s','#e7f7ff'],['b','#ff995d']];
    const rows=times(2,r=>box(0,47*r,148,43,5,'#10265a')+path(`M0 ${47*r}h148v4H0z`,'#9bddff')+times(4,i=>{
      const x=i*35+22, y=47*r+36;
      return r*4+i<m.wins?cup(x,y,'#ffc43f'):star(x,y-14,8,'#314b86');
    }));
    return group(434,133,box(-7,-7,162,140,10,ink)+box(-5,-7,158,135,8,trim)+rows+box(0,94,148,29,5,'#183d8d')+
      medals.map(([key,c],i)=> group(i*49+5,94,path('M3 0H10L14 9L17 0H24L16 15H11Z','#ff5371')+`<circle cx="13" cy="17" r="8" fill="${c}"/><text x="31" y="21" font-family="Fredoka,sans-serif" font-weight="600" font-size="15" fill="white" text-anchor="middle">${m[key]}</text>`)).join(''));
  }
  function props(e){
    const bag = gearColor(e.bag), chalk=gearColor(e.chalk);
    return (bag?group(456,360,`<ellipse cx="56" cy="42" rx="68" ry="10" fill="#0b275f44"/>`+
      stroke('M28 5C38 -28 69 -28 78 5',ink,6)+box(0,0,110,44,13,ink)+box(2,-4,106,42,13,bag)+box(12,7,86,3,1,'#fff9')+
      box(22,-4,8,44,3,ink)+box(76,-4,8,44,3,ink)+star(53,22,10,'white')):'')+
      (chalk?group(91,381, `<ellipse rx="28" ry="6" fill="#0b275f55"/>`+box(-20,-37,40,37,9,chalk)+box(-22,-36,44,7,2,ink)+box(-18,-40,36,6,3,'#f0f9ff')+star(0,-17,7,'white')+times(5,i=>`<circle cx="${i*7-13}" cy="${-44-(i*11)%14}" r="${i%3+1}" fill="#fff"/>`)):'');
  }
  let serial=0;
  function scene(level=levelNow(),showVenue=true,club=window.Journey?.state?.club||{}){
    const [,primary,trim]=window.Club?.palette(club)||['','#1576de','#13c4da'];
    const fans=Math.max(0,Math.min(12,Number(club.seats)||0));
    const n=tierAt(level), e=window.Journey?.state?.equipped||{}, m=stats();
    const venue=showVenue && !e.backdrop && window.Venues?.current(window.Journey?.state||{});
    const aurora=!!e.backdrop && e.backdrop===window.Gear?.prize(8).color;
    const final=n===7, night=n>=6||aurora, pro=n>=2, accent=club.flags?primary:gearColor(e.backdrop)||(final?'#ffb721':night?'#9044df':n>=4?'#14c6be':'#3287e9');
    const id='fsGym'+(++serial)+'_';
    const fill=name=>'url(#'+id+name+')';
    const grad=(name,a,b)=>`<linearGradient id="${id+name}" x2="0%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const backdrop = box(0,0,600,480,0,fill('wall'))+
      box(20,62,560,209,12,'#132f70')+box(27,69,546,195,6,fill('sky'))+
      (aurora?path('M27 134C187 171 212 74 328 94S459 177 573 70V145C472 230 427 145 320 157S133 239 27 182Z',fill('aurora')):'')+
      (night?times(26,i=>box(29+(i*101)%539,80+(i*37)%90,3,3,2,'white'))+
        times(26,i=>group(27+21*i,264,box(0,-40-(i*61)%66,21,40+(i*61)%66,0,ink)+times(6,k=>box(3+k%2*9,-10-Math.floor(k/2)*11,5,5,1,i%3?sky:gold)))) :
      path('M27 210Q97 155 180 205T363 196T573 196V264H27Z','#80c7e7')+
      path('M27 240Q111 178 245 231T445 217T573 232V264H27Z','#4497cd')+
      times(3,i=>group(70+i*167,122+i%2*40,path('M0 0Q0 -15 22 -14C33 -43 71 -35 72 -15Q103 -20 108 0Z','#ffffffb8'))))+
      (venue?.sky?`<image x="27" y="69" width="546" height="195" preserveAspectRatio="none" href="${Venues.postcard(venue)}"/>`:'')+
      times(6,i=>box(99+i*79,68,6,198,0,'#1e4b89'))+box(24,181,552,6,0,'#1e4b89')+
      path('M30 70H186L95 263H30ZM208 70H243L151 263H117Z','#ffffff25');
    const roof = path('M0 0H600V96L300 26L0 96Z',fill('roof'))+
      stroke('M0 87L300 20L600 87M0 64L300 0L600 64',ink,8)+times(2,k=>`<g transform="translate(${k*600} 0) scale(${k?-1:1} 1)">`+
        stroke('M0 86L24 59L56 74L79 47L111 62L136 35L168 50L193 23L223 37L245 13L277 25',ink,4)+
        group(29,30,box(0,0,130,13,6,ink)+box(6,3,118,7,3,'#fffee4'))+'</g>');
    const banners=n>=4||club.flags?times(6,i=>{
      const x=[51,117,183,417,483,549][i], y=20+Math.abs(300-x)*.22;
      return group(x,y,path('M-22 0H22V61L0 48L-22 61Z',i%2?(club.flags?trim:'#fd5374'):accent)+star(0,23,13,final?gold:'white')+box(-25,-2,50,5,2,'#d9f6ff'));
    }):'';
    const floor=box(0,270,600,210,0,fill('floor'))+box(0,269,600,8,0,ink)+
      (n>=1?path('M132 290H468L620 480H-20Z',fill('mat'))+stroke('M46 465L162 314H438L554 465Z','#9eeafa',4):
      times(9,i=>stroke(`M${125+44*i} 278L${-40+86*i} 480`,'#aa592d42',3))+times(5,i=>box(0,300+i*38,600,2,1,'#ad5b3433')));
    const seats=n>=4||fans?times(3,r=>box(0,204+23*r,600,23,0,ink)+times(23,i=>box(3+i*26,208+r*23,22,17,5,[accent,'#356ad3',final?gold:'#ff7368'][(i+r)%3]))):'';
    const crowd=times(fans*4,i=>{
      const x=10+(i*11%24)*25, y=261-Math.floor(i/24)*25;
      return group(x,y,box(-9,-14,19,16,6,[gold,trim,'#de5364',accent][i%4])+
        box(-7,-25,14,14,7,['#7d4933','#f5c78e','#a15b36'][i%3]));
    });
    const rail=club.shelf?group(430,257,box(0,0,154,6,2,gold)+times(Math.min(7,m.g+m.s+m.b),i=>
      group(12+i*21,0,path('M-8 0H-3L0 7L3 0H8L1 13H-1Z','#d33352')+box(-6,8,12,12,6,i<m.g?gold:i<m.g+m.s?'white':'#da7235')))):'';
    if(club.shelf)m.wins+=window.Club?.honours().total||0;
    const rig=group(25,102,
      path('M-7 197H158L171 220H-19Z','#0a4698')+path('M-7 187H158L171 210H-19Z','#1e8dff')+
      (pro||club.rig?stroke('M0 196V0H142V196M0 22L22 0M120 0L142 22','#e3f4ff',7)+stroke('M2 196H26M142 196H118','#bde4ff',7):
        stroke('M0 177V24H125V177','#efd099',8)+times(7,i=>box(1,43+18*i,124,6,2,'#efb56e')))+
      (pro||club.rig?times(2,i=>stroke(`M${43+54*i} 3v84`,ink,4)+`<circle cx="${43+54*i}" cy="99" r="13" fill="none" stroke="${club.rig?trim:'#ffce76'}" stroke-width="6"/>`):''));
    const vault=pro?group(505,288,box(-62,58,130,10,5,ink)+box(-17,-4,32,67,6,ink)+box(-12,-4,12,67,5,'#becfe6')+
      path('M-65 7Q-74 -28 -22 -23L49 -15Q70 -12 60 10Z','#fd5f5a')+stroke('M-57 -10Q-46 -25 48 -9','#ffb482',7)) :
      times(3,i=>group(474-i*9,277+i*24,box(0,0,116,24,6,ink)+box(0,0,116,18,5,['#ffbf46','#1fd6c3','#f86762'][i])));
    const pit=n>=3||club.pit?group(0,316,path('M0 0H141L165 43H0Z',ink)+times(18,i=>`<g transform="translate(${(i%6)*25} ${Math.floor(i/6)*14}) rotate(${(i*23)%55-22})">`+box(0,0,24,24,4,club.pit?[trim,primary,gold,'#e0ffff'][(i+i%3)%4]:[gold,'#2188ff','#ff7063','#16cec2'][(i+i%3)%4])+'</g>')+box(-4,39,172,29,8,'#144bb0')+box(-4,36,172,10,4,sky)):'';
    const lights=n>=5||club.lights?times(5,i=>group(28+136*i,17,path('M0 8L-115 303H128L22 8Z',club.lights?(i%2?trim:primary)+'52':'#ffffff1e')+box(-5,-12,31,22,5,ink)+box(-2,4,25,9,4,club.lights?gold:'#fffcde'))):'';
    const fireworks=final?times(2,i=>group(213+i*174,170,times(12,k=>`<g transform="rotate(${30*k})">`+stroke(`M0 17V${k%2?37:57}`,k%2?'#fff':gold,4)+'</g>'))):'';
    const cleared=window.Career?.cleared()||0;
    const title=['','Rookie','Club Ace','Local Hero','All-Star','National Ace','Elite','World Class','World Star','Champion','Legend'][cleared];
    const badge=title?group(429,81,box(0,0,156,40,14,ink)+box(3,3,150,34,11,cleared>=9?gold:'#2045a6')+
      `<g class="gymSpark">${star(20,20,11,cleared>=9?ink:gold)}</g><text x="89" y="27" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="19" font-weight="650" fill="${cleared>=9?ink:'white'}">${title}</text>`):'';
    const podium=`<ellipse cx="300" cy="435" rx="168" ry="28" fill="#091c694d"/>`+box(158,407,284,36,17,final?'#cd6d0e':'#113491')+box(158,407,284,24,12,final?gold:accent)+box(158,400,284,15,8,final?'#ffef96':'#e0faff')+(cleared?times(10,i=>star(192+i*24,425,9,i<cleared?(final?ink:gold):'#ffffff50')):times(3,i=>star(266+i*34,425,i===1?10:6,final?ink:'#fff')));
    return `<svg class="gymStage" aria-hidden="true" viewBox="0 0 600 480" preserveAspectRatio="none" style="position:absolute;inset:0;pointer-events:none;width:100%;height:100%;max-width:none;max-height:none" xmlns="http://www.w3.org/2000/svg"><defs>`+
      grad('aurora','#29fbb3','#8fdcff33')+grad('wall',accent,night?'#23225b':'#c3edff')+grad('roof',ink,accent)+grad('sky',night?'#181857':'#45c2ff',night?'#b64aff':'#eafcff')+grad('floor',n?'#408ac9':'#e39146',n?'#2358b0':'#fbc671')+grad('mat',final?'#4a95fd':accent,'#1754c5')+'</defs>'+
      backdrop+seats+crowd+floor+roof+banners+lights+fireworks+rig+cabinet(m,final||club.shelf)+vault+rail+pit+props(e)+podium+badge+'</svg>';
  }
  function levels(){
    if(document.getElementById('gymHall'))return;
    const lv=levelNow(), now=tierAt(lv), m=stats(), icon=window.icon||(()=>''), el=document.createElement('dialog');
    el.id='gymHall';
    el.setAttribute('aria-labelledby','gymTitle');
    const total = m.g+m.s+m.b;
    el.innerHTML=`<div class="hallInner"><header><button aria-label="Back" class="hallExit">${icon('back',25)}</button><h2 id="gymTitle">My gym</h2><button class="hallVenues">Venues</button><b>Level ${lv}</b></header>
      <section class="hallMain"><div class="hallPreview"><div class="hallImage"></div><h3></h3><p aria-live="polite"></p>
      <div class="hallMedals"><span>${icon('trophy',28)}${m.wins} ${m.wins===1?'win':'wins'}</span><span>${icon('medal',28)}${total} ${total===1?'medal':'medals'}</span></div></div>
      <div class="hallLadder">${tiers.map(([level,name],i)=>`<button data-gym="${i}"><strong>${level}</strong><span>${name}</span>${icon(i===now?'gym':i<now?'check':'lock',24)}</button>`).join('')}</div></section></div>`;
    const list=el.querySelector('.hallLadder');
    function preview(i){
      const [required,name,detail]=tiers[i];
      el.querySelector('.hallImage').innerHTML=scene(required);
      el.querySelector('h3').textContent=name;
      el.querySelector('p').textContent=(i>now?'Level '+required+' unlock · ':i===now?'Your gym · ':'')+detail;
      list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.gym===i)));
    }
    el.querySelector('.hallVenues').onclick=()=>{el.close();ClubPath.venues()};
    el.querySelector('.hallExit').onclick=()=>el.close();
    list.addEventListener('click',event=>{const b=event.target.closest('button'); if(b)preview(+b.dataset.gym)});
    el.addEventListener('click',e=>{if(e.target===el)el.close()});
    el.addEventListener('close',()=>el.remove(),{once:true});
    document.body.append(el);preview(now);el.showModal();
    list.children[now].scrollIntoView({block:'nearest'});
  }
  window.Gym={scene,levels,open:()=>window.Club?Club.open():levels()};
})();
