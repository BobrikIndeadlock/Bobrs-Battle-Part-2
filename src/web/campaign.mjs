import { openRoom, roomToken } from './room.mjs';
import { applyAction, matchCampaignRosters, newDraft, permits as permitsDeadlock, settleDeadlock, validDraft, validTeams } from './rules.mjs';
import { players } from './draft-data.mjs';

const $ = id => document.getElementById(id);
const first = window.BobrsCampaignView;
const second = window.DeadlockRoomView;
const playerIds = new Set(players.map(player => player.id));
const phases = ['idle', 'choose', 'done'];
const actions = ['summon', 'choose', 'restart'];
const balance = window.BobrsBalance;
const byId = new Map(players.map(card => [card.id, card]));
const roomPattern = /^[a-f0-9]{32}$/;

function ids(value, max) {
  return Array.isArray(value) && value.length <= max &&
    value.every(id => playerIds.has(id)) && new Set(value).size === value.length;
}

function validFirst(state) {
  if (!state || !phases.includes(state.phase) || !Number.isInteger(state.turn) ||
      state.turn < 0 || state.turn > 10 || state.captain !== state.turn % 2 ||
      !Array.isArray(state.teams) || state.teams.length !== 2 ||
      !state.teams.every((team, side) => ids(team, 5) &&
        team.length === Math.floor((state.turn + 1 - side) / 2)) ||
      !ids(state.deck, 10) || !ids([...state.deck, ...state.teams.flat()], 10) ||
      !ids(state.legal, 10)) return false;
  if (state.phase === 'idle') return !state.turn && !state.deck.length && !state.legal.length;
  if (state.deck.length + state.turn !== 10 || (state.phase === 'done') !== !state.deck.length) return false;
  const expected = new Set(balance.draftPool().map(card => card.id));
  if ([...state.deck, ...state.teams.flat()].some(id => !expected.has(id))) return false;
  const deck = state.deck.map(id => byId.get(id));
  const teams = state.teams.map(team => team.map(id => byId.get(id)));
  if (!balance.canFinish(deck, teams)) return false;
  const legal = state.phase === 'choose' ?
    deck.filter(card => balance.permits(deck, teams, state.captain, card.id)).map(card => card.id) : [];
  return legal.length === state.legal.length && legal.every((id, index) => id === state.legal[index]);
}

function valid(state) {
  if (!state || !Number.isSafeInteger(state.rev) || state.rev < 0 || !validFirst(state.first)) return false;
  if (state.second) {
    return state.first.phase === 'done' && validTeams(state.first.teams) && !state.event && validDraft(state.second);
  }
  if (!state.event) return state.event === null;
  const { kind, id } = state.event;
  return actions.includes(kind) && permits({...state, event:null}, state.first.captain, kind, id) &&
    (kind === 'choose' ? playerIds.has(id) : id === undefined);
}

function permits(state, side, kind, id) {
  if (!state || state.event) return false;
  if (state.second) return permitsDeadlock(state.second, side, kind);
  const draft = state.first;
  if (kind === 'summon') return side === 0 && draft.phase === 'idle';
  if (kind === 'enter' || kind === 'restart') return side === 0 && draft.phase === 'done';
  const legal = kind === 'choose' && draft.phase === 'choose' ? draft.legal : [];
  return side === draft.captain && (id === undefined ? legal.length > 0 : legal.includes(id));
}

function apply(state, side, action, toss) {
  if (action?.rev !== state.rev || !permits(state, side, action.kind, action.hero)) return null;
  if (action.kind === 'choose' && !playerIds.has(action.hero)) return null;
  const rev = state.rev + 1;
  if (state.second) {
    const next = applyAction({ ...state.second, rev: state.rev }, side, action, toss);
    return next ? { ...state, rev, second: next } : null;
  }
  if (action.kind === 'enter') return { ...state, rev, second: newDraft(rev) };
  return { ...state, rev, event: { kind: action.kind, id: action.hero } };
}

function whenClassClears(element, className) {
  if (!element.classList.contains(className)) return Promise.resolve();
  return new Promise(resolve => {
    const observer = new MutationObserver(() => {
      if (!element.classList.contains(className)) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(element, { attributes: true, attributeFilter: ['class'] });
  });
}

async function enterArena(reconnecting) {
  const stage = $('intro-stage');
  if (stage) {
    const entered = new Promise(resolve => stage.addEventListener('intro:complete', resolve, {once: true}));
    if (reconnecting && !$('intro-gate').disabled) $('intro-gate').click();
    await entered;
  }
  await whenClassClears($('hall92'), 'active');
}

function campaignGame() {
  let send;
  let allowed;
  let seat;
  let deadlockOpen = false;
  const same = snapshot => JSON.stringify(first.snapshot()) === JSON.stringify(snapshot);
  const view = {
    open(_, submit, maySend, side) {
      send = submit;
      allowed = maySend;
      seat = side;
      $('campaignMenu').hidden = true;
      $('randomTeams').hidden = true;
      $('randomTeams').disabled = true;
      first.connect(send);
      $('goDeadlock').addEventListener('click', event => {
        event.stopImmediatePropagation();
        send('enter');
      }, {capture: true});
      view.refresh();
    },
    refresh() {
      if (deadlockOpen) {
        second.refresh();
        return;
      }
      $('book').inert = !allowed('summon');
      $('grid').inert = !allowed('choose');
      $('randomPlayer').disabled = !allowed('choose');
      $('goDeadlock').inert = !allowed('enter');
      $('restart').inert = !allowed('restart');
    },
    async paint(previous, next, options) {
      if (!deadlockOpen) {
        await enterArena(!previous && next.first.phase !== 'idle');
        if (!same(next.first)) await first.restore(next.first);
        if (next.event) await first.play(next.event);
        if (!next.second) return;
        window.BobrsUltimateVS.leave();
        second.open(options.rosters, send, allowed, seat);
        deadlockOpen = true;
      }
      await second.paint(previous?.second, next.second, options);
    },
  };
  return {
    view,
    waitForPeer: true,
    initial: () => ({ rev: 0, first: first.snapshot(), event: null, second: null }),
    valid,
    rosterIds: state => state.first.teams,
    validTeams: (teams, state) => matchCampaignRosters(teams, state.first.teams),
    permits,
    apply,
    settle(state) {
      if (state.event) return {...state, rev: state.rev + 1, first: first.snapshot(), event: null};
      if (!state.second) return null;
      const next = settleDeadlock(state.second, state.rev + 1);
      return next && {...state, rev: next.rev, second: next};
    },
  };
}

function join(side, room, offer) {
  openRoom({ side, room, offer, game: campaignGame(), invitationKey: 'hospital' });
}

const invite = new URLSearchParams(location.hash.slice(1)).get('hospital');
if (invite !== null) {
  $('campaignCreate').hidden = true;
  $('roomBar').hidden = false;
  try {
    if (!roomPattern.test(invite)) throw new Error('Ссылка комнаты повреждена.');
    $('book').inert = true;
    join(1, invite, new URLSearchParams(location.hash.slice(1)).get('offer'));
  } catch (error) {
    $('roomStatus').textContent = error.message;
  }
} else {
  const button = $('campaignCreate');
  const update = () => {
    button.hidden = window.BobrsNewDraft.phase() !== 'idle' || !window.BobrsCaptainSelection?.ready();
  };
  new MutationObserver(update).observe($('book'), { attributes: true, attributeFilter: ['disabled'] });
  document.addEventListener('captains:chosen', update);
  update();
  button.onclick = () => {
    if (window.BobrsNewDraft.phase() !== 'idle' || !window.BobrsCaptainSelection?.ready()) return;
    try {
      join(0, roomToken());
    } catch (error) {
      $('campaignNotice').textContent = error.message;
    }
  };
}
