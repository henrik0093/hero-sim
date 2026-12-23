'use strict';
// Cup submissions always use the existing "krax" endpoint. These records
// have no score, week or cup field. Slot 0 = sprint, slots 1..8 = routes.
const times={mode:'classic',server:[],state:'initial',busy:null,retry:false};
// Shared through the "baumshow-zeiten" endpoint: only the 100 m sprint (slot 0).
// The routes (slots 1..8) stay on the device until the endpoint accepts them.
const sharedTiming=slot=>slot===0;
const timingLive=()=>!window.KRAX_PREVIEW&&!window.BB_TEST;
const clockText=cs=>secs(cs/100);
const timeKey=(id,slot)=>'krax2026_time_'+id+'_'+slot;
const timeId=r=>r.player+'_'+r.slot;
function validTime(r){
  return r&&PEOPLE.some(p=>p.id===r.player)&&Number.isInteger(r.slot)&&r.slot>=0&&r.slot<=8&&
    Number.isInteger(r.cs)&&r.cs>0&&r.cs<=360000&&Number.isInteger(r.lights)&&
    r.lights>=0&&r.lights<=(r.slot?3:0);
}
function beats(r,last){
  return !last||r.lights>last.lights||(r.lights===last.lights&&r.cs<last.cs);
}
function localTimes(){
  const rows=[];
  for(const p of PEOPLE)for(let i=0;i<9;i++){
    const r=lsGet(timeKey(p.id,i),null);
    if(validTime(r)&&r.player===p.id&&r.slot===i)rows.push(r);
  }
  return rows;
}
function bestTimes(rows){
  const winners=new Map();
  for(const r of rows)if(validTime(r)&&beats(r,winners.get(timeId(r))))winners.set(timeId(r),r);
  return [...winners.values()];
}
function personalTimes(id){
  const slots={};
  for(let i=0;i<=8;i++){
    const local=lsGet(timeKey(id,i),null),remote=times.server.find(r=>r.player===id&&r.slot===i);
    if(validTime(local)&&beats(local,remote))slots[i]=local;
    else if(remote)slots[i]=remote;
  }
  return slots;
}
function timeLeaders(rows,mode){
  const all=bestTimes(rows),result=[];
  for(const person of PEOPLE){
    const runs=all.filter(r=>r.player===person.id&&(mode==='sprint'?r.slot===0:r.slot>0));
    if(!runs.length)continue;
    const lamps=runs.reduce((sum,r)=>sum+r.lights,0),complete=mode==='sprint'||lamps===24;
    result.push({id:person.id,lamps,complete,cs:complete?runs.reduce((sum,r)=>sum+r.cs,0):null});
  }
  result.sort((a,b)=>b.lamps-a.lamps||(a.cs||0)-(b.cs||0));
  let rank=0;
  result.forEach((row,i)=>{
    if(!row.complete)return;
    if(!i||result[i-1].cs!==row.cs)rank=i+1;
    row.rank=rank;
  });
  return result;
}
// Save immediately on crossing the line, before the fireworks. Retrying
// the same best is idempotent and can never overwrite a faster finish.
function recordFinish(mode,course,bells,lamps){
  if(mode==='classic'||!['train','sprint'].includes(mode))return;
  const sprint=mode==='sprint',slot=sprint?0:course.index+1,
    cs=Math.round(course.elapsed*100)-(sprint?75*bells:0);
  const rec={player:me,slot,cs,lights:sprint?0:lamps};
  if(!validTime(rec))return;
  course.previousLights=totalLights();
  course.timeRecord=rec;
  const key=timeKey(me,slot),last=lsGet(key,null);
  if(!validTime(last)||beats(rec,last))lsSet(key,{...rec,pending:timingLive()});
  if(timingLive())syncTimes();
}
function renderFinish(won){
  $('openTimes').hidden=false;
  const r=race.timeRecord;
  if(!won||!r){$('oBest').textContent='Nur Zieleinläufe zählen für den Sonderpreis.';return}
  let info;
  if(!timingLive())info='Proberunde · ohne Wertung';
  else if(!sharedTiming(r.slot))info=lsGet(timeKey(r.player,r.slot),null)?'Zeit auf diesem Gerät gespeichert · ohne Pokalpunkte':'Speichern nicht bestätigt';
  else if(times.server.some(s=>timeId(s)===timeId(r)&&!beats(r,s)))info='Bestleistung in der Rangliste bestätigt';
  else if(!lsGet(timeKey(r.player,r.slot),null))info='Speichern nicht bestätigt';
  else info=times.busy?'Zeit gespeichert · Abgleich läuft …':'Auf diesem Gerät gespeichert · Abgleich ausstehend';
  if(mode==='train'&&r.lights<3)info+=' · Für die Gesamtzeit brauchst du 3 Laternen pro Etappe.';
  $('oBest').textContent=info;
}
async function requestTimes(batch){
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),8500);
  try{
    const options={cache:'no-store',signal:ctrl.signal};
    if(batch.length)Object.assign(options,{method:'POST',keepalive:true,
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({results:batch.map(({player,slot,lights,cs})=>({player,slot,lights,cs}))})});
    const res=await fetch(API+'-zeiten',options);
    if(!res.ok)throw Error('Keine Verbindung zur Zeitwertung');
    const data=await res.json();
    if(data?.kind!=='krax-zeiten-v1'||!Array.isArray(data.times)||!data.times.every(validTime))throw Error('Zeitwertung ungültig');
    return bestTimes(data.times);
  }finally{clearTimeout(timeout)}
}
function syncTimes(){
  if(!timingLive())return;
  if(times.busy){times.retry=true;return times.busy}
  times.busy=(async()=>{
    const batch=localTimes().filter(r=>r.pending&&sharedTiming(r.slot));
    try{
      const data=await requestTimes(batch);
      times.server=data;
      for(const row of data){
        const {player,slot,cs,lights}=row,key=timeKey(player,slot),local=lsGet(key,null);
        // A faster attempt may have arrived while this response was in flight.
        if(!validTime(local)||!beats(local,row))lsSet(key,{player,slot,lights,cs,pending:false});
      }
      times.state='ready';
    }catch(_){times.state='offline'}
  })().finally(()=>{
    times.busy=null;
    if(!$('journal').hidden)renderStandings();
    if(!$('atlas').hidden&&state==='menu')renderAtlas();
    if(state==='over'&&mode!=='classic'&&race.timeRecord)renderFinish(true);
    if(times.retry){times.retry=false;syncTimes()}
  });
  return times.busy;
}
function setupStandings(){
  $('openTimes').onclick=()=>openDrawer('journal');
  if(!timingLive())return;
  addEventListener('online',syncTimes);
  if(localTimes().some(row=>row.pending&&sharedTiming(row.slot)))syncTimes();
}
function openStandings(which){
  times.mode=which;renderStandings();
  syncTimes();
}
function renderStandings(){
  const which=times.mode,isCup=which==='classic',sprint=which==='sprint';
  const label=isCup?'Gipfelkönig':sprint?'Weihnachtsblitz':'Lichtermeister';
  const subtitle=isCup?'Wochenwertung · 3, 2 und 1 Pokalpunkt':sprint?'Sonderpreis · 100 m mit Glockenbonus':'Sonderpreis · 8 Etappen mit je 3 Laternen';
  let entries=[],note='';
  if(isCup){
    entries=(board?.best||[]).filter(r=>PEOPLE.some(p=>p.id===r.player))
      .map((r,i)=>({id:r.player,rank:i+1,value:format(r.score)+' P.',detail:r.level+' m'}));
    if(window.KRAX_PREVIEW)entries=PEOPLE.map(p=>[p,lsGet('score_'+p.id,null)]).filter(a=>a[1])
      .sort((a,b)=>b[1].s-a[1].s).map(([p,r],i)=>({id:p.id,rank:i+1,value:format(r.s)+' P.',detail:r.m+' m'}));
    if(!board&&!window.KRAX_PREVIEW)note='Wochenrangliste noch nicht geladen.';
  }else{
    const local=localTimes(),online=sharedTiming(sprint?0:1),shared=online&&times.state==='ready';
    const rows=shared?times.server:local;
    entries=timeLeaders(rows,which).map(r=>({...r,value:r.complete?clockText(r.cs):'–',detail:sprint?'100 m':r.lamps+'/24'}));
    if(!timingLive())note='Proberunde auf diesem Gerät';
    else if(!online)note='Aktuell zählen hier die Zeiten auf diesem Gerät.';
    else if(!shared)note=times.busy||times.state==='initial'?'Zeiten werden geladen …':'Nur auf diesem Gerät · Abgleich ausstehend';
    else if(local.some(r=>r.pending&&sharedTiming(r.slot)))note='Noch nicht alle Zeiten bestätigt.';
    if(!sprint)note+=(note?' · ':'')+'Die Summe deiner acht schnellsten vollständigen Etappen zählt.';
  }
  const header='<div class="prizes">'+[['classic','Gipfeljagd'],['sprint','100 m'],['train','Lichterreise']].map(([key,title])=>
    '<button data-prize="'+key+'" aria-pressed="'+(key===which)+'">'+title+'</button>').join('')+'</div>';
  $('standings').innerHTML=header+'<h3>'+label+'</h3><div class="prizeInfo">'+subtitle+'</div>'+
    (entries.map(e=>'<div class="rank '+(e.id===me?'mine':'')+'"><strong>'+(e.rank||'·')+'</strong>'+
      '<img src="img/h_'+e.id+'.png" alt="">'+nm(e.id)+'<span>'+e.detail+'</span><b>'+e.value+'</b></div>').join('')||
      '<p>'+(isCup?'Noch keine Wertung.':sprint?'Noch keine Zielzeit.':'Noch keine Etappe geschafft.')+'</p>')+
    (note?'<p class="syncNote">'+note+'</p>':'')+'<button id="refreshTimes">Aktualisieren</button>';
  for(const b of $('standings').querySelectorAll('[data-prize]'))b.onclick=()=>openStandings(b.dataset.prize);
  $('refreshTimes').hidden=!timingLive()||(!isCup&&!sprint);
  $('refreshTimes').onclick=()=>{if(isCup)loadBoard();else syncTimes()};
  $('taskBox').hidden=$('kInfo').hidden=$('dayBox').hidden=!isCup||!!window.KRAX_PREVIEW;
  $('mBoard').hidden=true;
}
