(() => {
  'use strict';

  function explanation(deck, teams, side, candidate, rules) {
    const next = teams.map((team, index) => index === side ? [...team, candidate] : team);
    const costs = deck.filter(card => card !== candidate).map(card => card.cost).sort((a,b) => a-b);
    const { minimum, maximum } = rules.targetRange(deck.filter(card => card !== candidate), next);
    for (const [index, team] of next.entries()) {
      const seats = rules.teamSize - team.length;
      const score = rules.teamScore(team, index);
      const cheapest = costs.slice(0, seats).reduce((a,b) => a+b, 0);
      const dearest = costs.slice(costs.length - seats).reduce((a,b) => a+b, 0);
      const captain = rules.captains[index].genitive;
      if (score + cheapest > maximum)
        return 'После такого выбора команда ' + captain + ' наберёт больше ' + maximum +
          ' даже с самыми дешёвыми оставшимися картами.';
      if (score + dearest < minimum)
        return 'После такого выбора команда ' + captain + ' не наберёт ' + minimum +
          ' даже с самыми дорогими оставшимися картами.';
    }
    return 'После такого выбора из оставшихся карт невозможно собрать две команды с допустимым итоговым балансом.';
  }

  function build(deck, teams, side, rules) {
    const legal = deck.filter(card => rules.permits(deck, teams, side, card.id));
    const totals = new Map(legal.map(card => [card.id, new Set()]));
    const assigned = [[], []];
    const slots = teams.map(team => rules.teamSize - team.length);

    // Every legal completion assigns the remaining cards into two exact-sized
    // teams. Each card assigned to the acting side can be its next pick.
    function distribute(index) {
      if (index === deck.length) {
        const final = teams.map((team, i) => [...team, ...assigned[i]]);
        if (rules.canFinish([], final)) {
          const points = rules.teamScore(final[side], side);
          for (const card of assigned[side]) totals.get(card.id)?.add(points);
        }
        return;
      }
      for (let i=0; i<2; i++) {
        if (assigned[i].length >= slots[i]) continue;
        assigned[i].push(deck[index]);
        distribute(index+1);
        assigned[i].pop();
      }
    }

    if (legal.length) distribute(0);
    const current = rules.teamScore(teams[side], side);
    const records = new Map(deck.map(card => {
      const outcomes = totals.get(card.id);
      return [card.id, {
        name: card.name, current, cost: card.cost, projected: current+card.cost,
        seats: slots[side]-1, allowed: !!outcomes,
        totals: outcomes ? [...outcomes].sort((a,b) => a-b) : [],
        reason: outcomes ? '' : explanation(deck, teams, side, card, rules),
      }];
    }));
    return {side, legal: new Set(legal.map(card => card.id)), records};
  }

  function createCache(rules) {
    let saved;
    return {
      get(deck, teams, side) {
        // Draft mutations replace the available array; restores replace both.
        if (saved?.deck === deck && saved.teams === teams && saved.side === side) return saved.model;
        const model = build(deck, teams, side, rules);
        saved = {deck, teams, side, model};
        return model;
      },
      reset() { saved = undefined; },
    };
  }

  function format(totals) {
    const first = totals[0], last = totals.at(-1);
    if (first === last) return String(first);
    return totals.length === last-first+1 ? first+'–'+last : totals.join(' или ');
  }

  const api = {createCache, format};
  if (typeof module !== 'undefined') module.exports = api;
  else window.BobrsBalanceForecast = api;
})();
