(() => {
  const stage = document.getElementById('intro-stage');
  const gate = document.getElementById('intro-gate');
  const arena = document.querySelector('.arena');
  if (!stage || !gate || !arena) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let musicReady = false;
  let entering = false;
  let fromKeyboard = false;
  let watchdog;
  arena.inert = true;

  function finish() {
    if (!stage.isConnected) return;
    clearTimeout(watchdog);
    document.removeEventListener('keydown', onKey);
    window.BobrsAudio?.score('hall');
    stage.dispatchEvent(new Event('intro:complete'));
    stage.remove();
    arena.inert = false;
    document.body.classList.add('lobby-ready');
    if (fromKeyboard) document.getElementById('lobbyPlay')?.focus({ preventScroll: true });
  }

  function onKey(event) {
    if (entering || event.repeat || event.isComposing) return;
    if (document.getElementById('wardAudioPanel')?.open) return;
    event.preventDefault();
    fromKeyboard = true;
    if (!musicReady) ready();
    else enter();
  }

  function ready() {
    if (musicReady || entering) return;
    musicReady = true;
    document.body.classList.add('intro-music-ready');
    gate.removeAttribute('aria-hidden');
    gate.inert = false;
    void window.BobrsLobbyMusic?.startTitle();
  }

  function enter() {
    if (entering) return;
    entering = true;
    gate.disabled = true;
    window.BobrsLobbyMusic?.enter();
    stage.classList.add('open');
    stage.dispatchEvent(new CustomEvent('intro:open', { detail: { cameraPosition: () => 0 } }));
    watchdog = setTimeout(finish, reduced.matches ? 360 : 3200);
  }

  document.addEventListener('keydown', onKey);
  gate.addEventListener('click', event => { event.stopPropagation(); if (!musicReady) ready(); else enter(); });
  stage.addEventListener('click', event => {
    if (event.target === gate || entering) return;
    if (!musicReady) ready(); else enter();
  });
})();
