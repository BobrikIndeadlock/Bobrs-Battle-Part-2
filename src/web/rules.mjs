import '../code/js/deadlock-lineup.js';
import { order, heroNames, players } from './draft-data.mjs';

const costs = new Map(players.map(player => [player.id, player.cost]));

export function validTeams(teams) {
  const balance = globalThis.BobrsBalance;
  const captainCosts = balance?.captains.map(captain => captain.cost) ?? [3, 3];
  const pool = balance?.draftPool() ?? players.filter(player => player.id.startsWith('preset-'));
  const allowed = new Set(pool.map(player => player.id));
  const total = pool.reduce((sum, player) => sum + player.cost, 0) + captainCosts[0] + captainCosts[1];
  return Array.isArray(teams) && teams.length === 2 &&
    teams.every(team => {
      if (!Array.isArray(team) || team.length !== 5 || !team.every(id => allowed.has(id))) return false;
      return true;
    }) &&
    new Set(teams.flat()).size === 10 &&
    teams.every((team, side) => {
      const score = team.reduce((sum, id) => sum + costs.get(id), captainCosts[side]);
      return score >= Math.floor(total / 2) && score <= Math.ceil(total / 2);
    });
}

export function matchCampaignRosters(teams, draftTeams) {
  // Old clients omit the redundant wire roster. The first draft snapshot still carries it.
  return Array.isArray(teams) && (teams.length === 0 || (
    teams.length === draftTeams.length && teams.every((team, side) =>
      Array.isArray(team) && team.length === draftTeams[side].length &&
      team.every((id, slot) => id === draftTeams[side][slot]))
  ));
}

export const newDraft = (rev = 0) => ({
  rev, coin: null, started: false, moves: [], lineups: [null, null], ended: false,
});

export function validDraft(value) {
  return value && Number.isSafeInteger(value.rev) && value.rev >= 0 &&
    [null, 'heads', 'tails'].includes(value.coin) && typeof value.started === 'boolean' &&
    (!value.started || value.coin !== null) && Array.isArray(value.moves) &&
    (value.started || !value.moves.length) && value.moves.length <= order.length &&
    value.moves.length <= value.rev && new Set(value.moves).size === value.moves.length &&
    value.moves.every(id => Number.isInteger(id) && id >= 0 && id < heroNames.length) &&
    Array.isArray(value.lineups) && value.lineups.length === 2 &&
    Array.from(value.lineups).every((lineup,side) => lineup === null ||
      (value.moves.length === order.length && BobrsDeadlockLineup.valid(lineup, pickedIds(value,side)))) &&
    typeof value.ended === 'boolean' && (!value.ended || value.lineups.every(Boolean));
}

export function moveAt(draft, index) {
  const [type, place] = order[index];
  const first = draft.coin === 'heads' ? 1 : 0;
  return { type, place, side: place === 0 ? first : 1 - first, id: draft.moves[index] };
}

function pickedIds(draft, side) {
  return draft.moves.flatMap((id, index) => {
    const move = moveAt(draft, index);
    return move.side === side && move.type === 'pick' ? [id] : [];
  });
}

export function settleDeadlock(draft, rev = draft.rev + 1) {
  return draft.lineups.every(Boolean) && !draft.ended ? {...draft, rev, ended: true} : null;
}

export function permits(draft, side, kind) {
  if (!draft || ![0, 1].includes(side)) return false;
  if (kind === 'flip') return side === 0 && draft.coin === null;
  if (kind === 'start') return side === 0 && draft.coin !== null && !draft.started;
  if (kind === 'reset') return side === 0 && draft.moves.length === order.length &&
    (!draft.lineups.every(Boolean) || draft.ended);
  if (kind === 'lineup') return draft.moves.length === order.length && draft.lineups[side] === null;
  return kind === 'move' && draft.started && draft.moves.length < order.length &&
    moveAt(draft, draft.moves.length).side === side;
}

export function applyAction(draft, side, action, toss) {
  if (action?.rev !== draft.rev || !permits(draft, side, action.kind)) return null;
  const rev = draft.rev + 1;
  if (action.kind === 'flip') return { ...draft, rev, coin: toss() };
  if (action.kind === 'start') return { ...draft, rev, started: true };
  if (action.kind === 'reset') return newDraft(rev);
  const { hero } = action;
  if (action.kind === 'lineup') {
    if (!BobrsDeadlockLineup.valid(hero, pickedIds(draft, side))) return null;
    const lineups = draft.lineups.map((lineup,index) => index === side ? [...hero] : lineup);
    return {...draft, lineups, rev};
  }
  if (!Number.isInteger(hero) || hero < 0 || hero >= heroNames.length || draft.moves.includes(hero)) return null;
  return { ...draft, rev, moves: [...draft.moves, hero] };
}
