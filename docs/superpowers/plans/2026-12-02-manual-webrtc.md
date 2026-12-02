# Manual WebRTC pairing for the web game

## Goal

Remove the public PeerJS signaling dependency from the web build. Keep the existing host-authoritative game protocol, local offline game, approved media, and draft rules. The two browsers exchange one invitation URL and one answer code manually per connection.

## Approach

Use a WebRTC data channel with complete ICE descriptions encoded in the invitation fragment and answer code. The host keeps the game state. A public STUN server assists NAT traversal; networks requiring TURN remain unsupported without another service. The existing PeerJS path is removed from the web build.

## Tasks

1. Add `src/web/manual-link.mjs` with description encoding/validation and a two-peer data-channel API. Write failing codec tests before implementation.
2. Connect `src/web/room.mjs` and `src/web/campaign.mjs` to manual offers and answers. Add the pairing controls to `src/web/index.html`, `src/web/room.css`, and the generated campaign page in `src/web/build.py`.
3. Remove PeerJS from output and update `src/web/README.md` and root README. Preserve old ZIP entry links that start a new host room.
4. Build the web site; run codec and draft tests; connect two isolated browsers using the invitation and answer; check loss and invalid answer handling; audit unchanged offline assets.

## Review focus

- Malformed or foreign-room descriptions are rejected without changing game state.
- The guest cannot act until the channel and host snapshot are ready.
- No PeerJS request remains in the output.
- Reload requires a fresh pairing and says so clearly.
