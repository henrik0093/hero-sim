'use strict';
// A bounded ring of visible simulation state. No screenshots, uploads or score resubmissions.
const recap={frames:[],playing:false,idx:0,at:0,rate:.5,prev:-1};
function clearRecap(){
  recap.frames.length=0;recap.playing=false;recap.prev=-1;
  $('recap').hidden=true;$('film').hidden=true;
}
function rememberFrame(force=false){
  if(!started||(!force&&T-recap.prev<.032))return;
  recap.prev=T;
  const near=a=>a.y>=cam-230&&a.y<=cam+LH+260;
  const copy=a=>({...a});
  const platformList=P.slice(lb(cam-230),lb(cam+LH+260)).map(copy);
  const a={T,cam,h:LH,charge:aim?launchVec():null,pl:{...pl,on:pl.on?copy(pl.on):null,grab:pl.grab?{...pl.grab}:null,face:pl.face?{...pl.face}:null},
    wineY,maxY,lastLandY,bonus,fever,freeze,drunk,guardReady,guardUntil,ringUntil,windDir,windPh,windT,
    P:platformList,TH:TH.filter(t=>near(t.plat)).map(t=>({...t,plat:copy(t.plat),say:t.say?copy(t.say):null})),
    PROJ:PROJ.map(copy),BAUB:BAUB.filter(near).map(copy),ITEMS:ITEMS.filter(it=>!it.got&&near(it)).map(copy),
    FLO:FLO.map(copy),RING:RING.map(copy),elapsed:race.elapsed,
    snowDrift:night.snowDrift,ribbon:night.ribbon.slice(),shines:night.shines.slice(),lanterns:platformList.filter(p=>p.lantern),
    parcel:night.parcel?copy(night.parcel):null,magnet:night.magnet,delivered:night.delivered};
  const frames=recap.frames;
  frames.push(a);
  while(frames.length>245||frames[0].T<T-8)frames.shift();
}
function setupRecap(){
  $('film').onclick=()=>{
    if(state!=='over'||!recap.frames.length)return;
    $('over').classList.add('hidden');$('recap').hidden=false;
    state='replay';recap.idx=-1;recap.rate=.5;$('rate').textContent='0,5×';
    recap.at=recap.frames[0].T;recap.playing=true;$('playFilm').textContent='Pause';
    $('seek').max=recap.frames.at(-1).T-recap.at;
    $('seek').value=0;
  };
  $('seek').oninput=e=>{
    recap.playing=false;$('playFilm').textContent='Weiter';
    recap.at=recap.frames[0].T+Number(e.target.value);
  };
  $('playFilm').onclick=()=>{
    if(recap.at>=recap.frames.at(-1).T)recap.at=recap.frames[0].T;
    recap.playing=!recap.playing;$('playFilm').textContent=recap.playing?'Pause':'Weiter';
  };
  $('rate').onclick=()=>{
    recap.rate=recap.rate===1?.5:1;$('rate').textContent=recap.rate===1?'1×':'0,5×';
  };
  $('exitFilm').onclick=exitRecap;
  addEventListener('resize',()=>{recap.idx=-1});
}
function exitRecap(){
  recap.playing=false;state='over';$('recap').hidden=true;$('over').classList.remove('hidden');
}
function animateRecap(dt){
  const frames=recap.frames,first=frames[0],end=frames.at(-1);
  if(recap.playing){
    recap.at=Math.min(end.T,recap.at+dt*recap.rate);
    $('seek').value=recap.at-first.T;
    if(recap.at>=end.T){recap.playing=false;$('playFilm').textContent='Nochmal'}
  }
  let i=frames.length-1;
  while(i>0&&frames[i].T>recap.at)i--;
  if(recap.idx===i)return;
  recap.idx=i;const a=frames[i];
  $('filmTime').textContent=(a.T-end.T).toFixed(1).replace('.',',')+' s';
  $('filmHeight').textContent=Math.max(0,Math.floor(a.pl.y/PPM))+' m';
  // Restore every binding before leaving the frame. The clock, score and round stay frozen.
  const prev={T,cam,pl,wineY,maxY,lastLandY,bonus,fever,freeze,drunk,guardReady,guardUntil,ringUntil,windDir,windPh,windT,
    P,TH,PROJ,BAUB,ITEMS,FLO,RING,PART,SPK,FWR,shake,aim,slow},priorNight={...night},time=race.elapsed;
  try{
    ({T,cam,pl,wineY,maxY,lastLandY,bonus,fever,freeze,drunk,guardReady,guardUntil,ringUntil,windDir,windPh,windT,
      P,TH,PROJ,BAUB,ITEMS,FLO,RING}=a);
    recap.charge=a.charge;cam+=(a.h-LH)*.36;race.elapsed=a.elapsed;
    for(const k of ['lanterns','shines','snowDrift','ribbon','parcel','magnet','delivered'])night[k]=a[k];
    PART=[];SPK=[];FWR=[];shake=0;aim=null;slow=0;draw();
  }finally{
    ({T,cam,pl,wineY,maxY,lastLandY,bonus,fever,freeze,drunk,guardReady,guardUntil,ringUntil,windDir,windPh,windT,
      P,TH,PROJ,BAUB,ITEMS,FLO,RING,PART,SPK,FWR,shake,aim,slow}=prev);
    Object.assign(night,priorNight);race.elapsed=time;
  }
}
