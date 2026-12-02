(() => {
  'use strict';

  const captains = [{"name":"Сережа","genitive":"Сережи","image":"media/cards/serezha.png"},{"name":"Данечек","genitive":"Данечка","image":"media/cards/danechek.png"}];
  const players = [{"id":"preset-4","name":"Аптека","cost":9,"image":"media/cards/IMG_9850.jpeg"},{"id":"preset-3","name":"Грит","cost":9,"image":"media/cards/grit.png"},{"id":"preset-11","name":"Макарыч","cost":7,"image":"media/cards/IMG_9853.jpeg"},{"id":"preset-1","name":"Мишаня","cost":5,"image":"media/cards/mishanya.png"},{"id":"preset-8","name":"Дрипс","cost":6,"image":"media/cards/dripsik.png"},{"id":"preset-5","name":"Павел","cost":7,"image":"media/cards/pavel.png"},{"id":"preset-9","name":"Ануар","cost":8,"image":"media/cards/IMG_9851.jpeg"},{"id":"preset-12","name":"Артемон","cost":8,"image":"media/cards/IMG_9854.jpeg"},{"id":"preset-2","name":"Стасик","cost":5,"image":"media/cards/stasik.png"},{"id":"preset-10","name":"Митя","cost":6,"image":"media/cards/IMG_9852.jpeg"}];
  for (const item of [...captains, ...players]) Object.freeze(item);

  const target = 35;
  const teamSize = 5;
  const sum = cards => cards.reduce((total, card) => total + card.cost, 0);

  function canFinish(deck, teams) {
    const leftSlots = teamSize - teams[0].length;
    const rightSlots = teamSize - teams[1].length;
    if (leftSlots < 0 || rightSlots < 0 || leftSlots + rightSlots !== deck.length) return false;

    const fullTotal = sum(teams[0]) + sum(teams[1]) + sum(deck);
    const minimum = Math.max(target - 1, fullTotal - (target + 1));
    const maximum = Math.min(target + 1, fullTotal - (target - 1));

    // A subset of the exact remaining size goes left. Its complement goes right.
    function search(index, slots, score) {
      if (!slots) return score >= minimum && score <= maximum;
      if (deck.length - index < slots || score > maximum) return false;
      return search(index + 1, slots - 1, score + deck[index].cost) ||
        search(index + 1, slots, score);
    }

    return search(0, leftSlots, sum(teams[0]));
  }

  function permits(deck, teams, side, id) {
    if (side !== 0 && side !== 1 || teams[side].length >= teamSize) return false;
    const candidate = deck.find(card => card.id === id);
    if (!candidate) return false;
    const next = teams.map((team, index) => index === side ? [...team, candidate] : team);
    return canFinish(deck.filter(card => card !== candidate), next);
  }

  globalThis.BobrsBalance = Object.freeze({
    captains: Object.freeze(captains), players: Object.freeze(players), target, teamSize, sum, canFinish, permits,
  });
})();
