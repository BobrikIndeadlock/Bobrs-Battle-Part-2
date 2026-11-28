(() => {
  const finish = document.getElementById('finish');
  const movie = document.getElementById('movieFinal');
  const poster = document.getElementById('moviePoster');
  const deadlock = document.getElementById('dlPhase');
  const hall = document.getElementById('scene');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 850px), (max-height: 500px)');
  const canvas = document.createElement('canvas');
  canvas.className = 'season-cinema-film';
  canvas.setAttribute('aria-hidden', 'true');
  let surface;
  let ready = false;
  let target;
  let start;
  let last = 0;
  let frame = 0;
  let reacted = false;
  let clashStarted = 0;

  function shown() {
    if (document.hidden || motion.matches || deadlock.classList.contains('active')) return null;
    if (movie.classList.contains('active')) return movie.classList.contains('poster') ? poster : null;
    return finish.classList.contains('visible') ? finish : null;
  }

  function tick(now) {
    frame = 0;
    if (!target || target!==shown()) return;
    start ??= now;
    if (now-last >= (small.matches ? 61 : 49)) {
      const time = (now-start)/1000;
      const entry = (1-Math.exp(-time*1.45))*Math.exp(-time*.39);
      const age = (now-clashStarted)/1000;
      const buildup = Math.max(0,1-Math.abs(age-.95)/1.5);
      const clash = target===poster && clashStarted ? buildup*buildup : 0;
      surface.paint(time, '', { charge: 1, convergence: .28+entry*.81,
        world:target===poster ? {levels:[5,5],wake:[clash*.58,clash*.60],clash} : undefined,
      });
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function fit() {
    surface?.size(small.matches ? 224 : 320, small.matches ? 126 : 180);
  }

  function sync() {
    if (!movie.classList.contains('active')) {
      reacted = false;
      clashStarted = 0;
      poster.classList.remove('world-clash');
    }
    const next = shown();
    if (next!==target) {
      target = next;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      start = undefined;
      last = 0;
      if (target) target.prepend(canvas);
      else canvas.remove();
    }
    if (!target) return;
    if (!surface) {
      surface = window.createSeasonAtmosphere(canvas,'versus');
      fit();
      surface.ready.then(() => { ready = true; sync(); });
    }
    if (ready && !frame) {
      const completed = hall.dataset.completedCaptain;
      if (target === poster && !reacted) {
        if (completed === '0' || completed === '1') surface.receive(Number(completed));
        if (window.BobrsNewDraft.teams().every(team=>team.length===5)) {
          hall.dataset.pavelStage = hall.dataset.mishanyaStage = '5';
          clashStarted = performance.now();
          poster.classList.add('world-clash');
        }
        reacted = true;
      }
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new MutationObserver(sync);
  for (const node of [movie,finish,deadlock]) observer.observe(node, {attributes:true,attributeFilter:['class']});
  motion.addEventListener('change',sync);
  small.addEventListener('change',fit);
  document.addEventListener('visibilitychange',sync);
  sync();
})();
