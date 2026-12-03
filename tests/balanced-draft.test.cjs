const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/code/js/balanced-draft.js');

const { players, captains, permits, canFinish, sum, teamScore, targetRange } = globalThis.BobrsBalance;
const wanted = {Аптека:9, Грит:9, Макарыч:7, Мишаня:5, Дрипс:6, Павел:7, Ануар:8, Артемон:8, Стасик:5, Митя:6};
const full = (1 << players.length) - 1;
const cards = mask => players.filter((_, index) => mask & (1 << index));

test('ten unique cards, an exact 70 points and the new captains', () => {
  assert.deepEqual(Object.fromEntries(players.map(card => [card.name, card.cost])), wanted);
  assert.equal(new Set(players.map(card => card.id)).size, 10);
  assert.equal(sum(players), 70);
  assert.deepEqual(captains.map(card => card.name), ['Сережа', 'Данечек']);
  assert.deepEqual(captains.map(card => card.cost), [3, 3]);
});

test('exhaustive alternating draft, checked against independent complete partitions', () => {
  const validLeft = [];
  for (let mask = 0; mask <= full; mask++) {
    if (cards(mask).length === 5 && sum(cards(mask)) + captains[0].cost ===
        targetRange(players, [[], []]).minimum) validLeft.push(mask);
  }

  const visited = new Map();
  const finishes = new Set();
  let picksChecked = 0;
  let blocked = 0;
  let reopened = false;
  const counts = {};
  const names = new Map(players.map((card, index) => [card.name, 1 << index]));
  const duo = names.get('Грит') | names.get('Аптека');

  function walk(left, right) {
    const key = left | (right << players.length);
    if (visited.has(key)) return visited.get(key);
    const teams = [cards(left), cards(right)];
    const deck = cards(full ^ (left | right));
    const side = (teams[0].length + teams[1].length) % 2;
    assert.equal(canFinish(deck, teams), true);
    if (!deck.length) {
      assert.deepEqual(teams.map(team => team.length), [5, 5]);
      assert.equal(new Set(teams.flat()).size, 10);
      assert.equal(teamScore(teams[0], 0), teamScore(teams[1], 1));
      finishes.add(left);
      visited.set(key, 1);
      return 1;
    }
    let paths = 0;
    for (const candidate of deck) {
      const mask = names.get(candidate.name);
      const nextLeft = side === 0 ? left | mask : left;
      const nextRight = side === 1 ? right | mask : right;
      const legal = permits(deck, teams, side, candidate.id);
      const oracle = validLeft.some(final => (final & nextLeft) === nextLeft && !(final & nextRight));
      assert.equal(legal, oracle);
      picksChecked++;
      if (!legal) {
        blocked++;
        continue;
      }
      const nextDeck = deck.filter(card => card !== candidate);
      const nextTeams = [cards(nextLeft), cards(nextRight)];
      if (!reopened && nextDeck.some(card => !permits(deck, teams, side, card.id) &&
          permits(nextDeck, nextTeams, 1 - side, card.id))) reopened = true;
      paths += walk(nextLeft, nextRight);
    }
    assert.ok(paths > 0, 'Any reachable intermediate position must have a valid continuation');
    visited.set(key, paths);
    return paths;
  }

  const sequences = walk(0, 0);
  assert.equal(finishes.size, validLeft.length);
  assert.ok(finishes.size > 0 && blocked > 0 && reopened);
  assert.ok(validLeft.some(mask => (mask & duo) === duo));
  assert.ok(validLeft.some(mask => !(mask & duo)));
  const example = ['Грит','Аптека','Макарыч','Мишаня','Стасик'].reduce((mask, name) => mask | names.get(name), 0);
  assert.equal(sum(cards(example)), 35);
  assert.ok(finishes.has(example));
  assert.ok(finishes.has(full ^ example));
  for (const mask of finishes) {
    const score = sum(cards(mask));
    counts[score] = (counts[score] || 0) + 1;
  }
  assert.equal(sequences, finishes.size * 120 ** 2);
  assert.equal(permits(players, [[], []], 0, 'unknown-id'), false);
  assert.equal(permits(players.slice(1), [[players[0]], []], 1, players[0].id), false);
  console.log({ sequences, states: visited.size, picksChecked, blocked, partitions: counts });
});
