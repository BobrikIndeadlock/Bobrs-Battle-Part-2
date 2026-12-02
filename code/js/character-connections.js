(() => {
  'use strict';

  const pairs = [
    {
      id: 'inseparable', cards: ['preset-3', 'preset-4'], title: 'Неразрывная связь',
      alliance: 'ember-weave', rivalry: 'ember-impact', duration: 4250,
      colors: [[.92,.17,.095], [.87,.41,.19]],
    },
    {
      id: 'cursed', cards: ['preset-11', 'preset-12'], title: 'Союз проклятых',
      alliance: 'wing-escort', rivalry: 'wing-clash', duration: 4620,
      colors: [[.70,.29,.27], [.87,.085,.18]],
    },
    {
      id: 'elements', cards: ['preset-5', 'preset-1'], title: 'Столкновение стихий',
      alliance: 'storm-weave', rivalry: 'storm-impact', duration: 4200,
      colors: [[.52,.68,.19], [1,.75,.22]],
    },
    {
      id: 'right-hand', cards: ['preset-4', 'preset-10'], title: 'Возвращение правой руки',
      alliance: 'shackles', rivalry: 'severance', duration: 4750,
      colors: [[.67,.20,.13], [.49,.57,.67]],
    },
  ];

  function eligible(teams) {
    const seats = new Map(teams.flatMap((team, side) => team.map(card => [card.id, side])));
    return pairs.flatMap(pair => {
      const [first, second] = pair.cards.map(id => seats.get(id));
      if (first === undefined || second === undefined) return [];
      const mode = first === second ? 'alliance' : 'rivalry';
      return [{pair, mode, animation: pair[mode]}];
    });
  }

  function create() {
    const activated = new Set();
    const queue = [];
    return {
      enqueue(teams) {
        for (const link of eligible(teams)) {
          if (activated.has(link.pair.id)) continue;
          activated.add(link.pair.id);
          queue.push(link);
        }
        return queue.length > 0;
      },
      reset() {
        activated.clear();
        queue.length = 0;
      },
      restore(teams) {
        // A settled snapshot has already presented the pairs it contains.
        for (const {pair} of eligible(teams)) activated.add(pair.id);
      },
      async play(scene, signal) {
        const batch = queue.splice(0);
        if (!batch.length || signal.aborted) return;
        const audio = window.BobrsAudio;
        const cueId = link => 'connection-'+link.pair.id+'-'+link.mode;
        audio?.prime(batch.map(cueId));
        const renderer = window.createConnectionRenderer(scene);
        if (!renderer) return;
        const animate = window.chronosRebirth.cinema.clock(signal);
        try {
          for (const link of batch) {
            if (signal.aborted || !renderer.prepare(link)) break;
            const voice = audio?.hold('connection',null,signal);
            audio?.cue(cueId(link),'connection',signal);
            try {
              await animate(link.pair.duration, (elapsed, progress) => renderer.draw(elapsed, progress));
            } finally { voice?.release(); }
          }
        } finally {
          renderer.dispose();
        }
      },
    };
  }

  if (typeof module !== 'undefined') module.exports = {pairs, eligible, create};
  else window.characterConnections = {create};
})();
