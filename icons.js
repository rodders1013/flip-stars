// Flip Stars pictograms. Paths use a shared 32-unit grid so they work at button and badge sizes.
(() => {
  const ink='#112957', blue='#338aff', sky='#84e7ff', pink='#ff5393', red='#ff6446',
    mint='#20ddad', gold='#ffca32', white='#fff', lilac='#aa88ff', peach='#ffbc8c';
  const p=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
  const c=(fill,cx,cy,r)=>`<circle fill="${fill}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const r=(fill,x,y,w,h,rx=2)=>`<rect fill="${fill}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
  const shine=(d,color=white)=>`<path fill="none" stroke="${color}" d="${d}"/>`;
  const turn=(a,s)=>`<g transform="rotate(${a} 16 16)">${s}</g>`;
  const star='M16 2 20.5 11 30 12.5 23 19.5 24.5 29 16 24.5 7.5 29 9 19.5 2 12.5 11.5 11Z';
  const check=p(mint,'M2 16 7 11 13 17 25 4 30 9 13 27Z')+shine('M6 16l6 6');
  const arrow=p(gold,'M3 12h13V5l13 11-13 11v-7H3Z')+shine('M6 15h10');
  const bolt=p(gold,'M16 2h11l-8 11h8L10 30l3-12H5Z')+shine('M16 7l-5 7');
  const head=(x,y)=>c(peach,x,y,4)+p(ink,`M${x-4} ${y}q3 0 5-3l3 2q-3-6-8 1Z`);
  const gear=p(sky,'M13 2h6l1 4 3 1 4-1 2 5-3 3v4l3 3-2 5-4-1-3 1-1 4h-6l-1-4-3-1-4 1-2-5 3-3v-4l-3-3 2-5 4 1 3-1Z')+c(blue,16,16,7)+c(white,16,16,4);
  const calendar=r(white,3,6,26,23,4)+p(pink,'M3 13V9q0-3 4-3h18q4 0 4 3v4Z')+p('none','M10 3v6m12-6v6');
  const art={
    time:r(gold,12,2,8,5)+c(blue,16,18,12)+c(white,16,18,9)+p('none','M16 12v6l5 2'),
    home:p(white,'M6 14h20v14H6Z')+p(red,'M2 14 16 3l14 11-3 4-11-9-11 9Z')+r(blue,13,18,7,10,1)+shine('M8 12l7-5'),
    gymnast:head(16,7)+p(peach,'M12 12 5 4 2 6l9 12 2 4-3 7h5l2-5 3 5h5l-5-10L30 6l-3-2-8 8Z')+p(blue,'M11 12q5 3 9 0l1 9-5 1-5-1Z')+shine('M13 19l6-4'),
    settings:gear,gear,check,
    bag:r('none',10,3,12,11,4)+r(pink,4,8,24,21,6)+r(red,7,17,18,9,3)+shine('M10 20h8M9 12h4')+r(gold,20,19,2,4,1),
    trophy:p(gold,'M9 8H2q1 10 11 10h6Q29 18 30 8h-7v4h3l-6 3h-8l-6-3h3Z')+r(gold,14,18,4,8)+p(gold,'M7 4h18l-2 10q-1 6-7 6t-7-6Z')+shine('M11 8l1 5')+r(lilac,8,25,16,4),
    star:p(gold,star)+shine('M14 12l2-4m-9 7 4-.6'),empty:p('#d2def7',star),
    coin:c('#fa8d24',16,16,14)+c(gold,16,15,11)+p(white,'M16 7l4 8-4 7-4-7Z')+shine('M8 10l3-3'),
    xp:p(lilac,'M16 2 29 9v14l-13 7-13-7V9Z')+'<path fill="none" stroke="white" stroke-width="2.7" d="M8 12l6 8m-6 0 6-8m4 9v-9h4a2.5 2.5 0 0 1 0 5h-4"/>',
    career:p(mint,'M2 19l9-10 6 6 10-11 3 3-13 15-6-6-6 7Z')+p(gold,'M18 3h12v12Z')+p(blue,'M4 29v-3h9v-3h8v-3h8v9Z'),
    training:r(white,6,5,20,24,3)+r(sky,11,3,10,6)+p('none','M10 14l2 2 3-4m3 2h4m-12 7 2 2 3-4m3 2h4'),
    arcade:p(blue,'M8 8h16q4 0 5 8l1 8q-1 7-10-2h-8q-9 9-10 2l1-8q1-8 5-8Z')+p(white,'M9 12h3v3h3v3h-3v3H9v-3H6v-3h3Z')+c(gold,20,17,2)+c(pink,25,14,2),
    calendar:calendar+p('none','M9 18h2m4 0h2m4 0h2M9 23h2m4 0h2'),daily:calendar+'<g transform="translate(9 13) scale(.45)">'+check+'</g>',
    finish:r(ink,5,3,3,26)+p(ink,'M9 4h20l-5 7 5 7H9Z')+p(white,'M11 6h13l-4 5 4 5H11Z'),
    medal:p(pink,'M4 3h8l4 8 4-8h8L19 18h-6Z')+c(gold,16,20,10)+p(white,'M13 18l4-3v10m-3 0h6'),
    lock:r(sky,8,3,16,20,8)+r(white,12,7,8,10,4)+r(gold,4,13,24,16,4)+c(ink,16,20,2)+p('none','M16 21v3'),
    pause:r(white,6,4,8,24,3)+r(white,18,4,8,24,3),
    play:p(mint,'M7 5Q7 1 11 4L28 14q3 2 0 4L11 28Q7 31 7 27Z')+shine('M11 9v10'),
    next:arrow,back:turn(180,arrow),up:turn(-90,arrow),down:turn(90,arrow),
    gym:r(sky,4,11,24,17)+p(pink,'M2 13V8l14-6 14 6v5Z')+r(white,12,18,8,10)+p('none','M8 17v4m16-4v4'),
    map:p(mint,'M2 7l9-4 10 4 9-4v22l-9 4-10-4-9 4Z')+p(white,'M11 3l10 4v22l-10-4Z')+p(red,'M24 12q0 4-7 10-7-6-7-10a7 7 0 1 1 14 0Z')+c(white,17,12,2),
    skills:turn(-15,r(lilac,5,4,18,23,3))+turn(10,r(blue,10,4,17,23,3)+p(gold,'M18 8l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z')),
    build:turn(42,r(red,13,8,6,22)+p(sky,'M5 5h12q7 0 10 8l-8-2H5Z')+shine('M8 8h5')),
    friends:r(mint,15,15,15,11,5)+head(22,10)+r(pink,2,17,17,12,5)+head(11,11),
    power:bolt,crazy:c(pink,16,16,14)+bolt,
    endless:p(mint,'M16 12C4-2-4 24 9 25q4 0 7-5C28 34 36 8 23 7q-4 0-7 5ZM13 16q-7 8-7 0t7 0ZM19 16q7-8 7 0t-7 0Z'),
    lab:p(sky,'M11 3h10v4h-2v6l9 13q1 3-3 3H7q-4 0-3-3l9-13V7h-2Z')+p(mint,'M9 19q6 3 14 0l5 7q1 3-3 3H7q-4 0-3-3Z')+c(white,15,23,2),
    camera:p(gold,'M8 11l4-6h8l4 6Z')+r(blue,2,9,28,18,4)+c(sky,16,18,7)+c(ink,16,18,4)+shine('M14 16h1M6 13h2'),
    fire:p(red,'M15 2q9 5 8 13l4-4q6 17-11 19C1 30 0 15 10 9l1 6q6-5 4-13Z')+p(gold,'M17 14q11 13-1 15-11-2 1-15Z'),
    gift:p(gold,'M16 10Q1 8 9 3q4-2 7 7 3-9 7-7 8 5-7 7Z')+r(pink,5,12,22,17)+r(red,3,10,26,6)+r(gold,13,10,6,19,1),
    strength:turn(-32,r(white,2,14,28,4)+r(blue,5,7,6,18)+r(blue,21,7,6,18)),
    control:c(white,16,16,13)+c(pink,16,16,9)+c(gold,16,16,4)+p('none','M16 16L29 3m-5 1v4h5'),
    swing:p('none','M8 3v14m16-14v14')+c(gold,8,22,6)+c(gold,24,22,6)+c(white,8,22,3)+c(white,24,22,3),
    flexibility:head(16,6)+p(peach,'M11 15 3 17v-4l10-3h6l10 3v4l-8-2v7l9 3v4l-14-3-14 3v-4l9-3Z')+r(lilac,11,11,10,12),
    technique:p(white,'M3 4l26 11-11 3-4 10Z')+p(sky,'M3 4l15 14-4 10Z')+p(gold,'M18 18l11 9-6-11Z'),
    diamond:p(sky,'M2 12l7-8h14l7 8-14 17Z')+p(blue,'M2 12h28L16 29Z')+p(sky,'M10 12h12l-6 17Z')+p(white,'M10 12l6-8 6 8Z'),
    balloon:p('none','M16 18q4 4 0 7t0 5')+c(pink,16,12,10)+shine('M10 11q0-4 4-5'),
    spin:p(mint,'M4 6l4 3A12 12 0 1 1 4 19h5a7 7 0 1 0 3-7l4 4H3Z'),
    share:r(blue,3,15,26,14,4)+turn(-90,arrow),
    copy:r(sky,4,4,17,21)+r(white,10,10,17,20)+p('none','M14 16h8m-8 5h6'),
    tap:p(peach,'M8 21V5a3 3 0 0 1 6 0v9q3-4 6 0 3-2 5 1 4 0 3 5l-3 10H12L3 20q-1-5 5 1Z'),
    erase:turn(38,r(pink,9,3,14,26,3)+r(sky,9,8,14,10,1)),
    cake:r(pink,3,15,26,14)+r(white,3,13,26,7)+p(gold,'M13 8l3-6 3 6-3 5Z')+shine('M8 25h16'),
    beach:c(gold,22,9,7)+p(mint,'M2 26q12-17 28 0Z')+p('none','M12 20L9 10m-6 3q6-8 14-2M9 10l4-6'),
    space:p(red,'M12 14L3 18l10 2 2 10 4-10Z')+p(white,'M8 16Q18 1 29 3q0 12-13 21Z')+c(sky,21,11,3)+shine('M4 28l5-5',gold),
    jungle:p(gold,'M13 29l3-19 4 19Z')+p(mint,'M16 8Q5 1 2 16l12-5-6 9 9-7 10 7-7-9 10 3Q27 2 16 8Z'),
    snow:p(sky,'M2 28l14-25 14 25Z')+p(white,'M9 16l7-13 7 13-5-3-3 4-3-4Z'),
    candy:r(gold,14,13,4,17)+c(pink,16,12,10)+shine('M11 16q-5-9 5-10 9 1 4 9-6 3-6-2l2-2'),
  };
  window.icon=(name,size=24)=>{
    if(!Object.prototype.hasOwnProperty.call(art,name))return '';
    const px=Number(size)>0&&Number.isFinite(+size)?+size:24;
    return `<svg class="fs-icon" aria-hidden="true" focusable="false" data-fs-icon="${name}" xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32" style="vertical-align:middle;flex:none;pointer-events:none" fill-rule="evenodd" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${art[name]}</svg>`;
  };
  const hydrate=()=>document.querySelectorAll('[data-pictogram]').forEach(node=>{
    node.innerHTML=window.icon(node.dataset.pictogram,node.dataset.size);
  });
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hydrate,{once:true});
  hydrate();
})();
