import { players } from './draft-data.mjs';
import { applyAction, moveAt, newDraft, permits, settleDeadlock, validDraft, validTeams } from './rules.mjs';
import { createGuestLink, createHostLink } from './manual-link.mjs';

const $ = id => document.getElementById(id);
const version = 1;
const idPattern = /^[a-f0-9]{32}$/;
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
  byte.toString(16).padStart(2, '0')).join('');
export const roomToken = token;
const legacyGame = {
  view: window.DeadlockRoomView,
  initial: newDraft,
  valid: validDraft,
  validTeams,
  permits,
  apply: applyAction,
  settle: settleDeadlock,
  waitForPeer: true,
};

function launch() {
  if (!location.hash) return null;
  if (location.hash.length > 100500) throw new Error('Ссылка комнаты повреждена.');
  const query = new URLSearchParams(location.hash.slice(1));
  const teams = query.get('teams');
  const room = query.get('room');
  if (teams !== null && room === null) {
    let roster;
    try { roster = JSON.parse(teams); } catch {}
    const captainParam = query.get('captains');
    if (captainParam !== null) {
      let captains;
      try { captains = JSON.parse(captainParam); } catch {}
      if (!window.BobrsCaptainSelection?.apply(captains)) throw new Error('Выбор капитанов повреждён.');
    }
    if (!validTeams(roster)) throw new Error('Составы не получены. Откройте онлайн-режим из итогов первого драфта.');
    history.replaceState(null, '', location.pathname);
    return { side: 0, room: token(), teams: roster };
  }
  if (teams === null && idPattern.test(room ?? '')) return { side: 1, room, offer: query.get('offer') };
  throw new Error('Ссылка комнаты повреждена.');
}

function seatKey(room) {
  const name = 'bobrs-deadlock-seat:' + room;
  const key = token();
  try {
    const saved = localStorage.getItem(name);
    if (idPattern.test(saved ?? '')) return saved;
    localStorage.setItem(name, key);
  } catch {
    // The current tab can still reconnect when storage is unavailable.
  }
  return key;
}

export function openRoom({ side, room, offer, teams: initialTeams, game = legacyGame, invitationKey = 'room' }) {
  const { view } = game;
  if (typeof RTCPeerConnection !== 'function') {
    throw new Error('Этот браузер не поддерживает WebRTC. Откройте ссылку в современном браузере.');
  }

  const host = side === 0;
  const myKey = host ? null : seatKey(room);
  let guestKey = null;
  let guestAcceptsRosters = false;
  let teams = initialTeams;
  let authority = host ? game.initial() : null;
  let link = null;
  let dialing = null;
  let session = null;
  let connectTimer = 0;
  let lastPacket = 0;
  let blocked = false;
  let opened = false;
  let ready = false;
  let pending = false;
  let latest = null;
  let shown = null;
  let rendering = false;
  let peerRev = -1;

  const leader = () => window.BobrsBalance.captains[0].name;
  const guest = () => window.BobrsBalance.captains[1].name;
  const report = message => {
    const status = (host ? leader() : guest()) + ' · ' + message;
    if ($('roomStatus').textContent !== status) $('roomStatus').textContent = status;
    if ($('lobbyStatus')) $('lobbyStatus').textContent = message;
  };
  const connected = () => ready && link?.open;
  const synced = () => !game.waitForPeer || !host || peerRev === authority.rev;
  const allowed = (kind, hero) => Boolean(connected() && !pending && !rendering && shown?.rev === latest?.rev &&
    synced() && game.permits(shown, side, kind, hero));

  function send(connection, type, data = {}) {
    if (!connection?.open) return false;
    try {
      connection.send({ v: version, type, ...data });
      return true;
    } catch {
      connection.close();
      return false;
    }
  }

  function refresh() {
    if (opened) view.refresh();
  }

  function rostersFor(draft) {
    const ids = game.rosterIds?.(draft) ?? teams;
    return ids.map(team => team.map(id => players.find(player => player.id === id)));
  }

  async function render() {
    if (rendering || !opened) return;
    rendering = true;
    try {
      while (latest && latest !== shown) {
        const next = latest;
        const animate = shown !== null && next.rev === shown.rev + 1;
        await view.paint(shown, next, { animate, moveAt, rosters: rostersFor(next) });
        shown = next;
        if (host && next === authority) {
          const settled = game.settle?.(next);
          if (settled) publish(settled);
        }
        if (!host && game.waitForPeer) send(link, 'shown', { rev: shown.rev });
      }
    } catch (error) {
      pending = true;
      report('Не удалось отобразить драфт. Обновите страницу или переподключитесь.');
      console.error('Deadlock room render failed', error);
    } finally {
      rendering = false;
      refresh();
    }
  }

  function receive(draft) {
    if (!game.valid(draft) || (latest && draft.rev < latest.rev)) return;
    pending = false;
    if (!latest || draft.rev > latest.rev) latest = draft;
    void render();
    refresh();
  }

  function showGame(draft) {
    if (opened) return;
    opened = true;
    if ($('roomLobby')) $('roomLobby').hidden = true;
    $('roomBar').hidden = false;
    view.open(rostersFor(draft), submit, allowed, side);
  }

  function snapshot(target) {
    // Older campaign clients expect an empty field and read the roster from draft.first.
    const rosters = game.rosterIds ? (guestAcceptsRosters ? game.rosterIds(authority) : []) : teams;
    send(target, 'state', {
      teams: rosters, draft: authority,
      captains: window.BobrsCaptainSelection?.current() ?? null,
    });
  }

  function accept(sideOfSender, action) {
    if (!connected()) return;
    const next = synced() && game.apply(authority, sideOfSender, action,
      () => (crypto.getRandomValues(new Uint8Array(1))[0] & 1) ? 'tails' : 'heads');
    if (next) publish(next);
    else {
      receive(authority);
      snapshot(link);
    }
  }

  function publish(next) {
    authority = next;
    receive(next);
    snapshot(link);
  }

  function submit(kind, hero) {
    if (!allowed(kind, hero)) return;
    pending = true;
    refresh();
    const action = { kind, hero, rev: latest.rev };
    if (host) accept(0, action);
    else if (!send(link, 'action', { action })) lost(link);
  }

  function lost(connection, reason = 'Связь с ведущим прервана.') {
    if (link !== connection && dialing !== connection) return;
    if (link === connection) link = null;
    if (dialing === connection) dialing = null;
    ready = false;
    peerRev = -1;
    pending = false;
    refresh();
    if (host) {
      report(guest() + ' отключился. Создайте новое приглашение.');
      $('roomNewInvite').hidden = false;
    } else report(reason + ' Попросите новое приглашение.');
  }

  function reject(connection) {
    send(connection, 'occupied');
    setTimeout(() => connection.close(), 700);
  }

  function registerGuest(connection) {
    connection.on('data', message => {
      if (message?.v !== version) return;
      if (message.type === 'hello') {
        if (!idPattern.test(message.key ?? '') || (guestKey !== null && guestKey !== message.key)) {
          reject(connection);
          return;
        }
        guestKey = message.key;
        guestAcceptsRosters = message.rosters === true;
        const previous = link;
        link = connection;
        peerRev = -1;
        if (previous && previous !== connection) previous.close();
        lastPacket = Date.now();
        ready = true;
        clearTimeout(connectTimer);
        report(guest() + ' подключён');
        $('roomHostAnswer').hidden = true;
        $('roomInvite').open = false;
        snapshot(connection);
        refresh();
        return;
      }
      if (link !== connection || !ready) return;
      lastPacket = Date.now();
      if (message.type === 'shown' && message.rev === authority.rev) {
        peerRev = message.rev;
        refresh();
      }
      if (message.type === 'action') accept(1, message.action);
    });
    connection.on('close', () => lost(connection));
    connection.on('error', () => { lost(connection); connection.close(); });
  }

  function dial(connection) {
    if (blocked || dialing || connected()) return;
    report(latest ? 'Восстанавливаем комнату…' : 'Ожидаем подтверждения ведущего…');
    dialing = connection;
    connection.on('open', () => send(connection, 'hello', { key: myKey, rosters: Boolean(game.rosterIds) }));
    connection.on('data', message => {
      if (message?.v !== version || (link !== connection && dialing !== connection)) return;
      if (message.type === 'occupied') {
        blocked = true;
        lost(connection);
        connection.close();
        report('Место второго капитана занято. Для восстановления откройте ссылку в прежнем браузере.');
        return;
      }
      lastPacket = Date.now();
      if (message.type !== 'state') return;
      const selection = window.BobrsCaptainSelection;
      if (message.captains !== null && message.captains !== undefined) {
        if (!selection?.valid(message.captains)) return;
        selection.apply(message.captains);
      }
      if (!game.valid(message.draft) || !game.validTeams(message.teams, message.draft)) return;
      if (!game.rosterIds && teams && JSON.stringify(teams) !== JSON.stringify(message.teams)) return;
      teams = message.teams;
      link = connection;
      dialing = null;
      ready = true;
      showGame(message.draft);
      report(leader() + ' подключён');
      $('roomGuestAnswer').hidden = true;
      receive(message.draft);
      if (game.waitForPeer && shown?.rev === message.draft.rev) {
        send(link, 'shown', { rev: shown.rev });
      }
    });
    connection.on('close', () => lost(connection));
    connection.on('error', () => { lost(connection); connection.close(); });
  }

  async function startHost() {
    clearTimeout(connectTimer);
    session?.close();
    session = null;
    link = null;
    ready = false;
    pending = false;
    peerRev = -1;
    guestKey = null;
    refresh();
    $('roomNewInvite').hidden = true;
    $('roomInvite').hidden = true;
    $('roomHostAnswer').hidden = true;
    $('roomAnswerInput').value = '';
    $('roomAnswerStatus').textContent = '';
    $('roomApplyAnswer').disabled = false;
    report('Готовим приглашение…');
    try {
      const current = await createHostLink(room);
      session = current;
      registerGuest(current.connection);
      const invitation = new URL(location.href);
      invitation.hash = new URLSearchParams({ [invitationKey]: room, offer: current.offer }).toString();
      $('inviteUrl').value = invitation.href;
      $('roomInvite').hidden = false;
      $('roomInvite').open = true;
      $('roomHostAnswer').hidden = false;
      report('Отправьте приглашение второму капитану и вставьте код ответа.');
    } catch (error) {
      report(error.message);
      $('roomNewInvite').hidden = false;
    }
  }

  async function startGuest() {
    $('roomBar').hidden = false;
    if (!offer) {
      report('В ссылке нет предложения WebRTC. Попросите новое приглашение.');
      return;
    }
    report('Готовим код ответа…');
    try {
      session = await createGuestLink(room, offer);
      dial(session.connection);
      $('roomAnswerCode').value = session.answer;
      $('roomGuestAnswer').hidden = false;
      report('Отправьте код ответа ведущему.');
    } catch (error) {
      report(error.message);
    }
  }

  const heartbeat = setInterval(() => {
    if (!connected()) return;
    if (Date.now() - lastPacket > 45000) {
      const dead = link;
      lost(dead);
      dead.close();
    } else send(link, 'pulse');
  }, 5000);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    clearInterval(heartbeat);
    clearTimeout(connectTimer);
    session?.close();
  });

  $('roomNewInvite').onclick = () => { if (host) void startHost(); };
  $('roomApplyAnswer').onclick = async () => {
    if (!host || !session) return;
    try {
      await session.acceptAnswer($('roomAnswerInput').value.trim());
      $('roomApplyAnswer').disabled = true;
      $('roomAnswerStatus').textContent = 'Код принят. Устанавливаем связь…';
      clearTimeout(connectTimer);
      connectTimer = setTimeout(() => {
        if (connected()) return;
        session?.close();
        report('Прямое соединение не установилось. Возможно, сеть требует TURN. Создайте новое приглашение.');
        $('roomNewInvite').hidden = false;
      }, 25000);
    } catch (error) {
      $('roomAnswerStatus').textContent = error.message;
    }
  };
  $('roomCopyAnswer').onclick = async () => {
    const input = $('roomAnswerCode');
    try {
      await navigator.clipboard.writeText(input.value);
      $('roomGuestStatus').textContent = 'Код скопирован.';
    } catch {
      input.focus();
      input.select();
      $('roomGuestStatus').textContent = 'Скопируйте выделенный код.';
    }
  };
  $('copyInvite').onclick = async () => {
    const input = $('inviteUrl');
    try {
      await navigator.clipboard.writeText(input.value);
      $('copyStatus').textContent = 'Ссылка скопирована.';
      $('roomInvite').open = false;
    } catch {
      input.focus();
      input.select();
      $('copyStatus').textContent = 'Скопируйте выделенную ссылку.';
    }
  };
  if (host) {
    showGame(authority);
    receive(authority);
    void startHost();
  } else void startGuest();
}

try {
  const options = $('roomLobby') ? launch() : null;
  if (options) openRoom(options);
} catch (error) {
  $('lobbyStatus').textContent = error.message;
}
