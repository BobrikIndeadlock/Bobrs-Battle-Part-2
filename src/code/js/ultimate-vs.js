(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const scene = byId('finish');
  const arena = document.querySelector('main.arena');
  const film = byId('clashVideo');
  const filmPlane = scene.querySelector('.clash-film');
  const opening = byId('clashOpening');
  const hold = byId('clashHold');
  const finalFrame = byId('clashFinalFrame');
  const shade = scene.querySelector('.clash-shade');
  const flight = scene.querySelector('.clash-flight');
  const presentation = scene.querySelector('.clash-presentation');
  const slot = scene.querySelector('.clash-image-slot');
  const customCaptains = document.createElement('div');
  customCaptains.className = 'clash-custom-captains';
  slot.append(customCaptains);
  const title = scene.querySelector('.clash-title');
  const versus = scene.querySelector('.clash-versus');
  const sidePanels = [...scene.querySelectorAll('.clash-team')];
  const actions = scene.querySelector('.clash-actions');
  const feedback = scene.querySelector('.clash-export-note');
  const prompt = scene.querySelector('.clash-playback');
  const play = byId('clashPlay');
  const skip = byId('vsSkip');
  const exports = [byId('clashExport2k'), byId('clashExport4k')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const movie = 'media/video/part-4-captain-clash.mp4';
  const filmedPair = () => BobrsBalance.captains.every((captain, side) =>
    captain.id === BobrsBalance.originalCaptains[side].id);
  const openingArt = 'media/ultimate-vs/opening.webp';
  const finalArt = 'media/ultimate-vs/finale.webp';
  const palette = {
    'preset-1': ['#dfb867','36% 30%',-13], 'preset-2': ['#65bde3','65% 38%',8],
    'preset-3': ['#b94439','55% 61%',-8], 'preset-4': ['#c56f6c','34% 64%',-18],
    'preset-5': ['#9da856','64% 41%',14], 'preset-8': ['#946267','37% 40%',-6],
    'preset-9': ['#dc9a58','65% 37%',13], 'preset-10': ['#6eb653','35% 64%',-6],
    'preset-11': ['#499de4','43% 27%',-11], 'preset-12': ['#da473a','59% 61%',10],
  };

  let roster, outcome, session, phase = '', arenaWasInert;
  let exporting = false;
  let filmMix;
  function endFilmMix() {
    filmMix?.release();
    filmMix = undefined;
  }
  const phaseIs = next => phase === next;
  function setPhase(next) {
    phase = next;
    scene.dataset.phase = next;
    const audio = window.BobrsAudio;
    if(next==='video-transition'||next==='captain-clash'){
      filmMix ??= audio?.hold('film');
      return;
    }
    const bed = {'hospital-return':'approach','captains-approach':'approach','video-return':'teams',
      'team-reveal':'teams','vs-reveal':'teams','final-poster':'poster'}[next];
    if(bed)audio?.score(bed);
    endFilmMix();
  }

  function loadFilm() {
    if (film.hasAttribute('src')) return;
    film.preload = 'auto';
    film.src = movie;
    film.load();
  }

  function prepare(loadVideo = true) {
    if (!phase) setPhase('bananchik-finale');
    if (!opening.hasAttribute('src')) opening.src = openingArt;
    if (!hold.hasAttribute('src')) hold.src = finalArt;
    if (loadVideo) {
      loadFilm();
      window.BobrsAudio?.prime(['clash-approach','clash-teams','clash-card','clash-vs','poster-coda']);
    }
  }

  function releaseFilm() {
    film.classList.remove('clash-presenting');
    if (!film.hasAttribute('src')) return;
    film.pause();
    film.removeAttribute('src');
    film.load();
  }

  function clearRun() {
    session?.abort();
    session = undefined;
    releaseFilm();
    endFilmMix();
    cancelFlight();
    if (arenaWasInert !== undefined) {
      arena.inert = arenaWasInert;
      arenaWasInert = undefined;
    }
    filmPlane.classList.remove('clash-moving-last');
    filmPlane.style.removeProperty('transform');
    shade.style.opacity = opening.style.opacity = hold.style.opacity = '0';
    presentation.style.removeProperty('opacity');
    presentation.hidden = prompt.hidden = actions.hidden = feedback.hidden = true;
    scene.classList.remove('visible', 'vs-ready');
    scene.hidden = true;
  }

  function cancelFlight() {
    document.body.classList.remove('clash-captains-in-flight');
    flight.replaceChildren();
  }

  function reset() {
    clearRun();
    setPhase('');
    roster = outcome = undefined;
    scene.classList.remove('custom-captains');
    customCaptains.replaceChildren();
    finalFrame.removeAttribute('src');
    for (const panel of sidePanels) {
      panel.classList.remove('clash-leading');
      panel.querySelector('.clash-squad').replaceChildren();
    }
  }

  function leave() {
    clearRun();
    if (roster) setPhase('deadlock-transition');
  }

  function back() {
    if (roster && phaseIs('deadlock-transition')) begin(false);
  }

  const blend = (from, to, p) => from + (to - from) * p;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => {
    const p = clamp(value);
    return p * p * (3 - 2 * p);
  };
  const rect = element => element.getBoundingClientRect();
  const centre = box => [box.left + box.width / 2, box.top + box.height / 2];

  function fitted(image, box) {
    const ratio = image.naturalWidth / image.naturalHeight || 1038 / 1515;
    const width = Math.min(box.width, box.height * ratio);
    return {width, height: width / ratio};
  }

  const decode = image => image.decode().catch(() => {});
  function fillPoster() {
    const custom = scene.classList.contains('custom-captains');
    finalFrame.src = custom ? 'media/city-lobby/lobby-draft.png' : finalArt;
    finalFrame.alt = custom ? 'Зал противостояния капитанов' : 'Кадр из противостояния капитанов';
    customCaptains.replaceChildren();
    if (custom) {
      const portraits = BobrsBalance.captains.map(captain => {
        const image = new Image();
        image.src = captain.image;
        image.alt = `Капитан ${captain.name}`;
        return image;
      });
      const versus = document.createElement('span');
      versus.textContent = 'VS';
      customCaptains.append(portraits[0], versus, portraits[1]);
    }
    const cards = sidePanels.map((panel, side) => {
      panel.querySelector('h2').firstChild.textContent = `${BobrsBalance.captains[side].name} `;
      panel.querySelector('.clash-score').textContent = outcome.scores[side];
      panel.classList.toggle('clash-leading', outcome.leader === side);
      const squad = panel.querySelector('.clash-squad');
      const members = roster[side].map(member => {
        const card = document.createElement('figure');
        card.className = 'clash-pick';
        card.dataset.cardId = member.id;
        const [colour, origin, tilt] = palette[member.id] ?? ['#bba07b','50% 50%',0];
        card.style.setProperty('--pick-light', colour);
        card.style.setProperty('--pick-origin', origin);
        card.style.setProperty('--pick-tilt', tilt + 'deg');
        const image = new Image();
        image.decoding = 'async';
        image.src = member.image;
        image.alt = member.name;
        card.append(image);
        return card;
      });
      squad.replaceChildren(...members);
      return members;
    });
    const ready = Promise.all([finalFrame, ...customCaptains.querySelectorAll('img'),
      ...cards.flat().map(card => card.firstChild)].map(decode));
    return {cards, ready};
  }

  // The destination is measured on the decoded 1280 × 960 opening frame.
  // Card centers are at x=320 and x=963, with an artwork height close to 930 pixels.
  async function approach(clock) {
    setPhase('captains-approach');
    const originals = [byId('portrait0'), byId('portrait1')];
    const travellers = originals.map(original => {
      const layer = document.createElement('div');
      layer.className = 'clash-traveller';
      const image = original.cloneNode();
      image.removeAttribute('id');
      image.alt = '';
      const shadow = document.createElement('span');
      layer.append(image, shadow);
      flight.append(layer);
      return {layer, shadow};
    });
    let bounds, frame, sizes;
    function measure() {
      bounds = originals.map(rect);
      frame = rect(filmPlane);
      sizes = originals.map((image,index) => fitted(image,bounds[index]));
      travellers.forEach(({layer}, index) => {
        const size = sizes[index];
        layer.style.width = size.width + 'px';
        layer.style.height = size.height + 'px';
      });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(filmPlane);
    observer.observe(arena);
    document.body.classList.add('clash-captains-in-flight');
    try {
      await clock(3650, (_, fraction) => {
        const p = smooth(fraction);
        shade.style.opacity = smooth(fraction * 1.17);
        travellers.forEach(({layer, shadow}, index) => {
          const [sx, sy] = centre(bounds[index]);
          const base = sizes[index];
          const x = blend(sx, frame.left + frame.width * (index ? 963 / 1280 : 1 / 4), p);
          const y = blend(sy, frame.top + frame.height * .505, p);
          const scale = blend(1, frame.height * (930 / 960) / base.height, p);
          const angle = Math.sin(Math.PI * p) * (index ? -5 : 5);
          layer.style.transform = `translate3d(${x - base.width / 2}px,${y - base.height / 2}px,0) scale(${scale}) perspective(1100px) rotateY(${angle}deg)`;
          shadow.style.opacity = blend(index ? .10 : .13, .02, p);
        });
      });
      await dissolveOpening(clock);
    } finally {
      observer.disconnect();
      cancelFlight();
    }
  }

  async function dissolveOpening(clock) {
    setPhase('video-transition');
    await clock(285, (_, p) => {
      opening.style.opacity = smooth(p);
    });
    scene.classList.add('visible');
  }

  function playAttempt(signal, withGesture) {
    return new Promise(resolve => {
      let timer, frameRequest, cleanup;
      let waiting = false;
      let lastTime = film.currentTime;
      let deadline = 0;
      const finish = outcome => {
        cleanup();
        resolve(outcome);
      };
      function revealFrame() {
        frameRequest = undefined;
        if (signal.aborted || film.paused || film.readyState < 2) return;
        film.classList.add('clash-presenting');
        opening.style.opacity = '0';
      }
      function playing() {
        setPhase('captain-clash');
        skip.hidden = true;
        if (film.classList.contains('clash-presenting')) return;
        if (film.requestVideoFrameCallback) {
          if (frameRequest === undefined) frameRequest = film.requestVideoFrameCallback(revealFrame);
        } else requestAnimationFrame(revealFrame);
      }
      function restartPlayback() {
        film.play().catch(error => {
          if (signal.aborted || error.name === 'AbortError' && document.hidden) return;
          finish(error.name === 'NotAllowedError' ? 'gesture' : 'error');
        });
      }
      function visibility() {
        if (waiting) return;
        if (document.hidden) film.pause();
        else {
          deadline = performance.now() + 10000;
          restartPlayback();
        }
      }
      function launch() {
        waiting = false;
        prompt.hidden = true;
        deadline = performance.now() + 10000;
        if (document.hidden) return;
        restartPlayback();
      }
      const ended = () => finish('ended');
      const fault = () => finish('error');
      const abort = () => finish('abort');
      cleanup = () => {
        clearInterval(timer);
        if (frameRequest !== undefined) film.cancelVideoFrameCallback?.(frameRequest);
        film.removeEventListener('ended', ended);
        film.removeEventListener('error', fault);
        film.removeEventListener('playing', playing);
        document.removeEventListener('visibilitychange', visibility);
        play.removeEventListener('click', launch);
        signal.removeEventListener('abort', abort);
      };

      if (signal.aborted) { abort(); return; }
      signal.addEventListener('abort', abort, {once: true});
      film.addEventListener('ended', ended);
      film.addEventListener('error', fault);
      film.addEventListener('playing', playing);
      document.addEventListener('visibilitychange', visibility);
      timer = setInterval(() => {
        if (waiting || document.hidden) return;
        if (film.currentTime > lastTime) {
          lastTime = film.currentTime;
          deadline = performance.now() + 10000;
          // Even if a browser withholds frame callbacks, fade from the decoded opening.
          if (lastTime > .18 && frameRequest !== undefined) {
            film.cancelVideoFrameCallback?.(frameRequest);
            revealFrame();
          }
        }
        if (performance.now() > deadline) {
          film.pause();
          fault();
        }
      }, 240);
      if (withGesture) {
        waiting = true;
        prompt.hidden = false;
        play.addEventListener('click', launch, {once: true});
        play.focus({preventScroll:true});
      } else launch();
    });
  }

  async function playFilm(signal) {
    let outcome = await playAttempt(signal, false);
    while (outcome !== 'ended' && outcome !== 'abort' && !signal.aborted) {
      const interrupted = outcome !== 'gesture';
      if (interrupted) {
        film.classList.remove('clash-presenting');
        opening.style.opacity = '1';
        const moment = film.currentTime;
        const resume = () => { if (moment > 0 && moment < film.duration) film.currentTime = moment; };
        film.addEventListener('loadedmetadata', resume, {once:true,signal});
        film.load();
      }
      setPhase('video-transition');
      skip.hidden = false;
      byId('clashPlaybackMessage').textContent = interrupted
        ? 'Воспроизведение остановилось. Повторите попытку или откройте постер.'
        : 'Нажмите, чтобы запустить ролик со звуковой дорожкой.';
      play.textContent = interrupted ? 'Повторить воспроизведение' : 'Воспроизвести ролик';
      outcome = await playAttempt(signal, true);
    }
    return outcome;
  }

  async function expandFrame(clock, poster) {
    setPhase('final-frame');
    await Promise.race([poster.ready, clock(1800)]);
    hold.style.opacity = '1';
    filmPlane.classList.add('clash-moving-last');
    releaseFilm();
    opening.style.opacity = '0';
    presentation.style.opacity = '0';
    presentation.hidden = false;
    finalFrame.style.visibility = 'hidden';
    for (const node of [title, versus, ...sidePanels.map(panel=>panel.querySelector('h2')), ...poster.cards.flat()]) {
      node.style.opacity = '0';
    }

    let from, to;
    const measure = () => {
      // The film is translated with a CSS transform and the slot remains in document layout.
      from = {left: (innerWidth - filmPlane.offsetWidth) / 2, top: (innerHeight - filmPlane.offsetHeight) / 2,
        width: filmPlane.offsetWidth, height: filmPlane.offsetHeight};
      to = rect(slot);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    observer.observe(filmPlane);
    try {
      await clock(motion.matches ? 100 : 1300, (_, p) => {
        const t = smooth(p);
        const [ax, ay] = centre(from);
        const [bx, by] = centre(to);
        filmPlane.style.transform = `translate3d(${(bx - ax) * t}px,${(by - ay) * t}px,0) scale(${blend(1,to.width/from.width,t)})`;
        presentation.style.opacity = t;
      });
    } finally {
      observer.disconnect();
    }
    finalFrame.style.visibility = '';
    hold.style.opacity = '0';
    filmPlane.classList.remove('clash-moving-last');
    filmPlane.style.removeProperty('transform');
  }

  async function revealTeams(clock, poster) {
    setPhase('team-reveal');
    const step = motion.matches ? 50 : 330;
    const tail = motion.matches ? 100 : 620;
    for (const [side, team] of poster.cards.entries()) {
      let revealed = 0;
      await clock(step * (team.length - 1) + tail, elapsed => {
        while(revealed<team.length && elapsed>=revealed*step) {
          window.BobrsAudio?.cue('clash-card',null,session?.signal,.48);
          revealed++;
        }
        team.forEach((card, index) => {
          const progress = smooth((elapsed - index * step) / tail);
          card.style.opacity = progress;
          card.style.transform = `translate3d(${(side ? 1 : -1) * (1 - progress) * 28}px,${(index % 2 + 1) * (1 - progress) * 7}px,0) scale(${blend(.88,1,progress)})`;
          if (progress > 0) card.style.setProperty('--pick-aura', .27 + Math.sin(Math.PI * progress) * .55);
        });
      });
    }
    setPhase('vs-reveal');
    window.BobrsAudio?.cue('clash-vs',null,session?.signal);
    await clock(motion.matches ? 110 : 1320, (_, p) => {
      versus.style.opacity = smooth(p * 2.35);
      versus.style.transform = `scale(${blend(.82,1,smooth(p))})`;
      versus.style.setProperty('--clash-impact', String(smooth(p * 1.65)));
      title.style.opacity = smooth((p - .38) * 2.5);
      sidePanels.forEach(panel => panel.querySelector('h2').style.opacity = smooth((p - .56) * 2.8));
    });
  }

  function showPoster() {
    setPhase('final-poster');
    scene.classList.add('visible', 'vs-ready');
    scene.hidden = false;
    prompt.hidden = skip.hidden = true;
    presentation.hidden = actions.hidden = false;
    presentation.style.removeProperty('opacity');
    finalFrame.style.visibility = '';
    for (const node of scene.querySelectorAll('.clash-title,.clash-versus,.clash-team h2,.clash-pick')) {
      node.style.removeProperty('opacity');
      node.style.removeProperty('transform');
    }
    const next = byId('goDeadlock');
    if (!next.inert) next.focus({preventScroll:true});
  }

  async function run(animate, controller) {
    const {signal} = controller;
    const clock = chronosRebirth.cinema.clock(signal);
    const poster = fillPoster();
    if (!animate) {
      showPoster();
      return;
    }
    const short = motion.matches;
    if (scene.classList.contains('custom-captains')) {
      scene.hidden = false;
      scene.classList.add('visible');
      skip.hidden = false;
      presentation.hidden = false;
      presentation.style.opacity = '0';
      setPhase('captains-approach');
      await Promise.race([poster.ready, clock(1600)]);
      await clock(short ? 80 : 950, (_, fraction) => {
        presentation.style.opacity = String(smooth(fraction));
      });
      if (signal.aborted) return;
      await revealTeams(clock, poster);
      showPoster();
      return;
    }
    scene.hidden = false;
    skip.hidden = false;
    scene.focus({preventScroll:true});
    setPhase('hospital-return');
    const still = Promise.all([opening, hold].map(decode));
    await clock(short ? 60 : 760);
    if (short) {
      await Promise.race([still,clock(1400)]);
      shade.style.opacity = '1';
      await dissolveOpening(clock);
    } else await approach(clock);
    await playFilm(signal);
    if (signal.aborted) return;
    window.BobrsAudio?.score('teams');
    endFilmMix();
    await expandFrame(clock, poster);
    await revealTeams(clock, poster);
    showPoster();
  }

  function begin(animate) {
    if (session || !animate) clearRun();
    scene.classList.toggle('custom-captains', !filmedPair());
    prepare(animate && filmedPair());
    arenaWasInert = arena.inert;
    arena.inert = true;
    const controller = new AbortController();
    session = controller;
    run(animate, controller).catch(error => {
      if (controller.signal.aborted) return;
      console.warn('Captain Clash presentation unavailable:', error);
      begin(false);
    });
  }

  function start(teams, animate = true) {
    if (roster || teams.some(team => team.length !== 5)) return;
    roster = teams.map(team => [...team]);
    outcome = BobrsBalance.draftResult(roster);
    begin(animate);
  }

  function skipScene() {
    if (!session || phaseIs('final-poster')) return;
    begin(false);
  }

  skip.addEventListener('click', skipScene);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !scene.hidden && !phaseIs('final-poster')) {
      event.preventDefault();
      skipScene();
    }
  });

  function glow(ctx, x, y, radius, colour) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, colour);
    light.addColorStop(1, '#0000');
    ctx.fillStyle = light;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }

  function fitArt(ctx, image, x, y, width, height) {
    const scale = Math.min(width/image.naturalWidth, height/image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, x+(width-w)/2, y+(height-h)/2, w, h);
  }

  function paintPoster(ctx, image, teams) {
    ctx.fillStyle = '#080a0d';
    ctx.fillRect(0,0,1600,900);
    glow(ctx,800,312,640,'#29394a');
    glow(ctx,250,560,400,'#79845252');
    glow(ctx,1350,560,400,'#8e4c374d');
    ctx.shadowColor = '#020305';
    ctx.shadowBlur = 30;
    fitArt(ctx,image,424,146,752,564);
    if (scene.classList.contains('custom-captains')) {
      const captains = [...customCaptains.querySelectorAll('img')];
      if (captains.length === 2) {
        fitArt(ctx,captains[0],465,170,290,490);
        fitArt(ctx,captains[1],845,170,290,490);
      }
    }
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eee5ce';
    ctx.font = 'bold 49px Georgia';
    ctx.fillText('BOBRS BATTLE',800,86);
    ctx.fillStyle = '#c6ae84';
    ctx.font = 'bold 18px Georgia';
    ctx.fillText('P A R T   4',800,118);

    const teamColors = ['#b7c77a', '#e2a767'];
    teams.forEach((team, side) => {
      const start = side ? 1203 : 32;
      team.forEach((art,index) => {
        const x = start + (index < 3 ? 121*index : 61+121*(index-3));
        const y = index < 3 ? 243 : 420;
        glow(ctx,x+60,y+80,84,(palette[roster[side][index].id]?.[0] ?? '#bba07b')+'56');
        fitArt(ctx,art,x+6,y,108,159);
      });
      ctx.strokeStyle = teamColors[side]+'66';
      ctx.beginPath();
      ctx.moveTo(start,780);
      ctx.lineTo(start+365,780);
      ctx.stroke();
      ctx.fillStyle = teamColors[side];
      ctx.font = 'bold 24px Georgia';
      ctx.fillText(BobrsBalance.captains[side].name,start+148,824);
      ctx.fillStyle = '#f0e2c6';
      ctx.font = 'bold 39px Georgia';
      ctx.fillText(BobrsBalance.teamScore(roster[side], side),start+236,826);
    });

    glow(ctx,711,757,167,'#b4c37a45');
    glow(ctx,889,757,167,'#e6a33350');
    const metal = ctx.createLinearGradient(0,716,0,790);
    metal.addColorStop(0,'#fff3d4');
    metal.addColorStop(.31,'#cab58b');
    metal.addColorStop(.53,'#79614a');
    metal.addColorStop(.70,'#e9d8b1');
    metal.addColorStop(1,'#ae8b61');
    ctx.shadowColor = '#000';
    ctx.shadowOffsetY = 5;
    ctx.shadowBlur = 14;
    ctx.fillStyle = metal;
    ctx.font = 'italic bold 96px Georgia';
    ctx.fillText('VS',800,792);
  }

  async function exportPoster(width) {
    if (!phaseIs('final-poster') || exporting) return;
    exporting = true;
    exports.forEach(button => button.disabled = true);
    feedback.hidden = true;
    const current = session;
    const images = sidePanels.map(panel => [...panel.querySelectorAll('.clash-pick img')]);
    try {
      await Promise.all([finalFrame, ...customCaptains.querySelectorAll('img'), ...images.flat()].map(image => image.decode()));
      if (current !== session) return;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = width * 9 / 16;
      const ctx = canvas.getContext('2d');
      ctx.scale(width / 1600, width / 1600);
      paintPoster(ctx, finalFrame, images);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error('PNG недоступен');
      if (current !== session) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Bobrs-Battle-Part-4-VS-${width}x${width*9/16}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url),20000);
    } catch (error) {
      if (current !== session) return;
      feedback.textContent = error.name === 'SecurityError'
        ? 'Для сохранения PNG откройте игру из официальной офлайн-сборки.'
        : 'Не удалось сохранить постер. Повторите попытку.';
      feedback.hidden = false;
    } finally {
      exporting = false;
      exports.forEach(button => button.disabled = false);
    }
  }

  exports[0].addEventListener('click', () => exportPoster(2560));
  exports[1].addEventListener('click', () => exportPoster(3840));
  window.BobrsUltimateVS = {prepare, start, reset, leave, back};
})();
