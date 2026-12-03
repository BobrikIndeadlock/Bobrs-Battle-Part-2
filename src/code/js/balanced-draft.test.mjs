import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('./balanced-draft.js', import.meta.url), 'utf8');

function rules() {
  const context = {};
  context.window = context;
  vm.runInNewContext(source, context);
  return context.BobrsBalance;
}

test('captain points contribute to the displayed team score', () => {
  const balance = rules();
  const pavel = balance.players.find(card => card.id === 'preset-5');
  assert.equal(balance.teamScore([pavel], 0), 10);
  assert.equal(balance.targetRange(balance.players, [[], []]).minimum, 38);
  assert.equal(balance.targetRange(balance.players, [[], []]).maximum, 38);
});

test('selected player captain leaves the draft pool and original captain takes the open seat', () => {
  const balance = rules();
  const grit = balance.players.find(card => card.id === 'preset-3');
  balance.captains.splice(0, 2, balance.originalCaptains[0], grit);
  const pool = balance.draftPool();
  assert.equal(pool.length, 10);
  assert.equal(pool.some(card => card.id === grit.id), false);
  assert.equal(pool.some(card => card.id === 'captain-1'), true);
  assert.equal(pool.some(card => card.id === 'captain-0'), false);
});

test('a 9-point captain can draft 33 against a 5-point captain drafting 37', () => {
  const balance = rules();
  balance.captains.splice(0, 2, { cost: 9 }, { cost: 5 });
  const left = [0, 2, 3, 4, 9].map(index => balance.players[index]);
  const right = balance.players.filter(card => !left.includes(card));
  assert.equal(balance.sum(left), 33);
  assert.equal(balance.sum(right), 37);
  assert.equal(balance.canFinish([], [left, right]), true);
  assert.equal(balance.teamScore(left, 0), 42);
  assert.equal(balance.teamScore(right, 1), 42);
});

test('equal player points do not hide a four-point captain advantage', () => {
  const balance = rules();
  balance.captains.splice(0, 2, { cost: 9 }, { cost: 5 });
  const left = [0, 2, 3, 4, 7].map(index => balance.players[index]);
  const right = balance.players.filter(card => !left.includes(card));
  assert.equal(balance.sum(left), 35);
  assert.equal(balance.sum(right), 35);
  assert.equal(balance.canFinish([], [left, right]), false);
});

test('draft forecast includes the captain and predicts balanced final totals', () => {
  const context = {};
  context.window = context;
  vm.runInNewContext(source, context);
  vm.runInNewContext(readFileSync(new URL('./balance-forecast.js', import.meta.url), 'utf8'), context);
  const balance = context.BobrsBalance;
  balance.captains.splice(0, 2, { cost: 9 }, { cost: 5 });
  const forecast = context.BobrsBalanceForecast.createCache(balance).get(balance.players, [[], []], 0);
  const pharmacy = forecast.records.get('preset-4');
  assert.equal(pharmacy.current, 9);
  assert.equal(pharmacy.projected, 18);
  assert.deepEqual(Array.from(pharmacy.totals), [42]);
});
