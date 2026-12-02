(() => {
  'use strict';

  const element = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const art = (src, name) => {
    const image = new Image();
    image.src = src;
    image.alt = name;
    image.decoding = 'async';
    return image;
  };
  const captions = (person, hero) => {
    const names = element('span', 'dl-pair-names');
    names.append(element('strong', '', person.name), element('span', '', hero?.name ?? 'Герой не назначен'));
    return names;
  };

  function create(controlsRoot, finalRoot, confirm) {
    const {size, valid} = BobrsDeadlockLineup;
    let tentative, selection, previous;
    function reset() {
      tentative = [Array(size).fill(null), Array(size).fill(null)];
      selection = [null, null];
      previous = null;
      controlsRoot.replaceChildren();
      finalRoot.replaceChildren();
    }
    reset();

    function lineup({teams, picks, confirmed, canEdit}) {
      previous = {teams, picks, confirmed, canEdit};
      const restoreFocus = document.activeElement?.dataset.lineupKey;
      controlsRoot.replaceChildren();
      teams.forEach((team, side) => {
        const panel = element('section', 'dl-lineup-team');
        panel.dataset.paletteSide = side;
        const assigned = confirmed[side] ?? tentative[side];
        const ready = Boolean(confirmed[side]);
        const editable = !ready && canEdit(side);
        panel.append(element('h3', '', team[0].name),
          element('p', 'dl-lineup-state', ready ? 'Распределение подтверждено' :
            editable ? 'Выберите героя, затем участника.' : 'Ожидаем решения капитана'));
        const people = element('div', 'dl-lineup-people');
        const choices = element('div', 'dl-lineup-heroes');
        team.forEach((person, slot) => {
          const hero = picks[side].find(candidate => assigned[slot] === candidate.id);
          const target = element('button', 'dl-lineup-person');
          target.type = 'button';
          target.dataset.lineupKey = side+'-person-'+slot;
          target.disabled = !editable || selection[side] === null;
          target.append(art(person.image, ''), captions(person, hero));
          if (hero) target.append(art(hero.image, ''));
          target.onclick = () => {
            const id = selection[side];
            const prior = assigned.indexOf(id);
            if (prior !== -1) assigned[prior] = null;
            assigned[slot] = id;
            window.BobrsAudio?.cue('dl-assign');
            selection[side] = null;
            lineup(previous);
            controlsRoot.querySelector('[data-lineup-key="'+side+'-hero-'+id+'"]')?.focus({preventScroll: true});
          };
          people.append(target);
        });
        picks[side].forEach(hero => {
          const choice = element('button', 'dl-lineup-hero');
          choice.type = 'button';
          choice.dataset.lineupKey = side+'-hero-'+hero.id;
          choice.disabled = !editable;
          choice.classList.toggle('is-assigned', assigned.includes(hero.id));
          choice.setAttribute('aria-pressed', String(selection[side] === hero.id));
          choice.append(art(hero.image, ''), element('span', '', hero.name));
          choice.onclick = () => {
            selection[side] = selection[side] === hero.id ? null : hero.id;
            lineup(previous);
          };
          choices.append(choice);
        });
        panel.append(choices, people);
        const confirmButton = element('button', 'dl-btn', 'Подтвердить распределение');
        confirmButton.type = 'button';
        confirmButton.dataset.lineupKey = side+'-confirm';
        confirmButton.disabled = !editable || !valid(assigned, picks[side].map(hero => hero.id));
        confirmButton.onclick = () => confirm(side, [...assigned]);
        if (!ready) panel.append(confirmButton);
        controlsRoot.append(panel);
      });
      if (restoreFocus) controlsRoot.querySelector('[data-lineup-key="'+restoreFocus+'"]')?.focus({preventScroll: true});
    }

    function present({teams, assigned, bans, scores}) {
      const vs = element('div', 'dl-result-vs', 'VS');
      vs.setAttribute('aria-label', 'Противостояние');
      finalRoot.replaceChildren(vs);
      teams.forEach((team, side) => {
        const section = element('article', 'dl-result-team');
        section.dataset.paletteSide = side;
        const title = element('header', 'dl-result-title');
        title.append(element('h3', '', team[0].name),
          element('p', '', scores[side]+' очков в первом драфте'));
        section.append(title);
        team.forEach((person, slot) => {
          const hero = assigned[side][slot];
          const pair = element('figure', 'dl-result-pair'+(slot === 0 ? ' captain-pair' : ''));
          pair.append(art(person.image, ''), art(hero.image, ''), captions(person, hero));
          section.append(pair);
        });
        const blocked = element('footer', 'dl-result-bans');
        blocked.append(element('span', '', 'Баны'));
        for (const hero of bans[side]) {
          const portrait = art(hero.image, hero.name);
          portrait.title = hero.name;
          blocked.append(portrait);
        }
        section.append(blocked);
        finalRoot.append(section);
      });
    }
    return {reset, lineup, present};
  }

  window.BobrsDeadlockResults = {create};
})();
