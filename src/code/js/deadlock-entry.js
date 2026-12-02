(() => {
  const button = document.getElementById('goDeadlock');
  if (!button) return;

  const finalReady = () => window.BobrsNewDraft.phase() === 'done' &&
    document.getElementById('finish')?.classList.contains('vs-ready');

  function openLocal() {
    if (!finalReady()) return;
    if (typeof window.openDeadlockDraft !== 'function') {
      alert('Модуль Deadlock не загрузился');
      return;
    }
    window.BobrsUltimateVS.leave();
    window.openDeadlockDraft();
  }

  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') {
    button.addEventListener('click', openLocal);
    return;
  }
  dialog.id = 'deadlockMode';
  dialog.setAttribute('aria-labelledby', 'deadlockModeTitle');
  dialog.innerHTML = `
    <h2 id="deadlockModeTitle">Драфт героев Deadlock</h2>
    <p>Выберите режим второго этапа</p>
    <div class="deadlock-mode-actions">
      <button type="button" id="deadlockLocal" autofocus>Локально</button>
      <a id="deadlockOnline" target="_blank" rel="noopener noreferrer">Онлайн с капитаном</a>
    </div>
    <button type="button" id="deadlockModeBack">Назад</button>
  `;
  document.body.append(dialog);

  const online = dialog.querySelector('#deadlockOnline');
  button.addEventListener('click', () => {
    if (!finalReady()) return;
    // A local ZIP must not submit Balanced Draft IDs to the currently deployed main build.
    const web = !!window.BobrsCampaignView;
    online.hidden = !web;
    if (web) {
      const teams = window.BobrsNewDraft.teams().map(team => team.map(player => player.id));
      const page = new URL('deadlock.html', location.href);
      const captains = window.BobrsCaptainSelection?.current();
      page.hash = new URLSearchParams({
        teams: JSON.stringify(teams),
        ...(captains ? { captains: JSON.stringify(captains) } : {}),
      }).toString();
      online.href = page.href;
    }
    dialog.showModal();
  });
  dialog.querySelector('#deadlockLocal').addEventListener('click', () => {
    dialog.close();
    openLocal();
  });
  online.addEventListener('click', () => dialog.close());
  dialog.querySelector('#deadlockModeBack').addEventListener('click', () => dialog.close());
})();
