(()=>{'use strict';
const $=id=>document.getElementById(id);
const balance=window.BobrsBalance;
const forecastCache=window.BobrsBalanceForecast.createCache(balance);
const submitPlayerCard = id=>pickCard(id);
const balancePanel=window.BobrsBalanceInterface.create($('grid'),submitPlayerCard);
const judgment=window.bananchikJudgment.create();
const connections=window.characterConnections.create();
const captains=balance.captains.map(captain=>captain.name);
const baseCharacters=balance.players;
let available=[],turn=0,state='idle',teams=[[],[]],captainTurn=0,duoLock=[null,null];
const randomInt=max=>{const r=new Uint32Array(1);if(crypto?.getRandomValues){crypto.getRandomValues(r);return r[0]%max}return Math.floor(Math.random()*max)};
function shuffle(list){const res=[...list];for(let i=res.length-1;i>0;i--){const j=randomInt(i+1);[res[i],res[j]]=[res[j],res[i]]}return res}
function status(text){setText('status',text)}
function setText(id,text){const node=$(id);if(node.textContent!==text)node.textContent=text;}
function turnStatus(){status('Ход команды '+balance.captains[captainTurn].genitive+' · выберите карту')}
let draftController=new AbortController();
function delay(ms,signal){
 return new Promise(resolve=>{
  if(signal.aborted){resolve(false);return}
  const timer=setTimeout(()=>{
   signal.removeEventListener('abort',cancel);
   resolve(true);
  },ms);
  function cancel(){clearTimeout(timer);resolve(false)}
  signal.addEventListener('abort',cancel,{once:true});
 });
}
const chronosSealedBack='media/images/chronos-card-back.png';
// The original Chronos intervention is kept for a future event. Balanced Draft has no trigger.
function hideChronosEvent(){
 const event=$('chronosEvent');
 event.classList.remove('visible','grayfall','show-figure','rewind-active','rewind-fading','chronos-release');
 $('chronosText').replaceChildren();
 event.setAttribute('aria-hidden','true');
}
let chronosController=null;
async function runChronos(play){
 const controller=new AbortController();
 chronosController=controller;
 try{
  await play(controller.signal);
  return !controller.signal.aborted;
 }catch(error){
  if(!controller.signal.aborted)throw error;
  return false;
 }finally{
  if(chronosController===controller)chronosController=null;
 }
}
async function playChronosIntervention(captIndex,invalidHero,signal){
 const event=$('chronosEvent');
 const cinema=window.chronosCinema;
 hideChronosEvent();
 state='cutscene';
 status('Нарушено древнее правило…');
 $('book').disabled=true;
 $('grid').querySelectorAll('.tile').forEach(card=>card.disabled=true);
 let echo, sealedBack;
 try{
  if(cinema){
   try{
    const [verdict, challenge]=cinema.prepare($('chronosText'),[
     'Жалкое насекомое, ты и правда думал что я позволю тебе взять их обоих?',
     'Развлеките меня как подобает смертным.',
    ]);
    event.setAttribute('aria-hidden','false');
    event.classList.add('visible','grayfall');
    await cinema.wait(4900,signal);
    event.classList.add('show-figure');
    await cinema.wait(1900,signal);
    await cinema.speak(verdict,index=>index===1?1500:340,signal);
    await cinema.wait(1200,signal);
    await cinema.speak(challenge,()=>460,signal);
    await cinema.wait(2900,signal);
    event.classList.remove('show-figure');
    event.classList.add('rewind-active');
    const slots=$('teamTiny'+captIndex).children;
    const slot=[...slots].find(item=>item.dataset.hero===String(invalidHero.id));
    echo=cinema.rewindCard(slot);
    await cinema.wait(4800,signal);
    echo?.remove();
    event.classList.add('rewind-fading');
    sealedBack=cinema.prepareSealedBack(chronosSealedBack);
    await cinema.wait(1100,signal);
   }catch(error){
    if(signal.aborted)throw error;
    console.warn('Chronos presentation unavailable:',error);
   }
  }
  const removeIndex=teams[captIndex].findIndex(h=>h.id===invalidHero.id);
  if(removeIndex!==-1)teams[captIndex].splice(removeIndex,1);
  available=shuffle([...available,invalidHero]);
  duoLock[captIndex]=invalidHero.name;
  try{
   await cinema?.seal(sealedBack??cinema.prepareSealedBack(chronosSealedBack),$('grid'),()=>event.classList.add('chronos-release'),signal);
  }catch(error){
   if(signal.aborted)throw error;
   console.warn('Chronos seal presentation unavailable:',error);
  }
  captainUpdate();
  status('Время отмотано назад · Кронос запечатал карту «'+invalidHero.name+'» для '+currentName());
  state='shuffling';
 }finally{
  echo?.remove();
  hideChronosEvent();
 }
}
function renderRoster(roster, members){
 for(let index=0;index<5;index++){
  const hero=members[index];
  let slot=roster.children[index];
  if(!slot){
   slot=document.createElement('div');
   roster.append(slot);
  }
  const key=hero?String(hero.id):'';
  if(slot.dataset.hero===key)continue;
  const returning=!hero&&!!slot.dataset.hero&&state==='cutscene';
  slot.dataset.hero=key;
  slot.className=hero?'roster-slot roster-arrive':returning?'roster-slot empty roster-withdrawn':'roster-slot empty';
  slot.title=hero?.name??'';
  slot.replaceChildren();
  if(hero){
   const image=new Image();
   image.className='team-badge';
   image.src=hero.image;
   image.alt=hero.name;
   const name=document.createElement('span');
   name.textContent=hero.name;
   slot.append(image,name);
  }
 }
}
const rosterMotion=matchMedia('(prefers-reduced-motion: reduce)');
function renderNumber(counter, label){
 if(counter.textContent===label&&counter.firstElementChild)return;
 const value=document.createElement('span');
 value.textContent=label;
 counter.replaceChildren(value);
 if(state!=='idle'&&!rosterMotion.matches){
  value.animate([
   {opacity:.4,transform:'translateY(.28em)'},
   {opacity:1,transform:'none'},
  ],{duration:360,easing:'ease-out'});
 }
}
function captainUpdate(){
 captainTurn=turn%2;
 const scores=teams.map(balance.sum);
 const choosing=state==='choose'||state==='resolving';
 $('scene').dataset.draftPhase=state;
 $('scene').dataset.paletteSide=choosing?String(captainTurn):'';
 $('compare').dataset.paletteSide=String(captainTurn);
 for(let side=0;side<2;side++){
  $('chrono84-'+side).classList.toggle('mark-active',!!duoLock[side]&&choosing);
  const captain=$('cap'+side);
  captain.classList.toggle('active',choosing&&captainTurn===side);
  captain.classList.toggle('dim',choosing&&captainTurn!==side);
  renderNumber($('capCount'+side),teams[side].length+' / '+balance.teamSize);
  renderNumber($('capScore'+side),String(scores[side]));
  captain.querySelector('.balanced-tally').classList.toggle('is-filled',teams[side].length===balance.teamSize);
  const roster=$('teamTiny'+side);
  roster.hidden=state==='idle';
  renderRoster(roster,teams[side]);
 }
 balancePanel.update(state==='choose'?forecastCache.get(available,teams,captainTurn):null,scores,choosing);
}
function playableCards(){
 const legal=forecastCache.get(available,teams,captainTurn).legal;
 return available.filter(card=>legal.has(card.id));
}
function cardArt(hero,deferred=false){
 const portrait=new Image();
 portrait.decoding='async';
 if(deferred)portrait.dataset.src=hero.image;
 else portrait.src=hero.image;
 portrait.alt='';
 portrait.draggable=false;
 const price=document.createElement('span');
 price.className='draft-cost';
 price.textContent=hero.cost;
 price.setAttribute('aria-hidden','true');
 return [portrait,price];
}
function displayGrid(deferFaces=false){
 const grid=$('grid');
 grid.replaceChildren();
 available.forEach(hero=>{
  const index=baseCharacters.indexOf(hero);
  const button=document.createElement('button');
  button.type='button';
  button.className='tile balanced-tile';
  button.dataset.cardId=hero.id;
  button.style.gridColumn=String(index%5+1);
  button.style.gridRow=String(Math.floor(index/5)+1);
  button.style.animationDelay=(index*.038)+'s';
  const [art,price]=cardArt(hero,deferFaces);
  const core=document.createElement('span');
  core.className='draft-card-core';
  art.className='draft-card-face';
  const back=new Image();
  back.alt='';
  back.draggable=false;
  back.className='draft-card-back';
  back.src='media/images/draft-card-back.png';
  core.append(art,back);
  button.append(core,price);
  button.setAttribute('aria-controls','balancePreview');
  button.onclick=event=>balancePanel.activate(hero.id,event);
  grid.append(button);
 });
 refreshGrid();
}
function refreshGrid(){
 const choosing=state==='choose';
 const legal=choosing?forecastCache.get(available,teams,captainTurn).legal:null;
 const veiled=['summoning','cutscene','revealing'].includes(state);
 const byId=new Map(available.map(card=>[card.id,card]));
 for(const button of $('grid').children){
  const hero=byId.get(button.dataset.cardId);
  if(!hero)continue;
  const locked=choosing?!legal.has(hero.id):button.classList.contains('balance-sealed');
  button.classList.toggle('balance-sealed',locked);
  button.disabled=!choosing;
  if(locked)button.setAttribute('aria-disabled','true');
  else button.removeAttribute('aria-disabled');
  button.setAttribute('aria-label',veiled?'Закрытая карта':hero.name+' · '+hero.cost+' очков'+(locked?' · ограничение баланса':''));
 }
}
function explainBlocked(hero){
 balancePanel.explain(hero.id);
}
async function decodeFaces(grid,signal){
 for(const image of grid.querySelectorAll('.draft-card-face[data-src]')){
  if(signal.aborted)return;
  image.src=image.dataset.src;
  delete image.dataset.src;
  await image.decode().catch(()=>{});
 }
}

async function summon(){
 if(state!=='idle')return;
 const controller=new AbortController();
 summonController=controller;
 const bookVisual=window.grimoireVisual?.begin();
 state='summoning';
 $('book').disabled=true;
 available=[...baseCharacters];
 teams=[[],[]];turn=0;duoLock=[null,null];hideChronosEvent();
 captainUpdate();
 status('Гримуар пробуждается…');

 const fx=$('fx'),grid=$('grid');
 grid.classList.add('summon-preparing','rebirth-veiled');
 displayGrid(true);
 for(const card of grid.children)card.classList.add('summoned-tile');
 try{
  await summoningRitual.play({
   scene:$('scene'),grid,layer:fx,signal:controller.signal,
   onBookFrame:bookVisual?.update,
   origin:$('scene').querySelector('.hospital-book-origin'),
   onCharge:()=>status('Все десять огней заняли свои места…'),
   onReveal:()=>{
    grid.classList.replace('summon-preparing','summon-materializing');
    status('Карты обретают форму…');
   },
  });
 }catch(error){
  console.warn('Summoning effects unavailable:',error);
 }finally{
  bookVisual?.finish();
 }

 if(summonController!==controller)return;
 fx.replaceChildren();
 grid.classList.remove('summon-preparing','summon-materializing');
 state='cutscene';
 captainUpdate();
 refreshGrid();
 status('');
 const arena=$('scene').closest('main');
 arena.inert=true;
 window.chronosRebirth.prepare();
 const faces=decodeFaces(grid,controller.signal);
 try{
  if(!await delay(880,controller.signal))return;
  await window.chronosRebirth.play(controller.signal);
  await faces;
 }catch(error){
  if(controller.signal.aborted)return;
  console.warn('Rebirth effects unavailable:',error);
 }finally{
  arena.inert=false;
 }

 if(summonController!==controller)return;
 state='revealing';
 captainUpdate();
 grid.classList.add('rebirth-turning');
 void grid.offsetWidth;
 grid.classList.remove('rebirth-veiled');
 if(!rosterMotion.matches&&!await delay(850,controller.signal))return;
 if(summonController!==controller)return;
 summonController=null;
 grid.classList.remove('rebirth-turning');
 state='choose';
 captainUpdate();
 refreshGrid();
 turnStatus();
}

async function playSelection(hero,side,signal){
 if(rosterMotion.matches)return true;
 const panel=$('compare');
 const card=document.createElement('div');
 card.className='reveal-card arcane-live arcane-settled flipped selected-for-captain';
 card.innerHTML='<div class="arcane-aura"></div><div class="balanced-selected-art"></div><div class="arcane-rim"></div>';
 card.querySelector('.balanced-selected-art').append(...cardArt(hero));
 $('compareCards').replaceChildren(card);
 $('compareTitle').textContent=hero.name;
 $('choiceHint').textContent='Команда '+balance.captains[side].genitive;
 panel.classList.add('visible','arcane-cinematic','arcane-ready','arcane-resolving','arcane-flare');
 const ready=await delay(820,signal);
 if(ready){
  panel.classList.remove('visible','arcane-cinematic','arcane-ready','arcane-flare','arcane-resolving');
  $('compareCards').replaceChildren();
 }
 return ready;
}

async function waitForRoster(side, signal){
 const slot=$('teamTiny'+side).children[teams[side].length-1];
 const tally=$('cap'+side).querySelector('.balanced-tally');
 const active=[...(slot?.getAnimations()??[]),...tally.getAnimations({subtree:true})]
  .filter(animation=>animation.playState!=='finished');
 if(!active.length||signal.aborted)return;
 let cancelled;
 const abort=new Promise(resolve=>{
  cancelled=resolve;
  signal.addEventListener('abort',cancelled,{once:true});
 });
 try{
  await Promise.race([Promise.allSettled(active.map(animation=>animation.finished)),abort]);
 }finally{
  signal.removeEventListener('abort',cancelled);
 }
}

async function pickCard(id){
 if(state!=='choose')return;
 const hero=available.find(card=>card.id===id);
 if(!hero)return;
 if(!balance.permits(available,teams,captainTurn,id)){explainBlocked(hero);return;}
 const button=[...$('grid').children].find(tile=>tile.dataset.cardId===id);
 const restoreFocus=document.activeElement===button;
 const choosingCaptain=captainTurn;
 const signal=draftController.signal;
 state='resolving';
 captainUpdate();
 refreshGrid();
 if(!await playSelection(hero,choosingCaptain,signal)||signal.aborted)return;

 teams[choosingCaptain].push(hero);
 $('scene').dispatchEvent(new CustomEvent('hospital:pick',{detail:choosingCaptain}));
 available=available.filter(card=>card.id!==id);
 turn++;
 if(button)button.hidden=true;
 const hasStory=judgment.enqueue(teams,available.length);
 const hasConnections=connections.enqueue(teams);
 if(hasStory||hasConnections){
  const scene=$('scene');
  captainUpdate();
  await waitForRoster(choosingCaptain,signal);
  if(signal.aborted)return;
  if(hasStory){
   try{
    await judgment.play(scene.closest('main'),signal);
   }catch(error){
    if(signal.aborted)return;
    console.warn('Bananchik presentation unavailable:',error);
   }
  }
  if(signal.aborted)return;
  if(hasConnections){
   try{
    await connections.play(scene,signal);
   }catch(error){
    if(signal.aborted)return;
    console.warn('Character Connections presentation unavailable:',error);
   }
  }
  if(signal.aborted)return;
 }
 state=available.length?'choose':'done';
 captainUpdate();
 if(state==='done'){showFinish();return;}
 refreshGrid();
 turnStatus();
 if(restoreFocus)$('grid').querySelector('.balanced-tile:not([hidden]):not([aria-disabled])')?.focus({preventScroll:true});
}
let summonController=null;
function skipVsIntro(){const finish=$('finish');finish.classList.add('vs-intro','vs-armies','vs-ready');finish.querySelectorAll('.vs-small-card,.vs-team').forEach(el=>{el.style.animation='none';el.style.opacity='1';el.style.transform='none';el.style.filter='none'});finish.querySelectorAll('.vs-captain,.vs-mark,.vs-headline').forEach(el=>{el.style.animation='none';el.style.opacity='1';el.style.transform='none';el.style.filter='none'})}
function showFinish(animate=true){
 status('Драфт завершён · ПРОТИВОСТОЯНИЕ');
 setText('balanceFinalScore',teams.map(balance.sum).join(' : '));
 setText('balanceFinalStatus',balance.canFinish([],teams)?'Баланс соблюдён':'Итог вне допустимого диапазона');
 const box=$('finalTeams'),finish=$('finish');
 finish.classList.remove('vs-intro','vs-armies','vs-ready');
 finish.querySelectorAll('.vs-captain,.vs-mark,.vs-headline,.vs-team,.vs-small-card').forEach(el=>{el.style.removeProperty('animation');el.style.removeProperty('opacity');el.style.removeProperty('transform');el.style.removeProperty('filter')});
 $('vsCaptain0').src=$('portrait0').src;
 $('vsCaptain1').src=$('portrait1').src;
 box.replaceChildren();
 teams.forEach((members,i)=>{
  const block=document.createElement('section');block.className='vs-team';
  const title=document.createElement('h2');title.className='vs-team-heading';title.textContent='Команда '+balance.captains[i].genitive+' · '+balance.sum(members)+' очков';
  const row=document.createElement('div');row.className='vs-small-cards';
  members.forEach((c,j)=>{const wrap=document.createElement('div');wrap.className='vs-small-card';wrap.style.setProperty('--reveal-delay',(j*.39+i*.17)+'s');const img=new Image();img.src=c.image;img.alt=c.name;img.title=c.name;img.loading='eager';wrap.append(img);row.append(wrap)});
  block.append(title,row);box.append(block);
 });
 closeMovie();
 finish.classList.add('visible');
 if(!animate||rosterMotion.matches){skipVsIntro();return}
 const signal=draftController.signal;
 requestAnimationFrame(()=>{if(!signal.aborted)finish.classList.add('vs-intro')});
 delay(410,signal).then(ready=>{if(ready)finish.classList.add('vs-armies')});
 delay(1900,signal).then(ready=>{if(ready)finish.classList.add('vs-ready')});
}
const movie=$('movieFinal');
const film=$('movieVideo');
const filmSource=film.getAttribute('src');
const playButton=$('moviePlay');
let playRequest=0;
let videoWatchdog=0;
let resumeMovie=false;
function movieShowing(){
 return movie.classList.contains('active')&&!movie.classList.contains('poster');
}
function watchMovie(){
 clearTimeout(videoWatchdog);
 if(!movieShowing()||document.hidden)return;
 const position=film.currentTime;
 videoWatchdog=setTimeout(()=>{
  if(movieShowing()&&film.currentTime===position)playButton.style.display='block';
 },9000);
}
function playMovie(){
 if(!movieShowing())return;
 const request=++playRequest;
 playButton.style.display='none';
 if(!film.hasAttribute('src'))film.src=filmSource;
 watchMovie();
 film.play().catch(()=>{
  if(request===playRequest&&movieShowing()){
   clearTimeout(videoWatchdog);
   playButton.style.display='block';
  }
 });
}
function releaseMovie(){
 playRequest++;
 clearTimeout(videoWatchdog);
 resumeMovie=false;
 film.pause();
 if(film.hasAttribute('src')){
  film.removeAttribute('src');
  film.load();
 }
 playButton.style.display='none';
}
function closeMovie(){
 movie.className='';
 releaseMovie();
}
function showMoviePoster(){
 if(!movieShowing())return;
 movie.classList.add('poster');
 releaseMovie();
}
film.onplaying=()=>{clearTimeout(videoWatchdog);playButton.style.display='none'};
film.onwaiting=watchMovie;
film.onstalled=watchMovie;
film.onended=showMoviePoster;
film.onerror=showMoviePoster;
$('movieSkip').onclick=showMoviePoster;
playButton.onclick=playMovie;
$('movieContinue').onclick=()=>{
 if(!movie.classList.contains('poster'))return;
 closeMovie();
 $('finish').classList.add('visible');
 skipVsIntro();
};
$('vsSkip').onclick=skipVsIntro;
document.addEventListener('visibilitychange',()=>{
 if(!movieShowing())return;
 if(document.hidden){
  resumeMovie=!film.paused;
  if(resumeMovie)film.pause();
  clearTimeout(videoWatchdog);
 }else if(resumeMovie){
  resumeMovie=false;
  playMovie();
 }
});
function reset(){
 draftController.abort();
 forecastCache.reset();
 judgment.reset();
 connections.reset();
 draftController=new AbortController();
 chronosController?.abort();
 summonController?.abort();
 summonController=null;
 $('grid').classList.remove('summon-preparing','summon-materializing','rebirth-veiled','rebirth-turning');
 closeMovie();
 $('finish').classList.remove('visible','vs-intro','vs-armies','vs-ready');
 $('finalTeams').replaceChildren();
 $('compare').classList.remove('visible','arcane-cinematic','arcane-ready','arcane-flare','arcane-selectable','arcane-resolving');
 $('compareCards').replaceChildren();
 $('scene').classList.remove('arcane-choosing');
 $('fx').replaceChildren();
 hideChronosEvent();
 available=[];teams=[[],[]];turn=0;state='idle';duoLock=[null,null];
 $('book').disabled=false;
 $('grid').replaceChildren();
 captainUpdate();
 status('');
}
$('book').onclick=summon;$('restart').onclick=reset;captainUpdate();status('');
window.BobrsNewDraft={restart:reset,phase:()=>state,teams:()=>teams.map(t=>[...t])};

})();
