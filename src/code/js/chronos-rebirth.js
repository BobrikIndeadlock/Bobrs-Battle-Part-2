(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const original = 'media/images/chronos.png';
  const successor = 'media/chronos/bananchik.png';
  const effects = window.createRebirthLight;
  const lines = [
    [
      'Ничтожества,',
      'ваша предыдущая битва не смогла стать даже интересной рекламой,',
      'в этот раз я действительно разочарован.',
    ],
    [
      'В этот раз у вас будет всё для того, чтобы меня развлечь,',
      'если даже так у вас этого не выйдет,',
      'кара будет неизбежна.',
    ],
  ];

  function warmArt(path) {
    const image = new Image();
    image.src = path;
    return image.decode().then(() => image);
  }

  let preload;
  let bananchikArt;
  function prepareBananchik() {
    bananchikArt ??= warmArt(successor).catch(error => {
      bananchikArt = null;
      throw error;
    });
    return bananchikArt;
  }

  function prepare() {
    preload ??= Promise.all([warmArt(original), prepareBananchik()]).catch(error => {
      console.warn('Rebirth portraits unavailable:', error);
      return null;
    });
    return preload;
  }

  // Visual transitions and text-only cues pause while the scene is hidden.
  function clock(signal) {
    return function animate(duration, update = () => {}) {
      return new Promise((resolve, reject) => {
        let start = document.hidden ? undefined : performance.now();
        let progress = 0;
        let request;
        function detach() {
          cancelAnimationFrame(request);
          signal.removeEventListener('abort', abort);
          document.removeEventListener('visibilitychange', visibility);
        }
        function abort() {
          detach();
          reject(signal.reason);
        }
        function draw(now) {
          if (start === undefined) start = now-progress;
          if (!document.hidden) {
            progress = Math.max(0,Math.min(duration,now-start));
            try {
              update(progress,progress/duration);
            } catch (error) {
              detach();
              reject(error);
              return;
            }
          }
          if (progress === duration) {
            detach();
            resolve();
          } else request = requestAnimationFrame(draw);
        }
        function visibility() {
          start = undefined;
          cancelAnimationFrame(request);
          if (!document.hidden) request = requestAnimationFrame(draw);
        }
        if (signal.aborted) { abort(); return; }
        signal.addEventListener('abort',abort,{once:true});
        document.addEventListener('visibilitychange',visibility);
        try {
          update(0,0);
        } catch (error) {
          detach();
          reject(error);
          return;
        }
        if (!document.hidden) request = requestAnimationFrame(draw);
      });
    };
  }

  const ramp = (start,end,value) => {
    const t = Math.min(1,Math.max(0,(value-start)/(end-start)));
    return t*t*(3-2*t);
  };

  function speechPlan(paragraphs, slowLastLine) {
    const cues = [];
    let at = 0;
    for (const [line,words] of paragraphs.entries()) {
      for (const word of words) {
        cues.push({word,at});
        if (word.endsWith(',')) at += 1500;
        else at += slowLastLine && line === paragraphs.length-1 ? 640 : 340;
      }
    }
    return {cues,duration:cues.at(-1).at+2000};
  }

  async function speak(caption, lineIndex, animate, signal, onFrame) {
    const id = lineIndex === 0 ? 'rebirth-chronos' : 'rebirth-bananchik';
    const options = {onFrame, verdict: lineIndex === 1};
    if (await playVoice(caption, id, animate, signal, options)) return;
    const paragraphs = window.chronosCinema.prepare(caption, lines[lineIndex]);
    if (options.verdict) caption.lastElementChild.classList.add('rebirth-verdict');
    const words = paragraphs.map(line => line.map(word => word.textContent));
    return revealWords(paragraphs, speechPlan(words, options.verdict), animate, onFrame);
  }

  function revealWord(word) {
    word.classList.add('spoken');
    word.removeAttribute('aria-hidden');
  }

  function revealWords(paragraphs, {cues,duration}, animate, onFrame) {
    const elements = paragraphs.flat();
    let cursor = 0;

    return animate(duration,time => {
      onFrame?.(time);
      while (cursor<cues.length && cues[cursor].at<=time) revealWord(elements[cursor++]);
    });
  }

  async function playVoice(caption, id, animate, signal, {onFrame, verdict, onCoda} = {}) {
    const voice = window.BobrsSceneVoice;
    const track = voice?.tracks[id];
    if (!track) {
      caption.classList.remove('voice-captions');
      return false;
    }

    const paragraphs = window.chronosCinema.prepare(caption,
      track.paragraphs.map(words => words.map(([, , text]) => text).join(' ')));
    caption.classList.add('voice-captions');
    if (verdict) caption.lastElementChild.classList.add('rebirth-verdict');

    const cues = track.paragraphs.flat();
    const elements = paragraphs.flat();
    const codaStart = onCoda ? cues.length - paragraphs.at(-1).length : -1;
    const coda = codaStart > 0 ? caption.lastElementChild : null;
    if (coda) coda.hidden = true;
    let cursor = 0;
    let speechTime = 0;

    function reveal(time) {
      speechTime = time;
      while (cursor < cues.length && cues[cursor][0] <= time) {
        if (coda && cursor === codaStart) {
          for (const paragraph of [...caption.children].slice(0, -1)) paragraph.remove();
          coda.hidden = false;
          onCoda();
        }
        revealWord(elements[cursor++]);
      }
      onFrame?.(time * 1000);
    }

    if (!await voice.play(id, reveal, signal)) {
      // Keep a readable transcript available after a media or autoplay failure.
      if (coda && cursor < codaStart) {
        reveal(cues[codaStart - 1][0]);
        await animate(Math.max(1800, codaStart * 210));
      }
      reveal(cues.at(-1)[0]);
      const wordsLeft = coda ? paragraphs.at(-1).length : cues.length;
      await animate(Math.max(2000, wordsLeft * 210), ms => onFrame?.(speechTime * 1000 + ms));
    }
    return true;
  }

  function mountScene(label, className = '') {
    const overlay = document.createElement('section');
    overlay.id = 'rebirth';
    overlay.tabIndex = -1;
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label',label);
    if (className) overlay.className = className;
    overlay.innerHTML = '<div class="rebirth-dark"></div><div class="rebirth-plate"><img alt=""><canvas aria-hidden="true"></canvas></div><div class="rebirth-dialog"><h2 aria-hidden="true">Бананчик</h2><div class="rebirth-captions"></div></div>';
    const stage = overlay.querySelector('.rebirth-plate');
    const caption = overlay.querySelector('.rebirth-captions');
    const img = stage.querySelector('img');
    const canvas = stage.querySelector('canvas');
    const doc = document.documentElement;
    document.body.append(overlay);
    doc.classList.add('rebirth-lock');
    overlay.focus({preventScroll:true});
    return {
      overlay, stage, caption, img, canvas,
      close() {
        doc.classList.remove('rebirth-lock');
        overlay.remove();
      },
    };
  }

  async function play(signal) {
    const {overlay, stage, caption, img, canvas, close} = mountScene('Перерождение Хроноса');
    const sceneController = new AbortController();
    const sceneSignal = sceneController.signal;
    const abortScene = () => sceneController.abort(signal.reason);
    if (signal.aborted) abortScene();
    else signal.addEventListener('abort', abortScene, {once: true});
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'rebirth-skip';
    skip.textContent = 'Пропустить сцену';
    skip.addEventListener('click', () => sceneController.abort('skipped'));
    overlay.append(skip);
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        sceneController.abort('skipped');
      }
    });
    const animate = clock(sceneSignal);
    const audio = window.BobrsAudio;
    const voice = audio?.hold('story','quiet',sceneSignal);
    let turning = false;
    let light;
    try {
      const [art] = await Promise.all([
        prepare(),
        animate(1750,(_,f)=>overlay.style.setProperty('--black',String(ramp(0,1,f)))),
      ]);
      if (!art || signal.aborted) return;
      light = effects(canvas,reduced.matches);
      light.draw(0,0,0,0);
      overlay.dataset.rebirthPhase = 'chronos';
      voice?.set('chronos');
      img.src = art[0].src;
      await animate(1650,(_,f)=>stage.style.opacity = ramp(0,1,f));
      await speak(caption,0,animate,sceneSignal);
      caption.replaceChildren();

      overlay.dataset.rebirthPhase = 'transformation';
      voice?.set('bananchik-reveal');
      await animate(7000,ms => {
        const t = ms/1000;
        const fill = ramp(0,3.98,t)*(1-ramp(5.02,6.98,t));
        const burst = ramp(4.10,4.76,t)*(1-ramp(4.85,5.75,t));
        light.draw(t,fill,burst,0);
        if (t>=4.83 && img.src!==art[1].src) img.src = art[1].src;
        if (t>=4.83 && !turning) {
          turning = true;
          audio?.cue('bananchik-apex','story',sceneSignal);
        }
      });

      overlay.dataset.rebirthPhase = 'bananchik';
      await animate(980,(ms,f)=>{
        overlay.style.setProperty('--name',String(ramp(0,1,f)));
        light.draw(7+ms/1000,0,0,.8*f);
      });
      await speak(caption,1,animate,sceneSignal,ms=>light.draw(8+ms/1000,0,0,.8));
      caption.replaceChildren();
      overlay.dataset.rebirthPhase = 'departure';
      voice?.set('quiet');
      await animate(1900,(ms) => {
        const t = ms/1000;
        const glow = ramp(0,.84,t)*(1-ramp(1.05,1.9,t));
        stage.style.opacity = String(1-ramp(.86,1.88,t));
        overlay.style.setProperty('--name',String(1-ramp(0,.60,t)));
        light.draw(9+t,glow*.92,glow*.47,.45);
      });
      overlay.dataset.rebirthPhase = 'return';
      await animate(1400,(_,f)=>overlay.style.setProperty('--black',String(1-ramp(0,1,f))));
    } catch (error) {
      if (sceneSignal.reason !== 'skipped') throw error;
    } finally {
      signal.removeEventListener('abort', abortScene);
      voice?.release();
      light?.dispose();
      preload = null;
      close();
    }
  }

  window.chronosRebirth = {
    prepare,play,
    cinema: {clock,mountScene,ramp,revealWords,playVoice,prepareBananchik},
  };
  if (typeof module !== 'undefined') module.exports = {speechPlan,lines};
})();
