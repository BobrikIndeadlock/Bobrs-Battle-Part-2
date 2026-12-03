(() => {
  'use strict';
  const audio = (id, bus, level) => ({id, bus, level});
  const music = (id, level = 1) => audio(id, 'music', level);
  const room = (id, level = 1) => audio(id, 'ambience', level);
  const draft = ['drone','pulse','drums','strings','final'];
  const priorities = Object.freeze({connection: 1, pick: 2, story: 3, film: 4});
  const judgmentVariants = Object.freeze({
    mistakes: 'observe', rulers: 'mock', warning: 'warning',
    verdict: 'verdict', 'deadlock-finale': 'deadlock',
  });
  const sceneStems = {
    intake: [room('intake-air'),music('intake-bed', .54)],
    gate: [room('intake-air', .36),music('intake-bed', .68)],
    hall: [room('hall-air'),music('intake-bed', .39)],
    summons: [room('hall-air', .36)],
    quiet: [],
    chronos: [room('chronos-clock', .7),music('chronos-drone', .48)],
    approach: [music('clash-approach', .9)],
    teams: [music('clash-teams', .84)],
    poster: [music('poster-coda', .72)],
    deadlock: [room('hall-air', .30),music('deadlock-bed', .82)],
    lineups: [room('hall-air', .30),music('deadlock-bed', .59)],
    finale: [music('deadlock-finale', .87)],
  };

  function mix(scene, progress, event) {
    if (event?.kind === 'film') return {group: null, stems: []};
    const name = event?.scene ?? scene;
    if (typeof document !== 'undefined' && document.body?.classList.contains('city-lobby') &&
        ['intake','gate','hall','summons','draft'].includes(name)) {
      return {group: 'city-lobby', stems: name === 'intake' || name === 'gate' ? [] : [room('hall-air', .25)]};
    }
    if (name.startsWith('bananchik-')) {
      return {group: 'bananchik', stems: [music('bananchik-motif', .68), music(name, .61)]};
    }
    const group = name === 'lineups' ? 'deadlock' :
      ['intake','gate','hall'].includes(name) ? 'hospital' : name;
    const stems = name === 'draft'
      ? [room('hall-air', .47), ...draft.slice(0, Math.floor(Math.min(9, progress)/2)+1)
        .map((id,index) => music('draft-'+id,[.74,.51,.54,.49,.43][index]))]
      : (sceneStems[name] ?? []);
    const duck = event?.kind === 'pick' ? .45 : event?.kind === 'connection' ? .61 : 1;
    return {group, stems: stems.map(stem=>({...stem,level:stem.level*duck}))};
  }

  const api = {priorities, judgmentVariants, mix};
  if (typeof module !== 'undefined') module.exports = api;
  else window.BobrsAudioScore = api;
})();
