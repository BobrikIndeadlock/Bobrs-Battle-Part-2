const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../src/code/js/balanced-draft.js');
const {createCache, format} = require('../src/code/js/balance-forecast.js');

const rules = globalThis.BobrsBalance;
const {players} = rules;
const all = (1 << players.length) - 1;
const cards = mask => players.filter((_, index) => mask & (1 << index));
const completions = [];
for (let mask = 0; mask <= all; mask++) {
  const members = cards(mask);
  const score = members.reduce((sum, card) => sum + card.cost, 0);
  if (members.length === 5 && [34, 35, 36].includes(score + rules.captains[0].cost))
    completions.push({mask, score});
}

test('forecasts and block explanations match all reachable draft states', () => {
  const cache = createCache(rules);
  const visited = new Set();
  const totals = new Set();
  let evaluated = 0;
  let blocked = 0;

  function visit(left, right, step) {
    const key = left + ':' + right;
    if (visited.has(key)) return;
    visited.add(key);
    const matches = completions.filter(({mask}) => (mask & left) === left && !(mask & right));
    assert.ok(matches.length, key);
    if (step === players.length) {
      totals.add(matches[0].score + rules.captains[0].cost);
      return;
    }

    const remaining = all ^ (left | right);
    const deck = cards(remaining);
    const teams = [cards(left), cards(right)];
    const side = step % 2;
    const model = cache.get(deck, teams, side);
    assert.equal(cache.get(deck, teams, side), model);
    for (const [index, card] of players.entries()) {
      const bit = 1 << index;
      if (!(remaining & bit)) continue;
      const outcomes = [...new Set(matches
        .filter(({mask}) => Boolean(mask & bit) === (side === 0))
        .map(({score}) => side === 0 ? score + rules.captains[0].cost :
          64 - score + rules.captains[1].cost))].sort((a,b) => a-b);
      const record = model.records.get(card.id);
      const current = rules.teamScore(teams[side], side);
      const allowed = outcomes.length > 0;
      assert.deepEqual(record.totals, outcomes, key + '/' + card.id);
      assert.equal(record.allowed, allowed);
      assert.equal(model.legal.has(card.id), allowed);
      assert.equal(record.current, current);
      assert.equal(record.cost, card.cost);
      assert.equal(record.projected, current + card.cost);
      assert.equal(record.seats, 4 - teams[side].length);
      evaluated++;
      if (allowed) {
        assert.equal(record.reason, '');
        visit(side === 0 ? left | bit : left, side === 1 ? right | bit : right, step + 1);
      } else {
        const after = teams.map((team, index) => index === side ? [...team, card] : team);
        const pool = deck.filter(item => item !== card).sort((a,b) => a.cost-b.cost);
        const captain = rules.captains.findIndex(({genitive}) => record.reason.includes(genitive));
        if (captain >= 0) {
          const team = after[captain];
          const slots = 5 - team.length;
          if (record.reason.includes('дешёвыми')) {
            assert.ok(rules.teamScore(team, captain) + rules.sum(pool.slice(0, slots)) > 36);
          } else {
            assert.match(record.reason, /дорогими/);
            assert.ok(rules.teamScore(team, captain) + rules.sum(pool.slice(pool.length-slots)) < 34);
          }
        } else {
          assert.match(record.reason, /невозможно собрать две команды/);
        }
        blocked++;
      }
    }
  }

  visit(0, 0, 0);
  assert.deepEqual([...totals].sort(), [34, 35, 36]);
  assert.ok(visited.size > 0 && evaluated > visited.size);
  assert.ok(blocked > 0);
});

test('formats only attainable totals and drops the previous cache on restart', () => {
  const cache = createCache(rules);
  const teams = [[], []];
  const initial = cache.get(players, teams, 0);
  cache.reset();
  assert.notEqual(cache.get(players, teams, 0), initial);
  assert.equal(format([35]), '35');
  assert.equal(format([34, 35, 36]), '34–36');
  assert.equal(format([34, 36]), '34 или 36');
});
