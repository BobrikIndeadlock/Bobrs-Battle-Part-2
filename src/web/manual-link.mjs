const roomPattern = /^[a-f0-9]{32}$/;
const maxCodeLength = 100000;
const iceServers = [{ urls: 'stun:stun.cloudflare.com:3478' }];

export function encodeDescription(room, description) {
  if (!roomPattern.test(room) || !['offer', 'answer'].includes(description?.type) ||
      typeof description.sdp !== 'string' || !description.sdp.startsWith('v=0') ||
      description.sdp.length > 70000) throw new Error('Не удалось создать код соединения.');
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, room, description }));
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
  }
  const code = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  if (code.length > maxCodeLength) throw new Error('Код соединения слишком длинный.');
  return code;
}

export function decodeDescription(code, room, type) {
  try {
    if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code) ||
        code.length > maxCodeLength || !roomPattern.test(room)) throw new Error();
    const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(raw, char => char.charCodeAt(0));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (data.v !== 1 || data.room !== room || data.description?.type !== type ||
        typeof data.description.sdp !== 'string' || !data.description.sdp.startsWith('v=0') ||
        data.description.sdp.length > 70000) throw new Error();
    return { type, sdp: data.description.sdp };
  } catch {
    throw new Error('Код соединения повреждён или относится к другой комнате.');
  }
}

function connectionFor(pc) {
  const handlers = new Map();
  let channel = null;
  let closed = false;
  let disconnectTimer = 0;
  const emit = (event, value) => handlers.get(event)?.forEach(handler => handler(value));
  const connection = {
    get open() { return channel?.readyState === 'open' && !closed; },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, []);
      handlers.get(event).push(handler);
      return connection;
    },
    send(value) {
      if (!connection.open) throw new Error('Канал игры закрыт.');
      channel.send(JSON.stringify(value));
    },
    close() {
      if (closed) return;
      closed = true;
      clearTimeout(disconnectTimer);
      channel?.close();
      pc.close();
      emit('close');
    },
    attach(next) {
      channel = next;
      channel.onopen = () => emit('open');
      channel.onclose = () => connection.close();
      channel.onerror = error => emit('error', error);
      channel.onmessage = event => {
        try { emit('data', JSON.parse(event.data)); } catch { /* Ignore malformed packets. */ }
      };
    },
  };
  pc.onconnectionstatechange = () => {
    clearTimeout(disconnectTimer);
    if (pc.connectionState === 'failed') connection.close();
    if (pc.connectionState === 'disconnected') {
      disconnectTimer = setTimeout(() => {
        if (pc.connectionState === 'disconnected') connection.close();
      }, 15000);
    }
  };
  return connection;
}

function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(() => {
      const hasCandidate = pc.localDescription?.sdp.includes('a=candidate:');
      finish(hasCandidate ? null : new Error('Не удалось собрать адреса для WebRTC. Повторите попытку.'));
    }, 8000);
    const finish = error => {
      clearTimeout(deadline);
      pc.removeEventListener('icegatheringstatechange', check);
      if (error) reject(error);
      else resolve();
    };
    const check = () => { if (pc.iceGatheringState === 'complete') finish(); };
    pc.addEventListener('icegatheringstatechange', check);
    check();
  });
}

export async function createHostLink(room) {
  const pc = new RTCPeerConnection({ iceServers });
  const connection = connectionFor(pc);
  try {
    connection.attach(pc.createDataChannel('game', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    return {
      offer: encodeDescription(room, pc.localDescription),
      connection,
      acceptAnswer: code => pc.setRemoteDescription(decodeDescription(code, room, 'answer')),
      close: () => connection.close(),
    };
  } catch (error) {
    connection.close();
    throw error;
  }
}

export async function createGuestLink(room, offer) {
  const description = decodeDescription(offer, room, 'offer');
  const pc = new RTCPeerConnection({ iceServers });
  const connection = connectionFor(pc);
  try {
    pc.ondatachannel = event => connection.attach(event.channel);
    await pc.setRemoteDescription(description);
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    return {
      answer: encodeDescription(room, pc.localDescription),
      connection,
      close: () => connection.close(),
    };
  } catch (error) {
    connection.close();
    throw error;
  }
}
