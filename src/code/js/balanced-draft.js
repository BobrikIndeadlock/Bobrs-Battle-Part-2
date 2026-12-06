(() => {
  'use strict';

  const captains = [{"id":"captain-0","name":"Влад","genitive":"Влада","image":"media/cards/vlad.png","cost":3},{"id":"captain-1","name":"Данечек","genitive":"Данечка","image":"media/cards/danechek.png","cost":3}];
  const players = [{"id":"preset-4","name":"Аптека","cost":9,"image":"media/cards/IMG_9850.jpeg"},{"id":"preset-3","name":"Грит","cost":9,"image":"media/cards/grit.png"},{"id":"preset-11","name":"Макарыч","cost":7,"image":"media/cards/IMG_9853.jpeg"},{"id":"preset-1","name":"Мишаня","cost":5,"image":"media/cards/mishanya.png"},{"id":"preset-8","name":"Дрипс","cost":6,"image":"media/cards/dripsik.png"},{"id":"preset-5","name":"Павел","cost":7,"image":"media/cards/pavel.png"},{"id":"preset-9","name":"Денис","cost":2,"image":"media/cards/denis.png"},{"id":"preset-12","name":"Артемон","cost":8,"image":"media/cards/IMG_9854.jpeg"},{"id":"preset-2","name":"Минай","cost":5,"image":"media/cards/minay.png"},{"id":"preset-10","name":"Митя","cost":6,"image":"media/cards/IMG_9852.jpeg"}];
  for (const item of [...captains, ...players]) Object.freeze(item);
  const originalCaptains = [...captains];

  const teamSize = 5;
  const draftPool = () => {
    const chosen = new Set(captains.map(captain => captain.id).filter(Boolean));
    return [...players.filter(player => !chosen.has(player.id)),
      ...originalCaptains.filter(captain => !chosen.has(captain.id))];
  };
  const sum = cards => cards.reduce((total, card) => total + card.cost, 0);
  const teamScore = (cards, side) => sum(cards) + captains[side].cost;
  function targetRange(deck, teams) {
    const total = sum(deck) + teamScore(teams[0], 0) + teamScore(teams[1], 1);
    // A one-point deviation from each side of the midpoint preserves close drafts.
    return { minimum: Math.floor(total / 2) - 1, maximum: Math.ceil(total / 2) + 1 };
  }

  function draftResult(teams) {
    const scores = teams.map(teamScore);
    const difference = scores[0] - scores[1];
    return { scores, margin: Math.abs(difference), leader: difference ? Number(difference < 0) : null };
  }

  function canFinish(deck, teams) {
    const leftSlots = teamSize - teams[0].length;
    const rightSlots = teamSize - teams[1].length;
    if (leftSlots < 0 || rightSlots < 0 || leftSlots + rightSlots !== deck.length) return false;

    const { minimum, maximum } = targetRange(deck, teams);

    // A subset of the exact remaining size goes left. Its complement goes right.
    function search(index, slots, score) {
      if (!slots) return score >= minimum && score <= maximum;
      if (deck.length - index < slots || score > maximum) return false;
      return search(index + 1, slots - 1, score + deck[index].cost) ||
        search(index + 1, slots, score);
    }

    return search(0, leftSlots, teamScore(teams[0], 0));
  }

  function permits(deck, teams, side, id) {
    if (side !== 0 && side !== 1 || teams[side].length >= teamSize) return false;
    const candidate = deck.find(card => card.id === id);
    if (!candidate) return false;
    const next = teams.map((team, index) => index === side ? [...team, candidate] : team);
    return canFinish(deck.filter(card => card !== candidate), next);
  }

  globalThis.BobrsBalance = Object.freeze({
    captains, players: Object.freeze(players), originalCaptains: Object.freeze(originalCaptains), draftPool,
    teamSize, sum, teamScore, draftResult, targetRange, canFinish, permits,
  });
})();
