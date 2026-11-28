/* The effects read committed rosters. They never write to the draft. */
window.createTerritoryTimeline = scene => {
  const ages = new Map();
  const pending = new Map([['entry',.8]]);
  const levels = [0,0];
  const durations = {entry:2.8,book:3.1,reveal:1.45,begin:2.1,turn:1.5,
    confirm:1.25,receive0:1.9,receive1:1.75,full0:3.1,full1:3.1,return:1.5,exchange:2.4};
  let previous;
  let lastTime;

  function observe(time, teams, phase, turn, covered) {
    const stages = teams.map(team=>team.length);
    const ids = teams.map(team=>team.map(card=>card.id).join());
    const materializing = scene.querySelector('#grid').classList.contains('summon-materializing');
    if (previous) {
      if (phase==='idle' && previous.phase!=='idle') {
        pending.clear();
        ages.clear();
        levels.fill(0);
      }
      if (phase==='summoning' && previous.phase!=='summoning') pending.set('book',.76);
      if (materializing && !previous.materializing) pending.set('reveal',.7);
      if (phase==='choose' && previous.phase==='summoning') pending.set('begin',.55);
      if (turn!==previous.turn && (turn==='0' || turn==='1') && phase!=='summoning') pending.set('turn',.43);
      for (const index of [0,1]) {
        if (stages[index]>previous.stages[index]) {
          pending.set('receive'+index,.68);
          if (stages[index]===5) pending.set('full'+index,1);
        }
      }
      if (!covered && previous.covered) {
        pending.set('return',.45);
        if (stages.every((n,i)=>n===previous.stages[i]) && ids.every((value,i)=>value!==previous.ids[i])) {
          pending.set('exchange',.95);
        }
      }
    }
    const delta = lastTime===undefined ? 0 : Math.min(.16, Math.max(0,time-lastTime));
    lastTime = time;
    previous = {stages,ids,phase,turn,covered,materializing};
    for (const [index,key] of ['pavelStage','mishanyaStage'].entries()) {
      const value = String(stages[index]);
      if (scene.dataset[key]!==value) scene.dataset[key] = value;
      if (!covered) levels[index] += (stages[index]-levels[index])*(1-Math.exp(-delta*1.72));
    }

    if (!covered) {
      for (const [name,peak] of pending) ages.set(name,{at:time,peak});
      pending.clear();
    }
    const effect = name => {
      const hit = ages.get(name);
      if (!hit) return 0;
      const length = durations[name];
      const progress = (time-hit.at)/length;
      if (progress>=1) { ages.delete(name); return 0; }
      return Math.sin(Math.PI*progress)**1.42*hit.peak;
    };

    const centre = Math.max(effect('entry')*.38,effect('book'),effect('reveal'),effect('begin'),
      effect('confirm')*.55,effect('return')*.4);
    const turnPulse = effect('turn');
    return {
      levels,
      wake:[Math.max(effect('receive0'),effect('full0'),turn==='0'?turnPulse:0),
        Math.max(effect('receive1'),effect('full1'),turn==='1'?turnPulse:0)],
      centre, exchange:effect('exchange'), clash:0,
    };
  }

  return {observe, confirm:()=>pending.set('confirm',.66)};
};
