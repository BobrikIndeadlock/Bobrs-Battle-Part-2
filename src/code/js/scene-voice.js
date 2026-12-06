(() => {
  'use strict';

  const tracks = window.BobrsVoiceCues;
  const audio = new Audio();
  audio.preload = 'auto';
  const warm = new Map();
  let active;
  let unlocked = false;
  let unlocking = false;

  function preload(...ids) {
    for (const id of ids) {
      if (warm.has(id) || !tracks[id]) continue;
      const asset = new Audio();
      asset.preload = 'auto';
      asset.src = tracks[id].src;
      warm.set(id, asset);
    }
  }

  // Safari grants user-initiated playback to the element. Keep that element
  // for every take, and use an inaudible PCM clip during the initial gesture.
  function unlock() {
    if (active || unlocked || unlocking) return;
    unlocking = true;
    audio.src = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
    void audio.play().then(() => {
      unlocked = true;
      if (!active && audio.src.startsWith('data:')) audio.pause();
    }, () => {}).finally(() => { unlocking = false; });
  }

  document.addEventListener('click', unlock, {capture: true, passive: true});
  document.addEventListener('keydown', unlock, {capture: true});

  function play(id, draw, signal) {
    signal.throwIfAborted();
    const track = tracks[id];
    if (!track) return Promise.resolve(false);

    return new Promise((resolve, reject) => {
      // The next scene owns the single voice channel, even after overlapping starts.
      active?.();
      let frame, lastProgress, position;
      let attempt = 0;
      let duck;
      let finished = false;
      let suspended = true;
      const director = window.BobrsAudio;

      function mix(settings) {
        audio.muted = settings.muted || settings.master === 0;
        try { audio.volume = settings.master; } catch {}
      }
      const unmonitor = director?.monitor(mix);
      if (director) mix(director.settings());

      function finish(result, aborted = false) {
        if (finished) return;
        finished = true;
        active = undefined;
        cancelAnimationFrame(frame);
        audio.removeEventListener('ended', ended);
        audio.removeEventListener('error', failed);
        audio.removeEventListener('playing', playing);
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('pagehide', suspend);
        window.removeEventListener('pageshow', visibility);
        signal.removeEventListener('abort', abort);
        audio.pause();
        duck?.();
        unmonitor?.();
        if (aborted) reject(signal.reason);
        else resolve(result);
      }

      function render(time) {
        try {
          draw(time);
          return true;
        } catch (error) {
          finish(false);
          console.warn('Voice captions unavailable:', error);
          return false;
        }
      }

      function ended() {
        if (!audio.ended) return;
        const time = audio.currentTime;
        if (render(time)) finish(time >= track.duration - .1);
      }

      function failed() {
        if (audio.error) finish(false);
      }

      function abort() { finish(false, true); }

      function playing() {
        if (!document.hidden && !audio.paused) duck ??= director?.duckForSpeech();
      }

      function tick(now) {
        const time = audio.currentTime;
        if (time !== position) {
          if (!render(time)) return;
          position = time;
          lastProgress = now;
        }
        // A pending play() or an interrupted stream can otherwise hold the draft indefinitely.
        if (now - lastProgress > 8000) { finish(false); return; }
        frame = requestAnimationFrame(tick);
      }

      function suspend() {
        if (suspended) return;
        suspended = true;
        ++attempt;
        cancelAnimationFrame(frame);
        audio.pause();
        duck?.();
        duck = undefined;
      }

      function visibility() {
        if (document.hidden) { suspend(); return; }
        if (!suspended) return;
        suspended = false;
        const request = ++attempt;
        lastProgress = performance.now();
        position = audio.currentTime;
        if (audio.ended && !audio.seeking && position >= track.duration - .1) {
          ended();
          return;
        }
        frame = requestAnimationFrame(tick);
        void audio.play().then(() => { unlocked = true; }, () => {
          if (request === attempt) finish(false);
        });
      }

      active = () => finish(false);
      audio.addEventListener('ended', ended);
      audio.addEventListener('error', failed);
      audio.addEventListener('playing', playing);
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pagehide', suspend);
      window.addEventListener('pageshow', visibility);
      signal.addEventListener('abort', abort, {once: true});

      const src = new URL(track.src, document.baseURI).href;
      if (audio.src === src && !audio.error) audio.currentTime = 0;
      else audio.src = src;
      visibility();
    });
  }

  window.BobrsSceneVoice = {play, tracks};
  preload('rebirth-chronos', 'rebirth-bananchik');
  window.addEventListener('load', () => preload(...Object.keys(tracks)), {once: true});
})();
