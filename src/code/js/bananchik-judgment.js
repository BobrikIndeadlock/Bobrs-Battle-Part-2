(() => {
  'use strict';

  const events = [
    {
      id: 'mistakes',
      pair: ['preset-3', 'preset-4'],
      line: 'Поразительно… Даже после того, как я лично преподал вам урок, вы вновь повторяете свои ошибки. Впрочем, на этот раз я не стану вам препятствовать. Докажите, что тогда я ошибался на ваш счёт.',
    },
    {
      id: 'rulers',
      pair: ['preset-11', 'preset-12'],
      line: 'Какая восхитительная ирония. Когда-то я наблюдал, как вы сражались за право называться величайшими. А теперь оба преклонились перед другим властителем. Неужели это всё, что осталось от вашего былого величия?',
    },
    {
      id: 'warning',
      remaining: 2,
      line: 'Когда я предстал перед вами в своём истинном облике, я даровал вам возможность превзойти самих себя. Ваши приготовления почти завершены. Надеюсь, мне не придётся вновь сожалеть о своём великодушии.',
    },
    {
      id: 'verdict',
      remaining: 0,
      line: 'Веками я наблюдал за противостояниями смертных. Я повелевал временем, менял ход ваших битв и исправлял ваши жалкие ошибки. Но сегодня я не стану вмешиваться. Ваша судьба принадлежит вам, а ваше зрелище — мне.',
    },
  ];
  const verdict = 'РАЗВЛЕКИТЕ МЕНЯ, СМЕРТНЫЕ.';
  const deadlockFinale = Object.freeze({
    id: 'deadlock-finale',
    line: 'Вы избрали своих союзников и определили свои орудия. Больше вам не за чем скрываться. Теперь я увижу, чего вы действительно стоите. Не разочаруйте меня, смертные.',
    coda: 'ДА НАЧНЁТСЯ ЗРЕЛИЩЕ',
  });

  function reached(event, teams, remaining, restoring) {
    if (event.pair) return teams.some(team =>
      event.pair.every(id => team.some(card => card.id === id)));
    return restoring ? remaining <= event.remaining : remaining === event.remaining;
  }

  function speechPlan(words, hold = 2000, wordGap = 340) {
    let at = 0;
    const cues = words.map(word => {
      const cue = {word, at};
      if (word.endsWith('…') || word.endsWith('...')) at += 2000;
      else if (word.endsWith(',')) at += 1500;
      else if (/[.!?]$/.test(word)) at += 1000;
      else at += wordGap;
      return cue;
    });
    return {cues, duration: cues.at(-1).at + hold};
  }

  function pauseMotion(element, filter) {
    const animations = (element.getAnimations?.({subtree: true}) ?? []).filter(animation =>
      filter(animation) && animation.playState === 'running');
    animations.forEach(animation => animation.pause());
    return () => {
      for (const animation of animations) {
        if (animation.playState === 'paused' && animation.effect?.target?.isConnected) animation.play();
      }
    };
  }

  // Existing CSS and the ward's canvas observer pause when the arena becomes inert.
  // Active transitions and WAAPI animations retain their current times too.
  function pauseArena(arena) {
    const resume = pauseMotion(arena, animation => !('animationName' in animation));
    const wasInert = arena.inert;
    arena.inert = true;
    return () => {
      arena.inert = wasInert;
      resume();
    };
  }

  async function show(queue, arena, signal) {
    const {clock, mountScene, ramp, revealWords, playVoice, prepareBananchik} = window.chronosRebirth.cinema;
    const art = await prepareBananchik();
    if (signal.aborted) return;

    const sceneController = new AbortController();
    const sceneSignal = sceneController.signal;
    const abortScene = () => sceneController.abort(signal.reason);
    if (signal.aborted) abortScene();
    else signal.addEventListener('abort', abortScene, {once: true});
    const animate = clock(sceneSignal);
    const previousFocus = document.activeElement;
    const resume = pauseArena(arena);
    const {overlay, stage, caption, img, canvas, close} = mountScene('Бананчик', 'judgment-scene');
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'judgment-skip';
    skip.textContent = 'Пропустить сцену';
    skip.addEventListener('click', () => sceneController.abort('skipped'));
    overlay.append(skip);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const audio = window.BobrsAudio;
    const variant = id => 'bananchik-' + window.BobrsAudioScore.judgmentVariants[id];
    const voice = audio?.hold('story','quiet',sceneSignal);
    if(audio)audio.prime(['bananchik-motif',...queue.map(event=>variant(event.id)),
      'bananchik-deadlock-accent']);
    let light;
    let resumeWords;
    function visibility() {
      if (document.hidden && !resumeWords) {
        resumeWords = pauseMotion(overlay, () => true);
      } else if (!document.hidden && resumeWords) {
        resumeWords();
        resumeWords = undefined;
      }
    }
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        sceneController.abort('skipped');
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        skip.focus({preventScroll: true});
      }
    });
    document.addEventListener('visibilitychange', visibility);
    let lightTime = 0;
    const lit = (duration, frame) => {
      const start = lightTime;
      return animate(duration, (ms, fraction) => {
        lightTime = start + ms / 1000;
        light.draw(lightTime, 0, 0, .66);
        frame?.(ms, fraction);
      });
    };

    function speak(line, hold, fade, last = false) {
      const paragraphs = window.chronosCinema.prepare(caption, [line]);
      caption.setAttribute('aria-label', line);
      caption.classList.toggle('judgment-verdict', last);
      caption.style.opacity = '1';
      const plan = speechPlan(paragraphs.flat().map(word => word.textContent), hold, last ? 760 : 340);
      return revealWords(paragraphs, plan, lit, ms => {
        if (fade) caption.style.opacity = String(1 - ramp(plan.duration - 780, plan.duration - 340, ms));
      });
    }

    try {
      overlay.dataset.judgmentPhase = 'darkening';
      await animate(reduced ? 350 : 1450, (_, f) => {
        overlay.style.setProperty('--black', String(ramp(0, 1, f)));
      });
      overlay.dataset.rebirthPhase = 'bananchik';
      overlay.dataset.judgmentPhase = 'appearance';
      if(audio && queue.length)voice?.set(variant(queue[0].id));
      light = window.createRebirthLight(canvas, reduced);
      art.alt = '';
      art.style.opacity = '0';
      img.replaceWith(art);
      stage.style.opacity = '1';

      await animate(reduced ? 550 : 1750, (ms, f) => {
        lightTime = ms / 1000;
        const glow = ramp(0, .45, f) * (1 - ramp(.48, 1, f));
        light.draw(lightTime, glow * .33, glow * .12, ramp(0, 1, f) * .66);
        art.style.opacity = String(ramp(.21, .86, f));
        overlay.style.setProperty('--name', String(ramp(.63, 1, f)));
      });

      while (queue.length) {
        const {id, line, coda} = queue.shift();
        overlay.dataset.judgmentEvent = id;
        if(audio)voice?.set(variant(id));
        overlay.dataset.judgmentPhase = 'monologue';
        const final = id === 'verdict' || !!coda;
        function enterCoda() {
          overlay.dataset.judgmentPhase = 'verdict';
          caption.classList.add('judgment-verdict');
          if (coda) audio?.cue('bananchik-deadlock-accent', 'story', sceneSignal);
        }

        caption.classList.remove('judgment-verdict');
        caption.style.opacity = '1';
        const start = lightTime;
        const voiced = await playVoice(caption, id, lit, sceneSignal, {
          onFrame(ms) {
            lightTime = start + ms / 1000;
            light.draw(lightTime, 0, 0, .66);
          },
          onCoda: final ? enterCoda : undefined,
        });
        if (voiced) {
          if (queue.length) {
            await lit(440, (_, fraction) => { caption.style.opacity = String(1 - fraction); });
          }
        } else {
          await speak(line, final ? 3000 : 2000, final || queue.length > 0);
          if (final) {
            enterCoda();
            await speak(coda ?? verdict, 2100, false, true);
          }
        }
      }

      overlay.dataset.judgmentPhase = 'departure';
      voice?.set('quiet');
      overlay.dataset.rebirthPhase = 'departure';
      await animate(reduced ? 460 : 1790, (ms, f) => {
        const glow = ramp(0, .43, f) * (1 - ramp(.52, 1, f));
        light.draw(lightTime + ms / 1000, glow * .57, glow * .21, .66 * (1 - f));
        stage.style.opacity = String(1 - ramp(.39, 1, f));
        overlay.style.setProperty('--name', String(1 - ramp(0, .59, f)));
      });
      overlay.dataset.rebirthPhase = 'return';
      overlay.dataset.judgmentPhase = 'return';
      await animate(reduced ? 350 : 1340, (_, f) => {
        overlay.style.setProperty('--black', String(1 - ramp(0, 1, f)));
      });
    } catch (error) {
      if (sceneSignal.reason !== 'skipped') throw error;
    } finally {
      // The decoded portrait is shared with the introduction. Retain the image alone.
      voice?.release();
      document.removeEventListener('visibilitychange', visibility);
      signal.removeEventListener('abort', abortScene);
      art.remove();
      art.style.removeProperty('opacity');
      light?.dispose();
      close();
      resume();
      if (!signal.aborted && previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
    }
  }

  function create() {
    const shown = new Set();
    const queue = [];
    return {
      enqueue(teams, remaining) {
        for (const event of events) {
          if (!shown.has(event.id) && reached(event, teams, remaining, false)) {
            shown.add(event.id);
            queue.push(event);
          }
        }
        return queue.length > 0;
      },
      reset() {
        shown.clear();
        queue.length = 0;
      },
      restore(teams, remaining) {
        // A settled online snapshot has already passed these scenes. An in-flight
        // pick still plays through its regular action against the prior snapshot.
        for (const event of events) {
          if (reached(event, teams, remaining, true)) shown.add(event.id);
        }
      },
      async play(arena, signal) {
        try {
          await show(queue, arena, signal);
        } finally {
          queue.length = 0;
        }
      },
    };
  }

  if (typeof module !== 'undefined') module.exports = {create, events, speechPlan, verdict, deadlockFinale};
  else window.bananchikJudgment = {create, playDeadlockFinale: (arena, signal) =>
    show([deadlockFinale], arena, signal)};
})();
