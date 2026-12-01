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
  function prepare() {
    preload ??= Promise.all([warmArt(original), warmArt(successor)]).catch(error => {
      console.warn('Rebirth portraits unavailable:', error);
      return null;
    });
    return preload;
  }

  // This clock advances only while the scene is visible. Timed cues and words share it.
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
        update(0,0);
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

  function speak(caption, actor, lineIndex, animate) {
    const paragraphs = window.chronosCinema.prepare(caption,lines[lineIndex]);
    if (lineIndex===1) caption.lastElementChild.classList.add('rebirth-verdict');
    const words = paragraphs.map(line => line.map(word => word.textContent));
    const {cues,duration} = speechPlan(words,lineIndex===1);
    const elements = paragraphs.flat();
    caption.setAttribute('aria-label',actor+ '. '+lines[lineIndex].join(' '));
    let cursor = 0;

    return animate(duration,time => {
      while (cursor<cues.length && cues[cursor].at<=time) {
        const word = elements[cursor++];
        word.classList.add('spoken');
        word.removeAttribute('aria-hidden');
      }
    });
  }

  async function play(signal) {
    const overlay = document.createElement('section');
    overlay.id = 'rebirth';
    overlay.tabIndex = -1;
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label','Перерождение Хроноса');
    overlay.innerHTML = '<div class="rebirth-dark"></div><div class="rebirth-plate"><img alt=""><canvas aria-hidden="true"></canvas></div><div class="rebirth-dialog"><h2 aria-hidden="true">Бананчик</h2><div class="rebirth-captions"></div></div>';
    const stage = overlay.querySelector('.rebirth-plate');
    const caption = overlay.querySelector('.rebirth-captions');
    const img = stage.querySelector('img');
    const animate = clock(signal);
    const doc = document.documentElement;
    let light;

    document.body.append(overlay);
    doc.classList.add('rebirth-lock');
    overlay.focus({preventScroll:true});
    try {
      const [art] = await Promise.all([
        prepare(),
        animate(1750,(_,f)=>overlay.style.setProperty('--black',String(ramp(0,1,f)))),
      ]);
      if (!art || signal.aborted) return;
      light = effects(stage.querySelector('canvas'),reduced.matches);
      light.draw(0,0,0,0);
      overlay.dataset.rebirthPhase = 'chronos';
      img.src = art[0].src;
      await animate(1650,(_,f)=>stage.style.opacity = ramp(0,1,f));
      await speak(caption,'Хронос',0,animate);
      caption.replaceChildren();

      overlay.dataset.rebirthPhase = 'transformation';
      await animate(7000,ms => {
        const t = ms/1000;
        const fill = ramp(0,3.98,t)*(1-ramp(5.02,6.98,t));
        const burst = ramp(4.10,4.76,t)*(1-ramp(4.85,5.75,t));
        light.draw(t,fill,burst,0);
        if (t>=4.83 && img.src!==art[1].src) img.src = art[1].src;
      });

      overlay.dataset.rebirthPhase = 'bananchik';
      await animate(980,(ms,f)=>{
        overlay.style.setProperty('--name',String(ramp(0,1,f)));
        light.draw(7+ms/1000,0,0,.8*f);
      });
      const glimmer = new AbortController();
      const stopGlimmer = () => glimmer.abort();
      signal.addEventListener('abort',stopGlimmer,{once:true});
      const ambience = clock(glimmer.signal)(60000,ms=>light.draw(8+ms/1000,0,0,.8)).catch(()=>{});
      try {
        await speak(caption,'Бананчик',1,animate);
      } finally {
        stopGlimmer();
        signal.removeEventListener('abort',stopGlimmer);
        await ambience;
      }
      caption.replaceChildren();
      overlay.dataset.rebirthPhase = 'departure';
      await animate(1900,(ms) => {
        const t = ms/1000;
        const glow = ramp(0,.84,t)*(1-ramp(1.05,1.9,t));
        stage.style.opacity = String(1-ramp(.86,1.88,t));
        overlay.style.setProperty('--name',String(1-ramp(0,.60,t)));
        light.draw(9+t,glow*.92,glow*.47,.45);
      });
      overlay.dataset.rebirthPhase = 'return';
      await animate(1400,(_,f)=>overlay.style.setProperty('--black',String(1-ramp(0,1,f))));
    } finally {
      light?.dispose();
      preload = null;
      doc.classList.remove('rebirth-lock');
      overlay.remove();
    }
  }

  window.chronosRebirth = {prepare,play};
  if (typeof module !== 'undefined') module.exports = {speechPlan,lines};
})();
