import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeDescription, encodeDescription } from './manual-link.mjs';

const room = '0123456789abcdef0123456789abcdef';
const sdp = 'v=0\r\na=ice-ufrag:sample\r\n';

test('offer and answer codes keep the room and complete session description', () => {
  for (const type of ['offer', 'answer']) {
    const code = encodeDescription(room, { type, sdp });
    assert.deepEqual(decodeDescription(code, room, type), { type, sdp });
    assert.match(code, /^[A-Za-z0-9_-]+$/);
  }
});

test('codes for another room, wrong type, or damaged data are rejected', () => {
  const code = encodeDescription(room, { type: 'offer', sdp });
  assert.throws(() => decodeDescription(code, 'f'.repeat(32), 'offer'));
  assert.throws(() => decodeDescription(code, room, 'answer'));
  assert.throws(() => decodeDescription('not-a-description', room, 'offer'));
  assert.throws(() => decodeDescription('x'.repeat(100001), room, 'offer'));
});
