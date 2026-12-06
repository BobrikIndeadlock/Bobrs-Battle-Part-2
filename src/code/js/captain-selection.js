(() => {
  'use strict';

  const balance = window.BobrsBalance;
  if (!balance) return;
  const original = balance.originalCaptains;
  const candidates = [
    ...original.map((captain, index) => ({ key: `captain-${index}`, captain })),
    ...balance.players.map(player => ({
      key: player.id,
      captain: Object.freeze({
        name: player.name,
        id: player.id,
        image: player.image,
        cost: player.cost,
        genitive: `капитана «${player.name}»`,
      }),
    })),
  ];
  const byKey = new Map(candidates.map(candidate => [candidate.key, candidate]));
  const originalCoinImages = [...document.querySelectorAll('#dlCoin .dl-face img')].map(image => image.getAttribute('src'));
  let selected = null;
  const randomIndex = length => {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % length;
  };

  function paint() {
    for (const [side, captain] of balance.captains.entries()) {
      const frame = document.getElementById(`cap${side}`);
      const portrait = document.getElementById(`portrait${side}`);
      if (portrait) {
        portrait.src = captain.image;
        portrait.alt = `Карточка ${captain.name}`;
      }
      if (frame) {
        const name = frame.querySelector('.captain-name');
        const tally = frame.querySelector('.balanced-tally strong');
        if (name) name.textContent = captain.name;
        if (tally) tally.textContent = captain.name;
      }
      const deadlock = document.getElementById(`dlTeam${side}`);
      const deadlockPortrait = document.getElementById(`dlCap${side}`);
      if (deadlock?.querySelector('h2')) deadlock.querySelector('h2').textContent = captain.name;
      if (deadlockPortrait) {
        deadlockPortrait.src = captain.image;
        deadlockPortrait.alt = captain.name;
      }
      const clashTeam = document.querySelector(`#finish .clash-team[data-team="${side}"]`);
      if (clashTeam) {
        clashTeam.setAttribute('aria-label', `Команда ${captain.name}`);
        const heading = clashTeam.querySelector('h2');
        if (heading?.firstChild?.nodeType === Node.TEXT_NODE) heading.firstChild.textContent = `${captain.name} `;
      }
    }
    const footer = document.querySelector('.footer-help');
    if (footer) footer.textContent = `BOBRS BATTLE · ${balance.captains[0].name} VS ${balance.captains[1].name}`;
    const legend = document.querySelector('.dl-coin-legend');
    if (legend) legend.textContent = `Орёл — ${balance.captains[1].name} · Решка — ${balance.captains[0].name}`;
    const coinFaces = document.querySelectorAll('#dlCoin .dl-face');
    const customPair = balance.captains.some((captain, side) => captain.id !== original[side].id);
    for (const [index, face] of coinFaces.entries()) {
      const image = face.querySelector('img');
      if (!image) continue;
      const captain = balance.captains[1 - index];
      const { name } = captain;
      const customCoin = customPair || captain.id === 'captain-0';
      image.alt = `${index === 0 ? 'Орёл' : 'Решка'} — ${name}`;
      image.src = customCoin ? balance.captains[index === 0 ? 1 : 0].image : originalCoinImages[index];
      face.classList.toggle('dynamic-coin-face', Boolean(customCoin));
      let caption = face.querySelector('.dynamic-coin-caption');
      if (customCoin) {
        if (!caption) {
          caption = document.createElement('span');
          caption.className = 'dynamic-coin-caption';
          face.append(caption);
        }
        caption.textContent = `${index === 0 ? 'ОРЁЛ' : 'РЕШКА'} · ${name}`;
      } else caption?.remove();
    }
  }

  function valid(keys) {
    return Array.isArray(keys) && keys.length === 2 && keys[0] !== keys[1] &&
      keys.every(key => typeof key === 'string' && byKey.has(key));
  }

  function apply(keys) {
    if (!valid(keys)) return false;
    if (selected?.[0] === keys[0] && selected?.[1] === keys[1]) return true;
    balance.captains.splice(0, 2, ...keys.map(key => byKey.get(key).captain));
    selected = [...keys];
    paint();
    document.body?.classList.add('captains-selected');
    const play = document.getElementById('lobbyPlay');
    if (play) play.hidden = true;
    const draft = document.getElementById('lobbyDraft');
    if (draft) draft.hidden = false;
    const book = document.getElementById('book');
    if (book && window.BobrsNewDraft?.phase() === 'idle') {
      book.disabled = false;
      book.tabIndex = -1;
    }
    document.dispatchEvent(new Event('captains:chosen'));
    return true;
  }

  window.BobrsCaptainSelection = Object.freeze({
    candidates: Object.freeze(candidates.map(({ key, captain }) => Object.freeze({ key, name: captain.name, image: captain.image, cost: captain.cost }))),
    apply, valid,
    current: () => selected ? [...selected] : null,
    ready: () => selected !== null,
  });

  paint();
  const stage = document.getElementById('intro-stage');
  if (!stage) return;
  const book = document.getElementById('book');
  if (book) book.disabled = true;
  const guest = new URLSearchParams(location.hash.slice(1)).has('hospital');
  if (guest) return;

  const play = document.createElement('button');
  play.id = 'lobbyPlay';
  play.type = 'button';
  play.textContent = 'Играть';
  play.hidden = true;
  document.querySelector('.arena')?.prepend(play);

  const draft = document.createElement('button');
  draft.id = 'lobbyDraft';
  draft.type = 'button';
  draft.textContent = 'Драфт';
  draft.hidden = true;
  document.querySelector('.arena')?.prepend(draft);
  draft.addEventListener('click', () => document.getElementById('book')?.click());

  const dialog = document.createElement('dialog');
  dialog.id = 'captainSelection';
  dialog.setAttribute('aria-labelledby', 'captainSelectionTitle');
  dialog.innerHTML = `
    <div class="captain-selection-inner">
      <p class="captain-selection-kicker">BOBRS BATTLE · PART 4</p>
      <h2 id="captainSelectionTitle">Кто возглавит две стороны?</h2>
      <div class="captain-selection-sides" role="group" aria-label="Стороны битвы">
        <button type="button" class="captain-selection-side" data-side="0" aria-pressed="true">Левая сторона <strong>Выберите капитана</strong></button>
        <button type="button" class="captain-selection-side" data-side="1" aria-pressed="false">Правая сторона <strong>Выберите капитана</strong></button>
      </div>
      <div class="captain-selection-grid" role="group" aria-label="Кандидаты в капитаны"></div>
      <div class="captain-selection-actions">
        <button type="button" class="captain-selection-random">Случайные капитаны</button>
        <button type="button" class="captain-selection-confirm" disabled>Начать битву</button>
      </div>
    </div>`;
  document.body.append(dialog);
  const chosen = [null, null];
  let activeSide = 0;
  const sides = [...dialog.querySelectorAll('.captain-selection-side')];
  const grid = dialog.querySelector('.captain-selection-grid');
  const confirm = dialog.querySelector('.captain-selection-confirm');
  const cards = candidates.map(({ key, captain }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'captain-selection-card';
    button.dataset.key = key;
    const image = new Image();
    image.src = captain.image;
    image.alt = '';
    image.loading = 'eager';
    const name = document.createElement('span');
    name.textContent = `${captain.name} · ${captain.cost} очков`;
    button.append(image, name);
    button.addEventListener('click', () => {
      if (chosen[1 - activeSide] === key) return;
      chosen[activeSide] = key;
      if (activeSide === 0 && !chosen[1]) activeSide = 1;
      refresh();
    });
    grid.append(button);
    return button;
  });
  function refresh() {
    for (const [side, button] of sides.entries()) {
      button.setAttribute('aria-pressed', String(side === activeSide));
      button.querySelector('strong').textContent = chosen[side]
        ? `${byKey.get(chosen[side]).captain.name} · ${byKey.get(chosen[side]).captain.cost} очков`
        : 'Выберите капитана';
    }
    for (const button of cards) {
      const key = button.dataset.key;
      button.disabled = chosen[1 - activeSide] === key;
      button.dataset.chosen = chosen.includes(key) ? String(chosen.indexOf(key)) : '';
      button.setAttribute('aria-pressed', String(chosen.includes(key)));
    }
    confirm.disabled = !chosen[0] || !chosen[1];
  }
  sides.forEach((button, side) => button.addEventListener('click', () => { activeSide = side; refresh(); }));
  dialog.querySelector('.captain-selection-random').addEventListener('click', () => {
    const first = randomIndex(candidates.length);
    const second = randomIndex(candidates.length - 1);
    chosen[0] = candidates[first].key;
    chosen[1] = candidates[second >= first ? second + 1 : second].key;
    activeSide = 0;
    refresh();
  });
  confirm.addEventListener('click', () => {
    if (!apply(chosen)) return;
    dialog.close();
  });
  dialog.addEventListener('cancel', event => event.preventDefault());
  stage.addEventListener('intro:complete', () => {
    if (!selected) play.hidden = false;
    if (selected) draft.hidden = false;
  }, { once: true });
  play.addEventListener('click', () => {
    if (selected || dialog.open) return;
    play.hidden = true;
    document.body.classList.add('captains-choosing');
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('captains-choosing');
    if (!selected) play.hidden = false;
  });
})();
