 // This bridge is appended to the Pages copy of the original first draft.
 let campaignInput = null;

 function campaignDispatch(kind, id) {
  if (kind === 'choose') {
   const hero = available.find(card => card.id === id);
   if (state === 'choose' && hero && !balance.permits(available, teams, captainTurn, id)) {
    explainBlocked(hero);
    return;
   }
  }
  if (campaignInput) return campaignInput(kind, id);
  return playCampaignAction({kind, id});
 }

 function campaignSnapshot() {
  const ids = cards => cards.map(card => card.id);
  return {
   phase: state, turn, captain: captainTurn, deck: ids(available),
   teams: teams.map(ids), legal: state === 'choose' ? ids(playableCards()) : [],
  };
 }

 async function playCampaignAction({kind, id}) {
  if (kind === 'summon') await summon();
  else if (kind === 'choose') await pickCard(id);
  else if (kind === 'restart') reset();
 }

 async function restoreCampaign(saved) {
  reset();
  if (saved.phase === 'idle') return;
  const pool = balance.draftPool();
  const cards = ids => ids.map(id => pool.find(card => card.id === id));
  available = cards(saved.deck);
  teams = saved.teams.map(cards);
  turn = saved.turn;
  judgment.restore(teams, available.length);
  connections.restore(teams);
  state = saved.phase;
  $('book').disabled = true;
  captainUpdate();
  displayGrid();
  if (state === 'done') showFinish(false);
  else turnStatus();
 }

 window.BobrsCampaignView = {
  connect(send) { campaignInput = send; },
  snapshot: campaignSnapshot,
  play: playCampaignAction,
  restore: restoreCampaign,
 };
