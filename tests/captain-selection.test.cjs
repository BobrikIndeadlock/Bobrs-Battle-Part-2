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

test('any two distinct existing characters can lead while the 70-point draft stays intact', () => {
  const choices = selection.candidates;
  assert.equal(choices.length, 12);
  assert.equal(new Set(choices.map(choice => choice.key)).size, 12);
  assert.equal(selection.apply(['preset-4', 'preset-11']), true);
  assert.deepEqual(balance.captains.map(captain => captain.name), ['Аптека', 'Макарыч']);
  assert.equal(balance.sum(balance.players), 70);
  assert.equal(balance.players.length, 10);
  assert.equal(selection.apply(['preset-4', 'preset-4']), false);
  assert.equal(selection.apply(['preset-4', 'unknown']), false);
  assert.deepEqual(selection.current(), ['preset-4', 'preset-11']);
});
