// First Flip uses the same pad, move choices and physics as Free Play.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lessons = {
    buttons: [
      { ids:['jump'], pad:0, text:'Tap Jump', slide:'Slide up or tap Jump' },
      { ids:['starJump'], pad:0, dir:'up', text:'Tap up, then Jump' },
      { ids:['roundoff'], pad:1, text:'Tap Tumble' },
      { ids:['backTuck'], pad:2, text:'Tap Flip', slide:'Slide right or tap Flip' }
    ],
    gestures: [
      { ids:['jump'], path:'up', text:'Swipe up to jump' },
      { ids:['roundoff','backHandspring','frontHandspring'], path:'across', text:'Swipe across to tumble' },
      { ids:['frontTuck','backTuck','doubleBack'], path:'circle', text:'Draw a circle to flip' }
    ],
    balloons: [
      { text:'Tap a balloon' }, { text:'Try a new trick' }, { text:'Land one more!' }
    ]
  };
  const paths = {up:'M50 86V14', across:'M12 50H88', circle:'M50 14a36 36 0 1 1-1 0'};
  const hand = `<svg aria-hidden="true" viewBox="0 0 48 56">
    <circle cx="14" cy="11" r="9" fill="#ffdc39" stroke="white" stroke-width="3"/>
    <path fill="#fff" stroke="#132755" stroke-width="2.8" stroke-linejoin="round"
      d="M10 31V11a4 4 0 0 1 8 0v12a4 4 0 0 1 8 0v2a4 4 0 0 1 8 1v2a4 4 0 0 1 8 1v7q0 8-6 14H17L3 34q-3-7 4-6Z"/>
  </svg>`;
  let mode, index, skip, ghost, target, waiting, misses, popped, held, instruction;
  function clearCue() {
    target?.classList.remove('coachTarget');
    target = null;
    ghost?.remove();
    ghost = null;
  }
  function reset() {
    if (mode === 'gestures' || mode === 'balloons') {
      const prompt = document.getElementById('hint');
      if (prompt && /^(\d+\/\d+ · |You did it!)/.test(prompt.textContent)) prompt.textContent = '';
    }
    mode = null;
    clearCue();
    skip?.remove();
    skip = null;
    document.removeEventListener('pointerdown', pop, true);
    instruction = '';
  }
  function start() {
    reset();
    mode = GamePadUI.prefs().mode;
    if (!lessons[mode]) { mode = null; return; }
    index = misses = waiting = 0;
    held = popped = false;
    skip = document.createElement('button');
    skip.id = 'coachSkip';
    skip.type = 'button';
    skip.textContent = 'Skip';
    skip.setAttribute('aria-label','Skip lesson');
    skip.onclick = reset;
    document.getElementById('tray').prepend(skip);
    if (mode === 'balloons') document.addEventListener('pointerdown', pop, true);
  }
  function pop(event) {
    if (event.target.closest('.blB:not(.pop,.gone)')) popped = true;
  }
  function point(step) {
    if (step.path) {
      if (ghost) return;
      ghost = document.createElement('div');
      ghost.id = 'coachTrace';
      ghost.innerHTML = `<svg aria-hidden="true" viewBox="0 0 100 100"><path d="${paths[step.path]}"/></svg>${hand}`;
      ghost.lastChild.style.offsetPath = 'path("' + paths[step.path] + '")';
      document.body.append(ghost);
    } else if (step.pad != null) {
      const button = document.querySelector('#gymPad [data-pad="'+step.pad+'"]');
      const dir = document.querySelector('#gymPad [data-dir="'+(step.dir || '')+'"]');
      const next = dir && !dir.classList.contains('picked') ? dir : button;
      if (!next || next === target && ghost?.isConnected) return;
      clearCue();
      target = next;
      target.classList.add('coachTarget');
      ghost = document.createElement('span');
      ghost.id = 'coachHand';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.innerHTML = hand;
      // Draw on the wheel so the fingertip follows the same path as a real slide.
      // The direction pad and the alternate jump still teach direct taps.
      if (step.slide && target === button) {
        ghost.dataset.slide = step.pad;
        button.closest('.padMoves').append(ghost);
      } else target.prepend(ghost);
    }
  }
  function input(i,dir,down) {
    if (mode !== 'buttons') return;
    const step = lessons.buttons[index];
    if (!step || step.pad !== i) return;
    held = down;
    if (down) {
      clearCue();
      waiting = performance.now() + 1400;
    }
  }
  function land(id, success) {
    const step = lessons[mode]?.[index];
    if (!step || mode === 'balloons' && !popped) return;
    popped = held = false;
    waiting = 0;
    if (step.ids && !step.ids.includes(id)) return;
    if (!success) { misses++; return; }
    clearCue();
    instruction = '';
    index++;
    misses = 0;
    if (index === lessons[mode].length) {
      window.Training?.firstComplete();
      const guided = window.Training?.kind === 'first';
      skip.textContent = guided ? 'Next lesson' : 'Done';
      skip.setAttribute('aria-label',guided ? 'Next lesson' : 'Finish lesson');
      if (guided) skip.onclick = Training.next;
    }
  }
  function hint() {
    if (!mode) return '';
    const prefs = GamePadUI.prefs();
    if (prefs.mode !== mode) start();
    if (!mode) return '';
    const steps = lessons[mode], step = steps[index];
    if (!skip.isConnected) document.getElementById('tray').prepend(skip);
    // Let the player read the last tip until they continue.
    if (!step) {
      if (window.Training?.kind === 'first') return 'You did it! Tap Next lesson';
      if (mode !== 'buttons') return 'You did it! Mix your moves';
      return prefs.landing ? 'You did it! Try Hold + Flip. Release on green' : 'You did it! Try Left + Tumble';
    }
    const lead = (index+1)+'/'+steps.length+' · ';
    const inFlight = performance.now() < waiting || held && !window.floorPad?.idle();
    if (!inFlight) point(step);
    if (step.pad === 2 && !prefs.landing) {
      if (held) return document.body.classList.contains('letgo') ? 'Let go now!' : 'Let go on green';
      if (!inFlight) return lead + (misses ? 'Hold Flip until green' : 'Hold Flip to tuck');
    }
    // Keep the move visible while the gymnast performs it.
    if (inFlight && instruction) return instruction;
    instruction = lead + moveText(step);
    return instruction;
  }
  function moveText(step) {
    if (target?.dataset.dir === '') return 'Tap the centre';
    if (step.dir && target?.dataset.pad) return 'Tap Star jump';
    return step.slide && !reduced.matches ? step.slide : step.text;
  }
  // The style change rebuilds the tray before the next frame.
  addEventListener('padprefs', () => queueMicrotask(() => {
    if (mode && mode !== GamePadUI.prefs().mode) start();
  }));
  window.PadCoach = { start, reset, land, hint, input };
})();
