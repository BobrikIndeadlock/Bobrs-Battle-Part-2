(() => {
  const title = new Audio('media/audio/music-title.mp3');
  const lobby = new Audio('media/audio/music-lobby.mp3');
  const transition = new Audio('media/audio/music-hideout-build-155bpm.mp3');
  transition.preload = 'auto';
  for (const track of [title, lobby]) {
    track.loop = true;
    track.preload = 'auto';
    track.volume = 0;
  }

  let entered = false;
  let animation = 0;
  let startedAt = 0;
  let settings = window.BobrsAudio?.settings() ?? { master: 1, music: 1, sfx: 1, muted: false };
  let phase = 0;
  let cueActive = false;
  const covered = () => Boolean(document.querySelector('#dlPhase.active, #finish.visible, #rebirth, #chronosEvent.visible')) ||
    [...document.querySelectorAll('video')].some(video => !video.paused);
  const level = () => document.hidden || settings.muted || covered() ? 0 : settings.master * settings.music;
  const clamp = value => Math.max(0, Math.min(1, value));

  function apply() {
    const volume = level() * (cueActive ? .18 : 1);
    title.muted = settings.muted;
    lobby.muted = settings.muted;
    transition.muted = settings.muted;
    title.volume = clamp((1 - phase) * volume);
    lobby.volume = clamp(phase * volume);
    transition.volume = clamp(document.hidden || settings.muted ? 0 : settings.master * settings.sfx);
  }

  function tick(now) {
    const seconds = (now - startedAt) / 1000;
    phase = clamp((seconds - .35) / 1.15);
    apply();
    if (phase < 1) animation = requestAnimationFrame(tick);
    else {
      animation = 0;
      title.pause();
      title.currentTime = 0;
    }
  }

  function transitionCue() {
    if (settings.muted || document.hidden) return;
    cueActive = true;
    transition.currentTime = 0;
    apply();
    void transition.play().catch(() => { cueActive = false; apply(); });
  }
  transition.addEventListener('ended', () => { cueActive = false; apply(); });

  function enter() {
    if (entered) return;
    entered = true;
    title.volume = level();
    lobby.volume = 0;
    if (!settings.muted) {
      void title.play().catch(() => {});
      void lobby.play().catch(() => {});
    }
    transitionCue();
    startedAt = performance.now();
    animation = requestAnimationFrame(tick);
  }

  function startTitle() {
    if (entered || !document.getElementById('intro-stage')) return Promise.resolve(false);
    if (level() === 0) return Promise.resolve(false);
    title.volume = level();
    return title.play().then(() => true, () => false);
  }

  window.BobrsAudio?.monitor(value => {
    const wasMuted = settings.muted;
    settings = value;
    apply();
    if (settings.muted) {
      title.pause();
      lobby.pause();
      transition.pause();
      cueActive = false;
    } else if (wasMuted && entered && !document.hidden && !covered()) {
      if (phase < 1) void title.play().catch(() => {});
      void lobby.play().catch(() => {});
    }
  });
  apply();
  for (const id of ['dlPhase', 'finish', 'hall92', 'chronosEvent']) {
    const element = document.getElementById(id);
    if (element) new MutationObserver(apply).observe(element, { attributes: true, attributeFilter: ['class'] });
  }
  new MutationObserver(apply).observe(document.body, { childList: true });
  for (const event of ['play', 'pause', 'ended']) document.addEventListener(event, apply, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      title.pause();
      lobby.pause();
      transition.pause();
    } else if (entered) {
      void (phase >= 1 ? lobby : title).play().catch(() => {});
      if (phase < 1) void lobby.play().catch(() => {});
      if (cueActive && !settings.muted) void transition.play().catch(() => { cueActive = false; apply(); });
    }
    apply();
  });
  window.addEventListener('pagehide', () => {
    if (animation) cancelAnimationFrame(animation);
    title.pause();
    lobby.pause();
    transition.pause();
  });
  window.BobrsLobbyMusic = Object.freeze({ enter, startTitle, tracks: () => ({ title, lobby, transition }) });
})();
