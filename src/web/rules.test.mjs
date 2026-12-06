import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const site = pathToFileURL(resolve(process.env.DEADLOCK_SITE || '_site') + '/');
await import(new URL('code/js/balanced-draft.js', site));
const { order, players } = await import(new URL('online-deadlock/draft-data.mjs', site));
const { applyAction, matchCampaignRosters, moveAt, newDraft, settleDeadlock, validDraft, validTeams } =
  await import(new URL('online-deadlock/rules.mjs', site));

const balance = globalThis.BobrsBalance;
const partitions = pool => Array.from({length: 1 << pool.length}, (_, mask) => [
  pool.filter((_, index) => mask & (1 << index)),
  pool.filter((_, index) => !(mask & (1 << index))),
]).filter(teams => teams[0].length === 5);

test('transferable teams use the same point range and replacements as the first draft', () => {
  const pool = balance.draftPool();
  const ids = pool.map(card => card.id);
  for (const points of [34, 35, 36]) {
    const teams = partitions(pool).find(([left]) => balance.teamScore(left, 0) === points);
    assert.ok(teams);
    assert.equal(validTeams(teams.map(team => team.map(card => card.id))), true);
  }
  const expensiveFirst = [...pool].sort((a, b) => b.cost - a.cost).map(card => card.id);
  assert.equal(validTeams([expensiveFirst.slice(0, 5), expensiveFirst.slice(5)]), false);
  assert.equal(validTeams([ids.slice(0, 5), ids.slice(0, 5)]), false);
  assert.equal(validTeams([['https://elsewhere.example/card'], ids.slice(5)]), false);
  assert.deepEqual(players.filter(card => ['captain-0', 'preset-2', 'preset-9'].includes(card.id))
    .map(card => [card.name, card.cost]), [['Денис', 2], ['Минай', 5], ['Влад', 3]]);
});

test('network roster accepts a player captain only when that card leaves the pool', () => {
  const original = [...balance.captains];
  balance.captains.splice(0, 2, balance.originalCaptains[1], balance.players.find(card => card.id === 'preset-9'));
  try {
    const teams = partitions(balance.draftPool()).find(teams => balance.canFinish([], teams));
    assert.ok(teams);
    const ids = teams.map(team => team.map(card => card.id));
    assert.equal(validTeams(ids), true);
    assert.equal(validTeams([[...ids[0].slice(0, 4), 'preset-9'], ids[1]]), false);
  } finally {
    balance.captains.splice(0, 2, ...original);
  }
});

test('campaign rosters preserve seats and order, including reconnects and older snapshots', () => {
  const ids = players.filter(player => player.id.startsWith('preset-')).map(player => player.id);
  const teams = [ids.slice(0, 5), ids.slice(5)];
  assert.equal(matchCampaignRosters(teams, teams), true);
  assert.equal(matchCampaignRosters([[], []], teams), false);
  assert.equal(matchCampaignRosters(teams.slice().reverse(), teams), false);
  assert.equal(matchCampaignRosters([teams[0].slice().reverse(), teams[1]], teams), false);
  assert.equal(matchCampaignRosters([], teams), true);
  assert.equal(matchCampaignRosters([[], []], [[], []]), true);
});

for (const coin of ['heads', 'tails']) {
  test(coin + ' preserves all 18 turns and rejects duplicates and wrong seats', () => {
    const toss = () => coin;
    let draft = newDraft();
    assert.equal(applyAction(draft, 1, { kind: 'flip', rev: 0 }, toss), null);
    draft = applyAction(draft, 0, { kind: 'flip', rev: 0 }, toss);
    assert.equal(draft.coin, coin);
    assert.equal(applyAction(draft, 0, { kind: 'flip', rev: 0 }, toss), null);
    draft = applyAction(draft, 0, { kind: 'start', rev: 1 }, toss);
    const counts = [{ ban: 0, pick: 0 }, { ban: 0, pick: 0 }];

    const expectedPlaces = [0,1,1,0,0,1,1,0,0,1,0,1,1,0,0,1,0,1];
    const banAt = [0, 1, 2, 3, 9, 10];
    assert.deepEqual(order, expectedPlaces.map((place, index) => [banAt.includes(index) ? 'ban' : 'pick', place]));

    for (let hero = 0; hero < order.length; hero++) {
      const move = moveAt(draft, hero);
      counts[move.side][move.type]++;
      const action = { kind: 'move', rev: draft.rev, hero };
      assert.equal(applyAction(draft, 1 - move.side, action, toss), null);
      assert.equal(applyAction(draft, move.side, { ...action, hero: -1 }, toss), null);
      if (hero > 0) assert.equal(applyAction(draft, move.side, { ...action, hero: 0 }, toss), null);
      draft = applyAction(draft, move.side, action, toss);
      assert.equal(applyAction(draft, move.side, action, toss), null);
      assert.equal(validDraft(draft), true);
    }
    assert.deepEqual(counts, [{ ban: 3, pick: 6 }, { ban: 3, pick: 6 }]);
    assert.equal(validDraft({ ...draft, moves: [...draft.moves, 19] }), false);
    assert.equal(applyAction(draft, 1, {kind: 'reset', rev: draft.rev}, toss), null);
    assert.deepEqual(applyAction(draft, 0, {kind: 'reset', rev: draft.rev}, toss), newDraft(draft.rev + 1));
  });
}

test('seat-owned assignments require complete bijections and settle the finale once', () => {
  const toss = () => 'heads';
  let draft = newDraft();
  const act = (side, kind, hero, rev = draft.rev) => applyAction(draft, side, {kind, hero, rev}, toss);
  assert.equal(act(0, 'lineup', [1,2,3,4,5,6]), null);
  draft = act(0, 'flip');
  draft = act(0, 'start');
  for (let i=0; i<order.length; i++) draft = act(moveAt(draft, i).side, 'move', i);
  const picks = [0,1].map(side => draft.moves.filter((id,index) => {
    const move = moveAt(draft,index);
    return move.side === side && move.type === 'pick';
  }));
  assert.equal(act(0, 'lineup', picks[1]), null);
  assert.equal(act(1, 'lineup', picks[1].slice(0,5)), null);
  assert.equal(act(1, 'lineup', [...picks[1].slice(0,5), picks[1][0]]), null);
  assert.equal(act(1, 'lineup', picks[1], draft.rev-1), null);
  draft = act(0, 'lineup', picks[0].slice().reverse());
  assert.equal(validDraft(draft), true);
  assert.equal(act(0, 'lineup', picks[0]), null);
  assert.equal(settleDeadlock(draft), null);
  draft = act(1, 'lineup', picks[1]);
  assert.equal(act(0, 'reset'), null);
  const final = settleDeadlock(draft);
  assert.equal(validDraft(final), true);
  assert.deepEqual(final.lineups, [picks[0].slice().reverse(), picks[1]]);
  assert.equal(settleDeadlock(final), null);
  assert.equal(validDraft({...final,lineups:[null,final.lineups[1]]}), false);
  assert.deepEqual(applyAction(final, 0, {kind:'reset',rev:final.rev}, toss), newDraft(final.rev+1));
});
