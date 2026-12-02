 // Appended to the shared offline controller in the Pages build.
 window.DeadlockRoomView = {
  open(teams, send, permitted, side) {
   room={send,allowed:permitted,side};
   begin(teams);
   $('dlBack').textContent='Выйти из комнаты';
   $('dlBack').onclick=()=>location.replace(location.pathname);
   $('dlUndo').hidden=true;
   $('dlPortraitUpload').closest('label').hidden=true;
  },
  refresh: refreshControls,
  async paint(previous, next, {animate, moveAt}) {
   if(!next.coin){
    if(previous?.coin)begin(rosters);
    return;
   }
   if(!next.started){
    if(animate&&previous&&!previous.coin)await playCoin(next.coin);
    else showCoinResult(next.coin);
    return;
   }
   const index=next.moves.length-1;
   if(animate&&previous?.started&&previous.moves.length===index&&step===index){
    const move=moveAt(next,index);
    animating=true;
    refreshControls();
    try{
     await effect(move.type,heroes[move.id],move.side);
    }catch(error){
     console.warn('Эффект драфта пропущен',error);
    }finally{
     animating=false;
    }
   }
   coinResult=next.coin;
   place1=coinResult==='heads'?1:0;
   history=next.moves.map((_,i)=>moveAt(next,i));
   step=history.length;
   selected=null;
   lineups=next.lineups;
   if(animate&&previous&&lineups.some((lineup,side)=>lineup&&!previous.lineups[side]))
    window.BobrsAudio?.cue('dl-ready',null,run.signal);
   if(step<order.length){
    if(!active.classList.contains('draft-active'))screen('dlDraftScreen');
    update();
    return;
   }
   renderAltar();
   if(next.ended)showEnd();
   else if(lineups.every(Boolean))await present();
   else showLineups();
  },
 };
