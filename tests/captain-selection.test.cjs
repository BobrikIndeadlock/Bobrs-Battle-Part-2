const assert = require('node:assert/strict');
const test = require('node:test');

globalThis.window = globalThis;
globalThis.document = {
  querySelectorAll: () => [],
  querySelector: () => null,
  getElementById: () => null,
  dispatchEvent: () => {},
};
require('../src/code/js/balanced-draft.js');
require('../src/code/js/captain-selection.js');

const balance = globalThis.BobrsBalance;
const selection = globalThis.BobrsCaptainSelection;

test('any two distinct existing characters can lead while all 12 participants and 70 points stay in play', () => {
  const choices = selection.candidates;
  assert.equal(choices.length, 12);
  assert.equal(new Set(choices.map(choice => choice.key)).size, 12);
  assert.equal(selection.apply(['preset-4', 'preset-11']), true);
  assert.deepEqual(balance.captains.map(captain => captain.name), ['Аптека', 'Макарыч']);
  assert.equal(balance.sum(balance.players), 64);
  assert.equal(balance.players.length, 10);
  assert.equal(selection.apply(['preset-4', 'preset-4']), false);
  assert.equal(selection.apply(['preset-4', 'unknown']), false);
  assert.deepEqual(selection.current(), ['preset-4', 'preset-11']);
});

test('all captain selections have ten draftable cards and a feasible close finish', () => {
  const keys = selection.candidates.map(choice => choice.key);
  for (const left of keys) {
    for (const right of keys.filter(key => key !== left)) {
      assert.equal(selection.apply([left, right]), true);
      const pool = balance.draftPool();
      assert.equal(pool.length, 10);
      assert.equal(new Set(pool.map(card => card.id)).size, 10);
      assert.equal(pool.some(card => card.id === left || card.id === right), false);
      assert.equal(balance.sum(pool) + balance.sum(balance.captains), 70);
      assert.equal(balance.canFinish(pool, [[], []]), true);
      for (const replacement of pool.filter(card => ['captain-0', 'preset-2', 'preset-9'].includes(card.id))) {
        assert.ok(balance.permits(pool, [[], []], 0, replacement.id));
      }
    }
  }
});
