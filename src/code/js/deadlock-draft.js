
(()=>{
 const $=id=>document.getElementById(id);
 const captains=window.BobrsBalance.captains;
 const order=[['ban',0],['ban',1],['ban',1],['ban',0],['pick',0],['pick',1],['pick',1],['pick',0],['pick',0],['ban',1],['ban',0],['pick',1],['pick',1],['pick',0],['pick',0],['pick',1],['pick',0],['pick',1]];
 const names=['Abrams', 'Apollo', 'Baba', 'Bebop', 'Billy', 'Calico', 'Celeste', 'Deadman Danny', 'The Doorman', 'Drifter', 'Dynamo', 'Graves', 'Grey Talon', 'Haze', 'Holliday', 'Infernus', 'Ivy', 'Kelvin', 'Lady Geist', 'Lash', 'McGinnis', 'Mina', 'Mirage', 'Mo & Krill', 'Nurse Harrow', 'Paige', 'Paradox', 'Pocket', 'Rat King', 'Rem', 'Seven', 'Shiv', 'Silver', 'Sinclair', 'Solomon', 'Venator', 'Victor', 'Vindicta', 'Violet', 'Viscous', 'Vyper', 'Warden', 'Wraith', 'Yamato'];
 // Portraits can be replaced locally by clicking a hero and uploading a file; SVG fallbacks work offline.
 const colors=['#8e483f','#3e6671','#665a86','#6e8156','#8e4779','#9b623b','#59766c','#4b7b9a'];
 const heroes=names.map((name,i)=>({name,id:i,img:null}));
 let step=0,place1=1,selected=null,flipping=false,history=[],coinResult=null;
 const active=$('dlPhase');
 const randomHeroButton=document.createElement('button');
 randomHeroButton.type='button';
 randomHeroButton.id='dlRandomHero';
 randomHeroButton.className='dl-btn secondary';
 randomHeroButton.textContent='Случайный герой';
 $('dlSearch').after(randomHeroButton);
 let rosters=[], lineups=[null,null], finalizing=false, finalePlayed=false, room=null;
 let run=new AbortController();
 const antiban=$('dlAntiban');
 let antibanAnnounced=false;

 window.resetDeadlockAntiban=()=>{
  antibanAnnounced=false;
  antiban.hidden=true;
 };

 function announceAntiban(){
  antiban.hidden=true;
  if(antibanAnnounced)return;
  const {scores,margin,leader}=window.BobrsBalance.draftResult(rosters);
  if(leader===null)return;
  setText('dlAntibanTitle', 'Право на антибан у команды '+captains[leader].genitive);
  setText('dlAntibanMargin', 'Перевес '+margin+' очка');
  for(const [side,team] of Array.from(antiban.querySelector('.dl-antiban-scores').children).entries()){
   team.classList.toggle('dl-antiban-leader', side===leader);
   team.querySelector('dt').textContent=captains[side].name;
   team.querySelector('dd').textContent=scores[side];
  }
  antibanAnnounced=true;
  antiban.hidden=false;
 }
 const results=BobrsDeadlockResults.create($('dlLineups'),$('dlFinalGrid'),commitLineup);
 const allowed=kind=>!animating&&!flipping&&(!room||room.allowed(kind));
 let posterUrl;
 let portraitGeneration=0;
 function releasePoster(){
  portraitGeneration++;
  document.querySelectorAll('#dlEndScreen .dl-export').forEach(button=>button.disabled=false);
  if(posterUrl)URL.revokeObjectURL(posterUrl);
  posterUrl=null;
  $('dlExportState').textContent='';
 }

 function screen(id){
  for(const name of ['dlCoinScreen','dlDraftScreen','dlLineupScreen','dlEndScreen'])$(name).classList.toggle('active',name===id);
  active.classList.toggle('draft-active',id==='dlDraftScreen');
  active.scrollTop=0;
  window.BobrsAudio?.score(id==='dlLineupScreen'?'lineups':id==='dlEndScreen'?'finale':'deadlock');
 }
 function fallbackPortrait(hero){if(hero.img)return hero.img;const c=colors[hero.id%colors.length],initial=hero.name.split(' ').map(s=>s[0]).slice(0,2).join('');const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="290" viewBox="0 0 220 290"><defs><radialGradient id="a"><stop stop-color="${c}"/><stop offset="1" stop-color="#0d1019"/></radialGradient></defs><rect width="220" height="290" fill="url(#a)"/><path d="M-10 300Q10 170 65 168L78 145Q60 119 69 84Q76 48 110 48Q144 48 151 84Q160 119 142 145L155 168Q210 170 230 300" fill="#090d14" stroke="#b59b7977" stroke-width="2"/><path d="M40 250L180 250M20 270L200 270" stroke="#e4b98133" stroke-width="2"/><text x="110" y="235" text-anchor="middle" font-family="Georgia" font-size="65" fill="#f0d2a0" opacity=".88">${initial.replace(/&/g,'&amp;')}</text><path d="M15 15H205V275H15Z" stroke="#d7b47d66" fill="none" stroke-width="2"/></svg>`;return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
 function portrait(hero){return hero.img||deadlockPortraits[hero.name]||fallbackPortrait(hero)}

 function sideOf(place){return place===0?place1:1-place1}function turn(){return order[step]};function picked(side){return history.filter(h=>h.type==='pick'&&h.side===side)}function banned(side){return history.filter(h=>h.type==='ban'&&h.side===side)}
 const heroButtons=new Map();
 function setPortrait(im,h){
  const url=portrait(h);
  if(im.getAttribute('src')!==url)im.src=url;
  if(im.alt!==h.name)im.alt=h.name;
 }
 function syncSlots(root,entries,kind){while(root.children.length>entries.length)root.lastElementChild.remove();entries.forEach((entry,i)=>{let el=root.children[i];if(!el){el=document.createElement('div');root.append(el)}const hero=entry?heroes[entry.id]:null,key=hero?String(hero.id):'empty';const cls=kind==='pick'?'dl-slot':'dl-ban-mini';if(el.dataset.heroKey!==key){el.dataset.heroKey=key;el.className=cls+(hero?'':' empty');el.replaceChildren();el.title=hero&&kind==='ban'?hero.name:'';if(hero){const im=new Image();el.append(im)}if(kind==='pick'){const txt=document.createElement('span');txt.textContent=hero?hero.name:`${i+1}. Ожидание`;el.append(txt)}}if(hero)setPortrait(el.querySelector('img'),hero)})}
 function renderAltar(){const timeline=$('dlOrder');if(timeline.children.length!==order.length){timeline.replaceChildren();order.forEach(([type,place],i)=>{const el=document.createElement('div');el.innerHTML=`${i+1}<b>${type==='ban'?'⊘':'⚔'}</b>${type==='ban'?'БАН':'ПИК'} ${place+1}`;timeline.append(el)})}order.forEach(([type,place],i)=>{const el=timeline.children[i];const kind='dl-order-item '+type+(i===step?' now':i<step?' done':'');if(el.className!==kind)el.className=kind;const side=String(sideOf(place));if(el.dataset.paletteSide!==side)el.dataset.paletteSide=side;if(i===step&&!el.hasAttribute('aria-current'))el.setAttribute('aria-current','step');else if(i!==step&&el.hasAttribute('aria-current'))el.removeAttribute('aria-current')});const list=history.filter(h=>h.type==='ban');syncSlots($('dlCentralBans'),Array.from({length:6},(_,i)=>list[i]||null),'ban')}
 function setText(id,value){const element=$(id);if(element.textContent!==value)element.textContent=value}
 function update(){renderAltar();if(step>=order.length){showLineups();return}const [type,place]=turn(),side=sideOf(place);$('dlDraftScreen').dataset.paletteSide=String(side);setText('dlStep',`${type==='ban'?'БАН':'ПИК'} ${step+1} / 18`);setText('dlTurnText',`ХОД ${captains[side].genitive.toUpperCase()}`);setText('dlTurnHint',`МЕСТО ${place+1} · ${type==='ban'?'Запретите одного героя':'Выберите героя в команду'}`);$('dlProgress').style.width=step/18*100+'%';setText('dlPlace0','МЕСТО '+(place1===0?'1':'2')+' · Осталось '+(6-picked(0).length)+' пиков, '+(3-banned(0).length)+' банов');setText('dlPlace1','МЕСТО '+(place1===1?'1':'2')+' · Осталось '+(6-picked(1).length)+' пиков, '+(3-banned(1).length)+' банов');for(let i=0;i<2;i++){$('dlTeam'+i).classList.toggle('current',side===i);const picks=picked(i),bans=banned(i);syncSlots($('dlPicks'+i),Array.from({length:6},(_,j)=>picks[j]||null),'pick');syncSlots($('dlBans'+i),bans,'ban')}setText('dlChosenText',selected===null?'Выберите героя':heroes[selected].name);$('dlConfirm').disabled=!allowed('move')||selected===null;$('dlConfirm').textContent=type==='ban'?'ЗАПРЕТИТЬ ГЕРОЯ':'ВЫБРАТЬ ГЕРОЯ';$('dlUndo').disabled=animating||!history.length;setText('dlHistory',history.slice(-5).map(h=>`${captains[h.side].name}: ${h.type==='ban'?'бан':'пик'} ${heroes[h.id].name}`).join('  ·  '));renderHeroes()}
 function renderHeroes(){let visible=0;const search=$('dlSearch').value.trim().toLowerCase(),used=new Map(history.map(h=>[h.id,h])),root=$('dlHeroes');for(const h of heroes){let b=heroButtons.get(h.id);if(!b){b=document.createElement('button');b.type='button';const im=new Image();im.loading='lazy';b.append(im);const label=document.createElement('span');label.textContent=h.name;b.append(label);b.onclick=()=>{if(!allowed('move')||history.some(x=>x.id===h.id))return;selected=h.id;update()};heroButtons.set(h.id,b);root.append(b)}setPortrait(b.querySelector('img'),h);const usedBy=used.get(h.id);
  const className='dl-hero'+(usedBy?' taken '+usedBy.type:'')+(selected===h.id?' selected':'');
  const disabled=!allowed('move')||!!usedBy;
  const status=usedBy?(usedBy.type==='ban'?'БАН':'ПИК'):'';
  const hidden=!h.name.toLowerCase().includes(search);
  if(b.className!==className)b.className=className;
  if(b.disabled!==disabled)b.disabled=disabled;
  if(b.dataset.status!==status)b.dataset.status=status;
  if(b.hidden!==hidden)b.hidden=hidden;
  if(!hidden)visible++;
 }
 $('dlNoHeroes').hidden=visible>0;
}
 let animating=false;
 const reducedImpact=matchMedia('(prefers-reduced-motion: reduce)');

 function impactTarget(type,side){
  if(type==='ban')return $('dlCentralBans').children[history.filter(move=>move.type==='ban').length];
  return $('dlPicks'+side).children[picked(side).length];
 }
 function flyToSlot(card,slot){
  const from=card.getBoundingClientRect();
  const to=slot?.getBoundingClientRect();
  if(!to||!to.width)return;
  const bound=(value,size)=>Math.min(size-24,Math.max(24,value));
  const x=bound(to.left+to.width/2,innerWidth)-from.left-from.width/2;
  const y=bound(to.top+to.height/2,innerHeight)-from.top-from.height/2;
  const scale=Math.min(.44,Math.max(.12,to.width/from.width));
  card.animate([
   {transform:'none',opacity:1,offset:0},
   {transform:`translate3d(${x*.46}px,${y*.45-36}px,0) rotateY(${x<0?-20:20}deg) scale(.78)`,opacity:.98,offset:.49},
   {transform:`translate3d(${x}px,${y}px,0) rotateX(11deg) scale(${scale})`,opacity:0,offset:1},
  ],{duration:610,easing:'cubic-bezier(.22,.48,.18,1)',fill:'both'});
 }
 async function effect(type,hero,side){
  const stage=$('dlFx');
  const current=run;
  const wait=window.chronosRebirth.cinema.clock(current.signal);
  const frame=document.createElement('div');
  frame.className='dl-impact-light';
  frame.dataset.paletteSide=side;
  const card=document.createElement('figure');
  card.className='draft-impact-card';
  const image=new Image();
  image.alt=hero.name;
  image.addEventListener('error',()=>{image.src=fallbackPortrait(hero)}, {once:true});
  image.src=portrait(hero);
  const caption=document.createElement('figcaption');
  const label=document.createElement('span');
  label.className='draft-impact-kind';
  label.textContent=type==='ban'?'БАН':'ПИК';
  caption.append(label,hero.name);
  card.append(image,caption);
  if(type==='ban'){
   const stamp=document.createElement('span');
   stamp.className='dl-impact-stamp';
   stamp.textContent='ДОПУСК ЗАКРЫТ';
   card.append(stamp);
  }
  stage.replaceChildren(frame,card);
  stage.classList.add('draft-impact',type==='ban'?'is-ban':'is-pick');
  const audio=window.BobrsAudio;
  const voice=audio?.hold('pick',null,current.signal);
  audio?.cue('dl-'+type,'pick',current.signal);
  stage.setAttribute('aria-hidden','true');
  try{
   if(reducedImpact.matches){
    await wait(220);
    return;
   }
   await wait(type==='ban'?1120:1440);
   flyToSlot(card,impactTarget(type,side));
   audio?.cue('dl-'+type+'-land','pick',current.signal,.74);
   stage.classList.add('in-flight');
   await wait(630);
  }finally{
   voice?.release();
   if(current===run){
    stage.className='dl-fx';
    stage.replaceChildren();
   }
  }
 }
 let coinCleanup=null;
 const coinModel=$('dlCoin');
 document.addEventListener('visibilitychange',()=>{active.classList.toggle('page-concealed',document.hidden);});
 let edgeFaces=[];
 let fittedCoinSize=0;
 function fitCoin(){
  const size=coinModel.offsetWidth;
  if(!size)return;
  const edgeCount=document.documentElement.dataset.effectBudget==='limited'?64:96;
  if(size===fittedCoinSize&&edgeFaces.length===edgeCount)return;
  if(edgeFaces.length!==edgeCount){
   edgeFaces.forEach(edge=>edge.remove());
   const ring=document.createDocumentFragment();
   edgeFaces=Array.from({length:edgeCount},()=>{
    const edge=document.createElement('div');
    edge.className='dl-coin-edge';
    edge.setAttribute('aria-hidden','true');
    ring.append(edge);
    return edge;
   });
   coinModel.append(ring);
  }
  fittedCoinSize=size;
  const radius=size/2*Math.cos(Math.PI/edgeCount),half=Math.max(5,size*.028);
  coinModel.style.setProperty('--coin-half',half+'px');
  coinModel.style.setProperty('--edge-depth',(2*half+.35)+'px');
  coinModel.style.setProperty('--edge-width',(size*Math.sin(Math.PI/edgeCount)+.45)+'px');
  edgeFaces.forEach((edge,i)=>{edge.style.transform=`translate(-50%,-50%) rotateZ(${i*360/edgeCount}deg) translateY(${-radius}px) rotateX(90deg)`});
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(fitCoin).observe(coinModel);
 else window.addEventListener('resize',fitCoin,{passive:true});
 function coinCaption(result){
  return (result==='heads'?'Орёл · ':'Решка · ')+captains[place1].name+' на месте 1';
 }
 function showCoinResult(result){
  coinResult=result;
  place1=result==='heads'?1:0;
  coinModel.className='dl-coin '+result;
  $('dlCoinResult').textContent=coinCaption(result);
  $('dlFlip').style.display='none';
  $('dlEnter').style.display='';
 }
 function cancelCoin(){
  coinCleanup?.();
  coinCleanup=null;
  flipping=false;
 }
 function fillRosters(){
  for(const [side,team] of rosters.entries()){
   $('dlTeam'+side).dataset.paletteSide=side;
   const root=$('dlRoster'+side);
   root.replaceChildren();
   const label=root.previousElementSibling;
   label.textContent='Состав команды · '+team.length+' / 5';
   for(const player of team){
    const figure=document.createElement('figure');
    const image=new Image();
    image.src=player.image;
    image.alt='';
    const caption=document.createElement('figcaption');
    caption.textContent=player.name;
    figure.append(image, caption);
    root.append(figure);
   }
   const portrait=$('dlCap'+side);
   portrait.src=captains[side].image;
   portrait.alt=captains[side].name;
  }
 }
 function begin(teams=window.BobrsNewDraft?.teams()){
  if(animating||finalizing)return;
  if(!Array.isArray(teams)||teams.length!==2||teams.some(team=>team.length!==5||!team.every(person=>person?.image)))
   throw new Error('В Deadlock должны перейти два полных состава первого драфта.');
  cancelCoin();
  run.abort();
  run=new AbortController();
  releasePoster();
  results.reset();
  rosters=teams.map(team=>[...team]);
  fillRosters();
  step=0;
  history=[];
  selected=coinResult=null;
  lineups=[null,null];
  finalePlayed=false;
  coinModel.className='dl-coin';
  $('dlCoinResult').textContent='Монета определит порядок выбора';
  $('dlFlip').style.display='';
  $('dlEnter').style.display='none';
  $('dlSearch').value='';
  announceAntiban();
  screen('dlCoinScreen');
  active.classList.add('active');
  window.BobrsAudio?.prime(['dl-coin-spin','dl-coin-land','dl-coin-order','dl-pick','dl-pick-land','dl-ban','dl-ban-land','dl-assign','dl-ready','deadlock-finale']);
  fitCoin();
  document.body.style.overflow='hidden';
  refreshControls();
  if(!antiban.hidden)antiban.focus({preventScroll:true});
 }
 window.openDeadlockDraft=()=>begin();

 function playCoin(result){
  if(flipping||coinResult!==null)return Promise.resolve();
  flipping=true;
  const name=result==='heads'?'dlEvolutionHeads':'dlEvolutionTails';
  const stage=$('dlCoinScreen');
  fitCoin();
  $('dlFlip').disabled=true;
  $('dlCoinResult').textContent='Монета в воздухе';
  const tossSound=new AbortController();
  window.BobrsAudio?.cue('dl-coin-spin',null,tossSound.signal);
  coinModel.classList.add('spinning',result);
  stage.classList.add('tossing');
  return new Promise(resolve=>{
   let watchdog;
   const cleanup=()=>{
    clearTimeout(watchdog);
    tossSound.abort();
    coinModel.removeEventListener('animationend',onEnd);
    coinModel.removeEventListener('animationcancel',onEnd);
    stage.classList.remove('tossing');
    resolve();
   };
   const finish=()=>{
    coinCleanup=null;
    flipping=false;
    showCoinResult(result);
    window.BobrsAudio?.cue('dl-coin-land',null,run.signal);
    window.BobrsAudio?.cue('dl-coin-order',null,run.signal,.53);
    cleanup();
   };
   function onEnd(event){
    if(event.target===coinModel&&event.animationName===name)finish();
   }
   coinCleanup=cleanup;
   coinModel.addEventListener('animationend',onEnd);
   coinModel.addEventListener('animationcancel',onEnd);
   if(reducedImpact.matches)watchdog=setTimeout(finish,230);
  });
 }
 $('dlFlip').onclick=()=>{
  if(coinResult!==null||!allowed('flip'))return;
  if(room){room.send('flip');return;}
  return playCoin(crypto.getRandomValues(new Uint8Array(1))[0]&1?'tails':'heads');
 };
 $('dlEnter').onclick=()=>{
  if(coinResult===null||!allowed('start'))return;
  if(room){room.send('start');return;}
  screen('dlDraftScreen');
  update();
 };
 $('dlSearch').oninput=renderHeroes;
 randomHeroButton.onclick=()=>{
  if(!allowed('move')||step>=order.length||!$('dlDraftScreen').classList.contains('active'))return;
  const free=heroes.filter(hero=>!history.some(move=>move.id===hero.id));
  if(!free.length)return;
  const values=new Uint32Array(1);
  crypto.getRandomValues(values);
  selected=free[values[0]%free.length].id;
  $('dlSearch').value='';
  update();
  $('dlConfirm').focus({preventScroll:true});
 };
 $('dlConfirm').onclick=async()=>{
  if(!allowed('move')||selected===null||step>=order.length||history.some(h=>h.id===selected))return;
  if(room){room.send('move',selected);return;}
  animating=true;
  const [type,place]=turn(),side=sideOf(place),id=selected;
  const current=run;
  $('dlConfirm').disabled=$('dlUndo').disabled=$('dlSearch').disabled=$('dlPortraitUpload').disabled=true;
  renderHeroes();
  try{
   await effect(type,heroes[id],side);
  }catch(error){
   if(!current.signal.aborted)console.warn('Эффект драфта пропущен',error);
  }finally{
   animating=false;
   $('dlSearch').disabled=$('dlPortraitUpload').disabled=false;
  }
  if(current!==run)return;
  history.push({type,side,id,place});
  step++;
  selected=null;
  update();
 };
 $('dlUndo').onclick=()=>{
  if(animating||room||!history.length)return;
  history.pop();
  step--;
  selected=null;
  update();
 };
 $('dlPortraitUpload').onchange=async e=>{if(animating){e.target.value='';return}const file=e.target.files[0];if(selected===null){alert('Сначала выберите героя, затем загрузите его портрет.');e.target.value='';return}if(!file||!file.type.startsWith('image/'))return;const hero=heroes[selected];const old=hero.img;hero.img=URL.createObjectURL(file);e.target.value='';update();if(old)URL.revokeObjectURL(old)};
 const pictures = group => group.map(move => heroArt(heroes[move.id]));
 function heroArt(hero){return {id:hero.id,name:hero.name,image:portrait(hero)};}
 const getPicks = () => [0,1].map(side=>pictures(picked(side)));
 const fullTeams = () => rosters.map((team,side)=>[captains[side],...team]);
 function showLineups(){
  if(finalePlayed)return;
  $('dlProgress').style.width='100%';
  if(!$('dlLineupScreen').classList.contains('active'))screen('dlLineupScreen');
  results.lineup({teams:fullTeams(),picks:getPicks(),confirmed:lineups,
   canEdit: side=>!finalizing&&(!room||room.side===side&&allowed('lineup'))});
 }
 async function commitLineup(side,ids){
  if(step!==order.length||finalizing||lineups[side]||
    !BobrsDeadlockLineup.valid(ids,picked(side).map(move=>move.id)))return;
  if(room){
   if(room.side===side&&allowed('lineup'))room.send('lineup',ids);
   return;
  }
  lineups[side]=ids;
  window.BobrsAudio?.cue('dl-ready',null,run.signal);
  if(lineups.every(Boolean))await present();
  else showLineups();
 }
 function posterData(){
  return {
   teams:fullTeams(),assigned:lineups.map(ids=>ids.map(id=>heroArt(heroes[id]))),
   bans:[0,1].map(side=>pictures(banned(side))),scores:rosters.map((team,side)=>window.BobrsBalance.teamScore(team,side)),
  };
 }
 function showEnd(){
  if($('dlEndScreen').classList.contains('active'))return;
  finalePlayed=true;
  results.present(posterData());
  screen('dlEndScreen');
  window.BobrsAudio?.cue('dl-final-award',null,run.signal);
 }
 async function present(){
  if(finalizing||finalePlayed)return;
  finalizing=true;
  showLineups();
  const current=run;
  try{
   await window.bananchikJudgment.playDeadlockFinale(active,current.signal);
  }catch(error){
   if(!current.signal.aborted)console.warn('Финальная сцена Бананчика пропущена',error);
  }finally{
   finalizing=false;
  }
  if(!current.signal.aborted)showEnd();
 }
 function refreshControls(){
  $('dlFlip').disabled=!allowed('flip');
  $('dlEnter').disabled=!allowed('start');
  $('dlNew').disabled=!allowed('reset');
  if($('dlDraftScreen').classList.contains('active')){
   $('dlConfirm').disabled=!allowed('move')||selected===null;
   renderHeroes();
  }
  if($('dlLineupScreen').classList.contains('active'))showLineups();
 }
 $('dlNew').onclick=()=>{
  if(finalizing||!allowed('reset'))return;
  if(room)room.send('reset');
  else begin(rosters);
 };
 $('dlBack').onclick=()=>{
  run.abort();
  releasePoster();
  results.reset();
  active.classList.remove('active');
  document.body.style.overflow='';
  window.BobrsUltimateVS?.back();
 };
 document.querySelectorAll('#dlEndScreen .dl-export').forEach(button=>{
  button.onclick=async()=>{
   const width=Number(button.dataset.width);
   const generation=portraitGeneration;
   const buttons=document.querySelectorAll('#dlEndScreen .dl-export');
   const message=$('dlExportState');
   buttons.forEach(control=>control.disabled=true);
   message.textContent='Подготавливаем PNG…';
   try{
    const blob=await BobrsDeadlockPoster.render(posterData(),width);
    if(generation!==portraitGeneration)return;
    if(posterUrl)URL.revokeObjectURL(posterUrl);
    posterUrl=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=posterUrl;
    link.download='Bobrs-Battle-Part-4-Deadlock-'+width+'x'+(width*9/16)+'.png';
    document.body.append(link);
    link.click();
    link.remove();
    message.textContent='Постер готов.';
   }catch(error){
    if(generation===portraitGeneration)message.textContent=error.message;
   }finally{
    if(generation===portraitGeneration)buttons.forEach(control=>control.disabled=false);
   }
  };
 });
})();
