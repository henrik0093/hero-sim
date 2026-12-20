'use strict';
// This script shares the game's fixed-step clock. The atlas and unlocks belong to each player.
const glowStyles=[
  [0,'Mondlicht','#99eaff','#e9ffff'],
  [3,'Goldstaub','#ffb332','#fff6a2'],
  [8,'Nordlicht','#37f9c4','#9d8aff'],
  [15,'Glutspur','#fc3564','#ffcb51'],
  [24,'Sternenkrone','#fff1ac','#ff80e2']
];
const night={samples:[],ribbon:[],lanterns:[],shines:[],count:0,stamp:0,scale:1,lag:0,fast:0,modeTip:0};
const lights=()=>{
  const counts=lsGet('lights_'+me,{}),best=personalTimes(me);
  for(let i=0;i<8;i++)if(best[i+1])counts[i]=Math.max(counts[i]||0,best[i+1].lights);
  return counts;
};
const totalLights=()=>Object.values(lights()).reduce((a,b)=>a+b,0);
const routeName=()=>mode==='classic'?'Gipfeljagd':mode==='sprint'?'100 m Sprint':ZONES[race.index][1];
const nextZone=m=>{const z=ZONES[zoneOf(m)+1];return z?z[1]+' in '+(z[0]-m)+' m':'Über den Wolken'};
const format=n=>Number(n).toLocaleString('de-DE');
function setupNight(){
  setupRecap();
  $('trial').hidden=$('probeNote').hidden=!window.KRAX_PREVIEW;
  $('backHome').hidden=!!window.KRAX_PREVIEW;
  $('profile').onclick=$('cast').onclick=()=>openDrawer('whoBox');
  $('settings').onclick=()=>openDrawer('prefs');
  $('close').onclick=closeDrawer;
  $('drawer').onclick=e=>{if(e.target===$('drawer'))closeDrawer()};
  for(const el of document.querySelectorAll('[data-open]'))el.onclick=()=>openDrawer(el.dataset.open);
  $('qBtn').onclick=()=>pauseGame(true);
  $('qGo').onclick=()=>pauseGame(false);
  $('qHome').onclick=home;
  $('restart').onclick=()=>{endAttempt();start()};
  addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(state==='replay')exitRecap();
    else if(!$('drawer').hidden)closeDrawer();
    else if(state==='play')pauseGame(!window.__paused);
    else if(state==='over')home();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pauseGame(true)});
  window.addEventListener('pagehide',()=>{if(state==='play')pauseGame(true)});
  $('who').innerHTML=PEOPLE.map(p=>'<button data-id="'+p.id+'"><img src="img/h_'+p.id+'.png" alt="">'+p.name+'</button>').join('');
  for(const b of $('who').children)b.onclick=()=>{
    me=b.dataset.id;meKnown=true;lsSet('bb_me',me);GH=[];chooseStage();refreshProfile();closeDrawer();
    if(!window.KRAX_PREVIEW)loadBoard().then(loadKrax);
  };
  for(const b of document.querySelectorAll('[data-setting]')){
    b.dataset.label=b.textContent;
    b.onclick=()=>{
      const k=b.dataset.setting;
      if(k==='motion'){$('heroPose').hidden=true;$('heroMe').hidden=false}
      prefs[k]=!prefs[k];savePreferences();
      if(k==='quality'&&prefs.quality)window.loadKraxWorld?.();
      syncPrefs();if(prefs.effects){audioOn();chord(784)}
    };
  }
  const r=rngMaker(272);
  for(let i=0;i<42;i++){
    const t=document.createElement('i');
    t.style.cssText='left:'+100*r()+'%;animation-delay:-'+r()*17+'s;animation-duration:'+(5+r()*14)+'s;width:'+(1+3*r())+'px';
    $('glints').appendChild(t);
  }
  for(const [x,y] of [[11,18],[79,22],[52,28],[89,5],[20,42],[33,66],[66,67],[73,50]]){
    const t=document.createElement('b');t.style.cssText='left:'+x+'%;top:'+y+'%;animation-delay:-'+r()*4+'s';$('glints').appendChild(t);
  }
  img('gifts','stern/gifts.webp');img('canopy','stern/fir.webp');img('laterne','stern/laterne.svg');img('bough','stern/bough.webp');
  syncPrefs();chooseStage();refreshProfile();
}
function chooseStage(){
  const counts=lights();
  $('practice').value=String(Math.max(0,ZONES.findIndex((z,i)=>counts[i]!==3)));
}
function syncPrefs(){
  document.body.classList.toggle('still',!prefs.motion);
  for(const b of document.querySelectorAll('[data-setting]')){
    const on=prefs[b.dataset.setting];b.setAttribute('aria-pressed',String(on));
    b.innerHTML=b.dataset.label+'<span>'+(on?'An':'Aus')+'</span>';
  }
  $('engine').textContent=!prefs.quality?(trialLedge?'Der '+trialLedge+'-m-Test startet mit gezeichneten Ästen.':'Energiesparansicht mit gezeichneten Ästen.'):world&&!world.lost?'3D mit automatischer Auflösung.':'Die gezeichnete Ansicht läuft auch ohne WebGL.';
}
function openDrawer(id){
  const panel=$('drawer');
  $('drawerTitle').textContent=({atlas:'Lichterreise',whoBox:'Wer klettert?',prefs:'Einstellungen',journal:'Rekorde',guide:'Spieltipps'})[id];
  for(const e of panel.querySelectorAll('section'))e.hidden=e.id!==id;
  for(const e of $('who').children)e.classList.toggle('on',e.dataset.id===me);
  if(id==='atlas')renderAtlas();
  if(id==='journal'){renderJournal();openStandings(mode);if(!window.KRAX_PREVIEW)loadBoard()}
  if(id==='prefs')syncPrefs();
  panel.hidden=false;panel.querySelector('.paper').scrollTop=0;
  $('stage').inert=true;
}
function closeDrawer(){$('stage').inert=false;$('drawer').hidden=true}
function endAttempt(){
  if(!window.KRAX_PREVIEW&&state==='play'&&mode==='classic'&&window.BBplay)BBplay.end('abort');
}
function home(){
  endAttempt();state='menu';runSerial++;cancelInput();hideHint();pauseGame(false);stopMusic();
  $('banner').className=$('cb').className='';$('hud').classList.add('hidden');
  $('over').classList.add('hidden');$('menu').classList.remove('hidden');$('qBtn').hidden=true;
  $('practice').value=String(race.index);refreshProfile();
}
let pausedAt=0;
function pauseGame(on){
  if(on&&state!=='play')return;
  if(on===!!window.__paused)return;
  window.__paused=on;$('qSheet').hidden=!on;cancelInput();
  if(on){
    pausedAt=performance.now();stopMusic();
    $('pauseZone').textContent=routeName()+' · '+Math.floor(maxY/PPM)+' m';
    $('pauseTip').textContent=mode==='train'?night.count+' von 3 Laternen entzündet.':mode==='sprint'?'Jede Glocke spart 0,75 Sekunden.':TDAY.task.t+(taskDone?' · geschafft!':' · Tagesaufgabe');
  }else{
    last=performance.now();runT0+=last-pausedAt;acc=0;
    if(state==='play')playMusic();
  }
}
function lampString(n){
  return '<span class="litrow" aria-label="'+n+' von 3 Laternen">'+[0,1,2].map(i=>'<img alt="" class="'+(n>i?'lit':'')+'" src="stern/laterne.svg">').join('')+'</span>';
}
function renderAtlas(){
  const high=lights(),n=totalLights(),best=personalTimes(me);
  const next=glowStyles.find(g=>g[0]>n);
  $('atlas').innerHTML='<p>Für den Lichtermeister zählen deine acht schnellsten Etappen mit je drei Laternen. Schaffe dafür jeweils 50 m.</p>'+
    '<div class="tally"><b>'+n+' / 24</b>'+(next?next[1]+' ab '+next[0]+' Lichtern':'Alle Spuren freigespielt!')+'</div>'+
    '<div id="map">'+ZONES.map(([m,title],i)=>'<button data-route="'+i+'" style="background-image:linear-gradient(0deg,#020b23eb,#07183022),url(img/bg_k'+i+'.jpg)">'+
    '<small>'+(i+1)+' · '+(best[i+1]?.lights===3?clockText(best[i+1].cs):m+' m')+'</small><strong>'+title+'</strong>'+lampString(high[i]||0)+'</button>').join('')+'</div>';
  for(const b of $('map').children)b.onclick=()=>{
    $('practice').value=b.dataset.route;selectMode('train');start();
  };
}
function renderJournal(){
  const lb=classicBest(),spr=lsGet(sprintKey(),null),n=totalLights(),style=lsGet('thread_'+me,0),ranked=personalTimes(me)[0];

  $('personal').innerHTML='<div class="record">'+
    '<img src="img/h_'+me+'.png" alt=""> <div>'+nm(me)+'<b>'+format(lb.s||0)+' Punkte</b></div><strong>'+(lb.m||0)+' m</strong></div>'+
    '<div class="tally"><b>100 m</b>'+(ranked?clockText(ranked.cs):spr?secs(spr.time)+' · lokal':'Noch keine Zeit')+'</div>'+
    '<div class="tally"><b>Sprungspur</b>'+n+' von 24 Lichtern</div>'+
    '<div id="styles">'+glowStyles.map(([min,name,c,d],i)=>'<button data-style="'+i+'" style="--c:'+c+';--d:'+d+'" aria-pressed="'+(style===i)+'" '+(n<min?'disabled':'')+'><i></i>'+name+'<span>'+(n<min?min+' Lichter':i===style?'Aktiv':'Wählen')+'</span></button>').join('')+'</div>';
  for(const b of $('styles').children)b.onclick=()=>{lsSet('thread_'+me,+b.dataset.style);renderJournal()};
  const done=lsGet('bb_krax_task_'+TDAY.k,false);
  $('taskBox').innerHTML='<b class="h">Tagesaufgabe · '+(done?'Geschafft':'+100 Punkte')+'</b>'+TDAY.task.t;
  $('kInfo').hidden=window.KRAX_PREVIEW||times.mode!=='classic';
  if(!window.KRAX_PREVIEW&&window.BBday)BBday(GAME,me,PEOPLE,['dayBox']);
}
function nightStart(){
  clearRecap();
  Object.assign(night,{bonuses:new Map(),doubled:0,samples:[],ribbon:[],lanterns:[],shines:[],count:0,stamp:0,sampleT:0,lag:0,fast:0,queued:null,nextParcel:20,magnet:0,parcel:null,delivered:-1,
    style:glowStyles[lsGet('thread_'+me,0)]||glowStyles[0]});
  night.snowDrift=0;
  $('lamps').hidden=mode!=='train';$('lamps').innerHTML=lampString(0);
  $('hud').classList.toggle('journey',mode==='train');
  if(window.KRAX_PREVIEW){
    KINFO.flags=lsGet('flags',{});for(const f of Object.values(KINFO.flags))f.local=0;
    GH=[];const pb=lsGet('score_'+me,null);
    if(mode==='classic'&&prefs.ghost&&pb?.data?.length>=12)GH.push({id:me,role:'Bestlauf',local:true,level:pb.m,score:pb.s,data:pb.data});
  }
  if(mode!=='train')return;
  // Anchor lamps to three distinct, reachable primary platforms without advancing the course RNG.
  const path=P.filter(p=>p.y>race.base+3*PPM&&p.y<race.finish-1.6*PPM&&!p.side&&!['ground','perch','star'].includes(p.type));
  for(const h of [10,25,40]){
    const target=race.base+h*PPM;
    const cost=p=>Math.abs(p.y-target)+(p.bell?65:0)+(p.type==='crack'?40:0);
    const a=path.filter(p=>!p.lantern).sort((a,b)=>cost(a)-cost(b))[0];
    if(a){a.lantern=true;night.lanterns.push(a)}
  }
}
function lightLanding(p){
  if(p.parcel&&!p.opened){
    p.opened=true;night.magnet=T+8;stats.gifts++;SFX.big();buzz(24);
    night.shines.push({x:p.x,y:p.y,t:T,col:'#fff596'});
    addBonus(50,p.x,p.y+80,'Schlittenpost');hint('Geschenksog · 8 Sekunden<i>Plätzchen, Sterne und Geschenke fliegen zu dir.</i>',2);
  }
  if(!p.lantern||p.lit)return;
  p.lit=true;night.count++;$('lamps').innerHTML=lampString(night.count);
  freeze=Math.max(2,freeze);pl.inv=Math.max(pl.inv,1.3);
  const pitch=[523,659,784][night.count-1];
  chord(pitch);night.shines.push({x:p.x,y:p.y,t:T,col:'#ffd056'});
  float(p.x,p.y+78,'Licht '+night.count+' / 3','#ffe083',1);
  if(night.count===3){firework(3,120);banner('Alle Lichter an!','Jetzt noch ins Ziel.')}
}
function nightStep(dt){
  if(windPh===2)night.snowDrift+=windDir*dt*90;
  parcelStep(dt);
  night.sampleT-=dt;
  if(night.sampleT<=0){
    night.sampleT+=1/8;night.samples.push(Math.round((pl.y-race.base)/PPM*10)/10);
    if(night.samples.length>4800)night.samples.shift();
  }
  if(T-night.stamp>.015){
    night.stamp=T;
    if(!pl.on&&!pl.grab)night.ribbon.push({x:pl.x,y:pl.y+7,t:T,vx:pl.vx,vy:pl.vy,jump:pl.takeoff});
    while(night.ribbon.length&&(T-night.ribbon[0].t>.34||night.ribbon.length>23))night.ribbon.shift();
    while(night.shines.length&&T-night.shines[0].t>1)night.shines.shift();
  }
}
function nightHud(m,gap){
  $('top').classList.toggle('hot',fever>0);
  $('route').classList.toggle('danger',started&&gap<=4&&fever<=0&&freeze<=0);
  if(mode==='classic'){
    const z=zoneOf(m),from=ZONES[z][0],to=ZONES[z+1]?.[0]||from+250;
    $('top').style.setProperty('--progress',clamp((m-from)/(to-from)*100,0,100)+'%');
  }else $('top').style.setProperty('--progress','0%');
}
function pointsReceipt(m){
  const summary=format(m*10)+' Höhenpunkte <span>+</span> '+format(bonus)+' Bonus';
  if(!night.bonuses.size)return '<div class="breakdown">'+summary+'</div>';
  const rows=[...night.bonuses].map(([label,{sum,count}])=>
    '<div><span>'+count+' × '+label+'</span><b>+'+format(sum)+'</b></div>').join('');
  return '<details class="receipt"><summary class="breakdown">'+summary+'</summary>'+
    '<section><div><span>'+format(m)+' m × 10</span><b>'+format(m*10)+'</b></div>'+rows+
    '<div><span>Gesamt</span><b>'+format(pts())+'</b></div>'+
    (night.doubled?'<small>Davon '+format(night.doubled)+' extra durch den heißen Lauf</small>':'')+
    '</section></details>';
}
function nightResult(won){
  $('film').hidden=recap.frames.length<8;
  const m=Math.floor(maxY/PPM),s=pts();
  $('over').scrollTop=0;$('banner').className='';
  $('oKicker').textContent=routeName()+(window.KRAX_PREVIEW?' · Proberunde':'');
  if(mode==='classic'&&window.KRAX_PREVIEW){
    const best=lsGet('score_'+me,null);
    if(started&&(!best||s>best.s))lsSet('score_'+me,{m,s,data:GREC});
  }
  const box=$('summary');box.innerHTML='';
  if(mode==='train'){
    const high=lights(),n=race.previousLights??totalLights();
    if(won){high[race.index]=Math.max(night.count,high[race.index]||0);lsSet('lights_'+me,high)}
    const unlocked=glowStyles.findIndex(g=>g[0]>n&&g[0]<=totalLights());
    if(unlocked>0)lsSet('thread_'+me,unlocked);
    box.innerHTML=lampString(night.count);
    $('oSub').textContent=unlocked>0?glowStyles[unlocked][1]+' freigespielt und aktiviert!':won?totalLights()+' von 24 Lichtern gesammelt':'Erreiche das Ziel, um die Lichter zu behalten.';
  }else if(mode==='classic'){
    $('oSub').innerHTML+=pointsReceipt(m);
    $('oGoal').textContent=stats.perf?stats.perf+' perfekte Landung'+(stats.perf===1?'':'en')+' bei '+stats.jumps+' Sprüngen':'Ziele auf den goldenen Streifen.';
    if(night.samples.length>=4)drawGraph(box);
  }
  $('changeMode').textContent=mode==='train'?'Etappen auswählen':'Zum Startbild';
  $('changeMode').onclick=()=>{home();if(mode==='train')openDrawer('atlas')};
}
function drawGraph(box){
  const arr=night.samples,peak=Math.max(1,...arr),top=arr.indexOf(peak);
  const points=arr.map((h,i)=>[+(300*i/(arr.length-1)).toFixed(1),+(47-clamp(h/peak,0,1)*39).toFixed(1)]);
  const path='M'+points.map(p=>p.join(' ')).join(' L');
  const [x,y]=points[Math.max(0,top)];
  box.innerHTML='<svg viewBox="-4 0 308 50" role="img" aria-label="Höhenverlauf"><defs><linearGradient id="rise" x2="0" y2="1"><stop stop-color="#66eeff" stop-opacity=".44"/><stop offset="1" stop-color="#66eeff" stop-opacity=".02"/></linearGradient></defs><path d="'+path+' L300 50 L0 50Z" fill="url(#rise)"/><path d="'+path+'" stroke="#8cecff" fill="none" stroke-width="2" stroke-linejoin="round"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#ffdb6a"/></svg>';
}
// Pulses, flight ribbons and the guiding lights all live in the same camera space.
function sparkle(x,y,r,angle,col){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();
  ctx.moveTo(0,-r);ctx.quadraticCurveTo(r*.1,-r*.1,r*.74,0);ctx.quadraticCurveTo(r*.1,r*.1,0,r);
  ctx.quadraticCurveTo(-r*.1,r*.1,-r*.74,0);ctx.quadraticCurveTo(-r*.1,-r*.1,0,-r);
  ctx.fillStyle=col;ctx.fill();ctx.restore();
}
function drawLanterns(){
  drawPost();
  if(mode!=='train')return;
  for(const p of night.lanterns){
    const y=sy(p.y)-23,x=p.x-(p.bell?p.w*.27:0);
    if(p.fall||y<-60||y>LH+50)continue;
    ctx.save();
    if(p.lit){
      glow(p.x,y+24,56,'#ffb62c',.68);
      for(let i=0;i<5;i++)sparkle(p.x+Math.sin(i*4+T)*24,y+18-(T*21+i*8)%42,3,T,'#ffe899');
    }else{
      const k=y+Math.sin(T*3+p.id)*2;
      glow(x,k,47,'#ffa015',.84);glow(x,k,24,'#ffe469',.52);
      dimg('laterne',x,k,38,{c:true,rot:.08*Math.sin(T*4)});
      for(let i=0;i<3;i++)sparkle(x+Math.sin(T*2+i*2)*20,k+Math.cos(T*2+i*2)*20,3.8,T,'#fffaae');
    }
    ctx.restore();
  }
}
// A landing travels up the trunk and reaches nearby ornaments a moment
// later. The same world-space event also drives the powder on the boots.
function ornamentSway(x,y){
  if(!prefs.motion||!pl?.contactFX)return 0;
  const c=pl.contactFX,range=Math.hypot(x-c.x,y-c.y),t=T-c.t-range/1280;
  if(t<0||t>1.3||range>360)return 0;
  return (x<c.x?-1:1)*c.power*Math.sin(13*t)*Math.exp(-3.2*t)*(1-range/360);
}
// The same spring moves the mesh, its painted fallback and the boots. All
// three use the visual surface, never the collision plane of the platform.
function branchDip(p){
  if(!prefs.motion||!p||!p.bob||p.type==='ground')return 0;
  return Math.sin((1-p.bob)*17)*p.bob*p.bob*(p.type==='ice'?2:5.2);
}
function drawContact(x,y){
  ctx.save();
  let floor=pl.on;
  if(!floor&&!pl.grab&&pl.vy<=0){
    for(let i=lb(pl.y-106);i<P.length&&P[i].y<=pl.y;i++){
      const p=P[i];
      if(!p.fall&&p!==pl.dropFrom&&Math.abs(x-p.x)<p.w/2+4)floor=p;
    }
  }
  if(floor){
    const gap=Math.max(0,pl.y-floor.y),a=clamp(1-gap/106,0,1);
    const cy=y+gap+1+branchDip(floor);
    ctx.save();ctx.translate(x,cy);ctx.scale(1,.21);
    ctx.globalAlpha*=a*(floor.type==='ice'?.6:1);
    const shadow=ctx.createRadialGradient(0,0,1,0,0,17+11*a);
    shadow.addColorStop(0,'rgba(9,24,57,.67)');shadow.addColorStop(.59,'rgba(16,33,66,.31)');
    shadow.addColorStop(1,'rgba(21,40,78,0)');ctx.fillStyle=shadow;ctx.fillRect(-28,-28,56,56);
    ctx.restore();
    // Two short depressions in the snow. The lead boot touches first.
    // Clip to the actual lip so a hanging toe never prints in midair.
    if(pl.on&&floor.type!=='ice'&&floor.type!=='perch'){
      const off=(x-floor.x)/(floor.w*.5);
      const balance=floor.type==='ground'?0:Math.sign(off)*clamp((Math.abs(off)-.6)*2.5,0,1);
      const age=Math.max(0,T-(pl.touch??-1));
      for(const s of [-1,1]){
        const u=prefs.motion?clamp((age-(s===pl.lead?0:.044))/.075,0,1):1;
        const boot=x+8.5*s-balance*(s*balance>0?7.7:3.76);
        if(u===0||Math.abs(boot-floor.x)>floor.w*.5-2)continue;
        ctx.fillStyle='#153654a8';ctx.beginPath();
        ctx.ellipse(boot,cy-.46,5.7*u,1.55*u,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#e3f7ff';ctx.lineWidth=.85;ctx.beginPath();
        ctx.ellipse(boot,cy,5.9*u,1.7*u,0,.24,2.88);ctx.stroke();
      }
    }
  }
  if(prefs.motion){
    snowSpray(pl.contactFX);
    snowSpray(pl.pushFX);
    if(pl.on&&T-pl.touch<.57&&pl.on.type!=='ground'&&
        !night.shines.some(s=>s.w&&s.t===pl.touch)){
      const u=(T-pl.touch)/.57,w=pl.on.w;
      for(const dir of [-1,1]){
        const dist=dir*(pl.on.x-x)+w*.5;
        if(dist<8)continue;
        const xx=x+dir*dist*(1-(1-u)*(1-u)),yy=y+branchDip(pl.on);
        glow(xx,yy,17,'#ffe281',.34*(1-u));
        sparkle(xx,yy,Math.sin(u*Math.PI)*4,T*3,'#fff2cd');
      }
    }
  }
  ctx.restore();
}
function snowSpray(fx){
  if(!fx)return;
  const dt=T-fx.t,star=fx.kind==='star',lift=fx.kind==='lift',ice=fx.kind==='ice';
  if(dt<0||dt>.49)return;
  const x=fx.x,y=sy(fx.y),u=dt/.49,power=.52+fx.power*.48;
  ctx.save();ctx.lineCap='round';
  if(star){
    const radius=13+48*(1-(1-u)**3);
    ctx.globalCompositeOperation='lighter';
    // The points break away from the star at the second push-off.
    ctx.save();ctx.translate(x,y-13);ctx.rotate(.62*u);
    ctx.globalAlpha=Math.min(.91,u*12)*(1-u)**2;
    ctx.fillStyle='#ffae474d';ctx.strokeStyle='#ffdc82';ctx.lineWidth=1.6;
    ctx.beginPath();
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5-Math.PI/2,r=radius*(j%2?.46:.96);
      ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r*.9);
    }
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4+u*.62-Math.PI*.5;
      ctx.globalAlpha=(1-u)**2;ctx.strokeStyle='#ffae37';ctx.lineWidth=2.7;
      ctx.beginPath();ctx.ellipse(x,y-13,radius,radius*.81,0,a,a+.41);ctx.stroke();
      sparkle(x+radius*Math.cos(a),y-13+radius*.81*Math.sin(a),6*(1-u),a,'#ffe789');
    }
    ctx.restore();return;
  }
  const drift=clamp(fx.speed,-500,500)*(lift?-.26:.12);
  // A low fan of powder from each sole follows the direction of impact.
  // Key the flakes by time and foot; rewinding a run gives the same snow.
  if(!prefs.lessContrast&&!ice){
    for(const side of [-1,1]){
      const age=dt-(lift||side===fx.foot?0:.042);
      if(age<=0||age>.31)continue;
      const f=age/.31,reach=1-(1-f)**3;
      const sole=side*8.5;
      if(fx.width&&Math.abs(fx.offset+sole)>fx.width/2+2)continue;
      const spread=reach*(lift?19:28)*power;
      const height=(lift?5:9)*power*Math.sin(Math.PI*f);
      ctx.save();ctx.translate(x+sole+drift*age,y+.15);ctx.scale(side,1);
      const mist=ctx.createLinearGradient(0,0,0,-height-4);
      mist.addColorStop(0,'#a8c9fa00');mist.addColorStop(.68,'#e7f6ff');mist.addColorStop(1,'#fff');
      ctx.globalAlpha=.73*(1-f);ctx.fillStyle=mist;ctx.beginPath();
      ctx.moveTo(-2,1);ctx.quadraticCurveTo(spread*.52,-1,spread*.85,-height);
      ctx.quadraticCurveTo(spread*1.21,-.4*height,spread*1.05,2);
      ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }
  for(let i=0;i<(prefs.lessContrast?6:14);i++){
    const side=i%2?1:-1,r=.5+.5*Math.sin(i*31.23+fx.x*.33);
    const dx=side*(8+dt*(55+99*r)*power)+drift*dt;
    const dy=(lift?92:136)*power*(1.15-r*.71)*dt-302*dt*dt;
    const k=clamp(1-u*(1.2+r*.6),0,1);
    if(!k)continue;
    ctx.globalAlpha=k*.88;
    if(ice||i%4===0){
      sparkle(x+dx,y-dy,2.8*k+1,dt*11+i,ice?'#a7faff':'#fff5ce');
    }else{
      ctx.fillStyle=i%3?'#fbfeff':'#bde6ff';
      ctx.beginPath();ctx.ellipse(x+dx,y-dy,1.4+1.6*k,1.8*k+.26,-side*.44,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}
function drawSilk(){
  if(!prefs.motion||(prefs.lessContrast&&aim))return;
  const arr=night.ribbon,gold=fever>0||pl.boost,col=gold?'#ff8b1e':night.style[2],edge=gold?'#fff08c':night.style[3];
  ctx.save();ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
  // Twin filaments follow the normal of the sampled trajectory. Their offset
  // is attached to sample time, so individual sparks stay in the same place.
  let prev;
  for(const p of arr){
    const a=clamp(1-(T-p.t)/.34,0,1),len=Math.max(118,Math.hypot(p.vx,p.vy));
    const offset=Math.sin(p.t*27)*(4+5*(1-a)),ox=p.vy/len*offset,oy=p.vx/len*offset;
    const x=p.x,y=sy(p.y);
    if(prev&&p.t-prev.t<.036&&prev.jump===p.jump){
      ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(x,y);
      ctx.strokeStyle=col;ctx.lineWidth=(gold?13:8)*a+.1;ctx.globalAlpha=.16*a;ctx.stroke();
      for(const s of [-1,1]){
        ctx.beginPath();ctx.moveTo(prev.x+s*prev.ox,prev.y+s*prev.oy);ctx.lineTo(x+s*ox,y+s*oy);
        ctx.strokeStyle=s===1?edge:col;ctx.lineWidth=(s===1?2.3:1.55)*a+.1;ctx.globalAlpha=.72*a;ctx.stroke();
      }
      if(Math.floor(p.t*16)!==Math.floor(prev.t*16))sparkle(x+1.5*ox,y+1.5*oy,4*a+1,p.t*8,edge);
    }
    prev={t:p.t,x,y,ox,oy,jump:p.jump};
  }
  ctx.restore();
  if(pl.on&&state==='play'&&!started){
    const a=sy(pl.y),k=(T*1.25)%1;
    ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#ffde81';ctx.globalAlpha=.9*(1-k);
    ctx.beginPath();ctx.ellipse(pl.x,a,20+24*k,4+4*k,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
}
function traceShot(f,c,blind){
  if(blind||!f.dots.length)return;
  ctx.save();ctx.strokeStyle=c;ctx.globalAlpha=.48;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(pl.x,sy(pl.y));
  for(const d of f.dots)ctx.lineTo(d.x,sy(d.y));
  if(f.p)ctx.lineTo(f.x,sy(f.p.y));ctx.stroke();
  const t=(T*1.5)%1,d=f.dots[Math.floor(t*f.dots.length)];
  ctx.globalAlpha=1;glow(d.x,sy(d.y),17,c,.7);sparkle(d.x,sy(d.y),6,T*5,'#fff');
  ctx.restore();
}
function nightOverlay(){
  if(state!=='play'&&state!=='replay')return;
  if(prefs.motion&&!(prefs.lessContrast&&aim))for(const s of night.shines){
    const t=T-s.t;
    if(s.w){
      // A perfect landing sends one warm glint along the snowline.
      // Keep the entire effect at boot level, clear of faces and the aim.
      if(t<0||t>=.48)continue;
      const k=t/.48,r=(s.w*.5-3)*(1-(1-k)**2);
      const dx=pl.on?.y===s.y?pl.on.x:s.center;
      const y=sy(s.y)+(pl.on?.y===s.y?branchDip(pl.on):0);
      ctx.save();ctx.globalCompositeOperation='lighter';
      ctx.lineWidth=2;ctx.lineCap='round';
      for(const sign of [-1,1]){
        const sx=dx+sign*r,tail=dx+sign*r*k*k;
        const beam=ctx.createLinearGradient(tail,y,sx+.01,y);
        beam.addColorStop(0,'#ffb12800');beam.addColorStop(1,'#ffd878');
        ctx.strokeStyle=beam;ctx.globalAlpha=(1-k)*.85;
        ctx.beginPath();ctx.moveTo(tail,y);ctx.lineTo(sx,y);ctx.stroke();
        const flash=Math.sin(k*Math.PI)*(prefs.lessContrast?.46:1);
        sparkle(sx,y-2,6.1*flash,T*4,'#ffef9f');
        if(!prefs.lessContrast)glow(sx,y-1,18,'#ffac29',.42*flash);
      }
      ctx.restore();continue;
    }
    for(let i=0;i<12;i+=prefs.lessContrast?2:1){
      const a=i*Math.PI/6,x=s.x+Math.cos(a)*76*t,y=sy(s.y)-25+Math.sin(a)*58*t-35*t;
      sparkle(x,y,7*(1-t),a+t*3,s.col);
    }
  }
  if(state==='replay')return;
  if(!started&&!aim&&pl.on&&autoGo===0&&prefs.motion){
    const t=(T*.8)%1,y=sy(pl.y)+28+39*t;
    ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI);ctx.strokeStyle='#062149';ctx.lineWidth=5;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(180,y-20);ctx.lineTo(180,y);ctx.moveTo(172,y-8);ctx.lineTo(180,y);ctx.lineTo(188,y-8);ctx.stroke();
    ctx.strokeStyle='#fff7d6';ctx.lineWidth=2.3;ctx.stroke();ctx.restore();
  }
  if(fever>0){
    for(let i=0;i<10;i++){
      const y=LH-((T*200+i*97)%LH),x=i%2?7:LW-7;
      glow(x,y,55,'#ff8900',.26);sparkle(x,y,6,T*2+i,'#fff09a');
    }
  }
  if(aim?.air&&slow){
    ctx.save();ctx.strokeStyle='#fff2a1';ctx.lineWidth=3;ctx.beginPath();
    ctx.arc(pl.x,sy(pl.y)-32,38,-Math.PI/2,Math.PI*2*(1-aim.t/1.5)-Math.PI/2);ctx.stroke();ctx.restore();
  }
}
function checkFrame(dt){
  if(!worldActive||!prefs.quality)return;
  night.lag=Math.max(0,night.lag+(dt>.026?1:-.35));
  night.fast=dt<.019?night.fast+1:0;
  if(night.lag>26){night.scale=Math.max(.56,night.scale-.14);night.lag=night.fast=0}
  if(night.fast>240){night.scale=Math.min(1,night.scale+.08);night.fast=0}
}
function chord(f){
  // Tuned chimes with a short strike and a much softer, long shimmer.
  for(const [mul,volume,decay] of [[1,.056,.42],[2,.021,.34],[3.008,.012,.22],[4.2,.005,.12]]){
    tone(f*mul,decay,'sine',volume);
  }
}
function foreground(){
  const y=sy(0);
  if(y>LH+10||!ok(IM.gifts))return;
  ctx.save();
  const g=ctx.createLinearGradient(0,y,0,y+206);
  g.addColorStop(0,'#7096d000');g.addColorStop(.51,'#4368aaae');g.addColorStop(1,'#0e2859');
  ctx.fillStyle=g;ctx.fillRect(-2,y,364,LH-y);
  const x=prefs.motion?clamp((180-pl.x)*.08,-12,12):0;
  ctx.drawImage(IM.gifts,x-20,y-29,400,200);
  const shade=ctx.createLinearGradient(0,y+121,0,y+176);
  shade.addColorStop(0,'#132b5b00');shade.addColorStop(.9,'#122c58');shade.addColorStop(1,'#122c58');
  ctx.fillStyle=shade;ctx.fillRect(0,y+121,LW,LH);
  glow(x+327,y+57,58,'#ffa33a',.26+.04*Math.sin(T*8));
  ctx.restore();
}
// The sleigh signals a detour, never a compulsory jump. Selection is by height, not elapsed time.
function parcelStep(dt){
  if(mode!=='classic'||!started)return;
  if(maxY/PPM>=night.nextParcel-15){
    const target=night.nextParcel*PPM;
    const p=P.slice(lb(target)).find(a=>!a.side&&!a.bell&&a.type==='normal'&&a.y<target+16*PPM&&!ITEMS.some(i=>i.on===a));
    if(p){p.parcel=true;night.parcel=p;night.delivered=-1}
    night.nextParcel+=65;
  }
  const p=night.parcel;
  if(p&&night.delivered<0&&sy(p.y)>80){
    night.delivered=T;
    if(!lsGet('bb_krax_post',false)){
      hint('Schlittenpost!<i>Lande auf dem Ast mit dem goldenen Päckchen.</i>',2.4);
      lsSet('bb_krax_post',true);
    }
    chord(659);
  }
  if(T>=night.magnet)return;
  for(const item of ITEMS){
    if(item.got||!['cookie','geschenk','stern'].includes(item.k))continue;
    const dx=pl.x-item.x,dy=pl.y+25-item.y;
    if(dx*dx+dy*dy<125*125||item.moving){
      item.on=null;item.moving=true;
      item.x+=dx*Math.min(1,dt*16);item.y+=dy*Math.min(1,dt*16);
      if(dx*dx+dy*dy<29*29)collect(item);
    }
  }
}
function drawPost(){
  if(mode!=='classic')return;
  const p=night.parcel;
  ctx.save();
  if(p&&night.delivered>=0){
    const t=T-night.delivered,x=p.x,y=sy(p.y);
    if(!p.opened&&y<LH+60){
      const k=y-25+2*Math.cos(T*4);
      glow(x,k,52,'#ffb526',.78);
      dimg('geschenk',x,k,37,{c:true,rot:.08*Math.sin(T*4)});
      for(let j=0;j<5;j++)sparkle(x+23*Math.sin(T*2+j*1.257),k+22*Math.cos(T*2+j*1.257),4,T,'#ffec92');
      ctx.strokeStyle='#ffde65';ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(x-p.w*.45,y+3);ctx.lineTo(x+p.w*.45,y+3);ctx.stroke();
    }
    if(t<2.1&&prefs.motion){
      const sx=-59+t*232,py=LH*.21+19*Math.sin(t*2.7);
      for(let j=0;j<12;j++)sparkle(sx-j*7,py+5*Math.sin(j+T*5),4-j*.29,T,'#ffd582');
      dimg('sled',sx,py+13,42,{rot:.13*Math.cos(t*2.7)});
    }
  }
  if(night.magnet>T){
    for(let i=0;i<8;i++){
      const a=i*.785+T*3,r=60-((T*68+i*10)%38);
      sparkle(pl.x+Math.cos(a)*r,sy(pl.y)-30+Math.sin(a)*r,5,a,'#fff0ab');
    }
  }
  ctx.restore();
}
function winterSky(height){
  // Faint curtains behind the branches at altitude. Their own depth keeps the jump surface still.
  if(!prefs.motion||(prefs.lessContrast&&aim))return;
  ctx.save();
  if(height>540){
    const alpha=clamp((height-540)/160,0,1);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<2;i++){
      const y=LH*(.25+i*.12)+36*Math.sin(T*.27+height*.008+i*3);
      const g=ctx.createLinearGradient(0,y-135,0,y+69);
      g.addColorStop(0,'#1c534500');g.addColorStop(.64,i?'#8a57e2':'#24ebb9');g.addColorStop(1,'#0a384600');
      ctx.fillStyle=g;ctx.globalAlpha=.18*alpha;
      ctx.beginPath();ctx.moveTo(-2,y-160);ctx.lineTo(LW+2,y-160);
      for(let x=LW+2;x>=-4;x-=5)ctx.lineTo(x,y+36*Math.sin(x/86+T*.6+i)+12*Math.cos(x/39-T*.33));
      ctx.fill();
    }
  }
  const u=(T/7.2)%1*5;
  if(u<1){
    const x=LW+42-u*(LW+110),y=LH*.08+u*203;
    ctx.globalAlpha=Math.sin(u*Math.PI);ctx.globalCompositeOperation='lighter';
    const fade=ctx.createLinearGradient(x,y,x+87,y-38);
    fade.addColorStop(0,'#fff8c5');fade.addColorStop(1,'#97e3ff00');
    ctx.fillStyle=fade;ctx.beginPath();ctx.moveTo(x,y-1.6);ctx.lineTo(x+87,y-38);ctx.lineTo(x,y+1.6);ctx.fill();
    sparkle(x,y,5,T,'#fff4d8');glow(x,y,15,'#feaf66',.25);
  }
  ctx.restore();
}

// Separate menu clock; the first wave also plays when a new character is chosen.
function animateMenu(now){
  const c=$('heroPose');
  if(typeof KraxFigur==='undefined'||!$('drawer').hidden||document.hidden||
     (!prefs.motion&&!c.hidden)||now-night.menuFrame<33)return;
  night.menuFrame=now;
  const g=c.getContext('2d');if(!g)return;
  g.clearRect(0,0,c.width,c.height);
  const t=(now-night.hello)/1000,phase=prefs.motion?t%9-3.85:-1,flight=.68;
  const dir=Math.floor(t/9)%2?1:-1;
  let p={on:true,menu:true},height=0;
  if(phase>-.38&&phase<flight+.47){
    const kick=t-phase;
    const ready={on:true,pull:.86,aimX:dir*.51};
    const jump={takeoff:kick,launchVy:flight*G/2,vx:dir*99,dir,lead:-dir,spring:.86,
      blendAt:kick,blendTime:.095,fromPose:KraxFigur.capture(me,kick,ready,false)};
    if(phase<0)p={...ready,pull:.86*Math.sin((phase+.38)*Math.PI/.76)**2};
    else if(phase<flight){
      height=4*phase*(flight-phase)/(flight*flight);
      p={...jump,vy:jump.launchVy-G*phase,approach:clamp(1-(flight-phase)/.15,0,1)};
    }else{
      p={on:true,touch:kick+flight,force:1,blendAt:kick+flight,blendTime:.08,
        fromPose:KraxFigur.capture(me,kick+flight,{...jump,vy:-jump.launchVy,approach:1},false)};
    }
  }
  if(prefs.motion&&typeof KraxFigur.scarfStep==='function'){
    const dt=Math.min(.08,Math.max(0,t-(night.clothTime??t)));
    const n=Math.max(1,Math.ceil(dt*120));
    p.scarf=night.menuScarf;
    for(let i=1;i<=n;i++)p.scarf=KraxFigur.scarfStep(p,t-dt+i*dt/n,dt/n,0);
    night.menuScarf=p.scarf;night.clothTime=t;
  }
  $('heroShadow').style.opacity=String(1-.67*height);
  c.style.transform='translate(-50%,'+(-17*height)+'%)';
  if(KraxFigur.paint(g,me,IM['f_'+me],272,538,500,t,p,!prefs.motion)){
    $('heroMe').hidden=true;c.hidden=false;
  }
}

// The same anticipation and recovery drive the 2D and the 3D throwers.
function throwPose(t){
  if(!prefs.motion)return {dx:0,dy:0,tilt:0,turn:0};
  const u=t.wind?clamp(1-t.cd/.5,0,1):0,age=T-(t.released??-2),
    pull=u*u*(3-2*u),snap=clamp(age/.095,0,1),release=clamp(1-(age-.095)/.34,0,1),
    swing=age<.435?(-1+2.35*snap)*release**2:-pull,
    idle=Math.sin(3*T+t.plat.id)*.04;
  return {dx:-t.side*swing*5,dy:Math.max(0,-swing)*4-Math.max(0,swing)*2.7,
    tilt:idle-t.side*swing*.2,turn:t.side*swing*.58};
}
// A shared foreground pass keeps the playable width, spring and surface type
// identical in WebGL, the canvas fallback and replays. Only scene decoration
// is shaded. No filtering of the player portrait or the HUD.
function softenScenery(strength){
  if(!prefs.lessContrast)return;
  ctx.save();
  ctx.fillStyle='#061730';ctx.globalAlpha=strength+(aim?.07:0);
  ctx.fillRect(-OX/SC,0,LW+2*OX/SC,LH);ctx.restore();
}
function ledgeSurface(p){
  if(p.fall||p.type==='ground')return;
  const y=sy(p.y)+branchDip(p);
  if(y<-18||y>LH+10)return;
  const x=p.x,w=p.w,half=w*.5,ice=p.type==='ice',split=p.type==='crack',
    moving=p.type==='move'||p.type==='sled',mini=p.type==='perch',muck=p.puke;
  const cold=ice?'#53dcff':split?'#f4af61':moving?'#84f6ea':'#c3dafa';
  const base=ice?'#126399':split?'#974218':moving?'#137673':'#54779e';
  const h=mini?5:7;
  ctx.save();ctx.translate(x,y);
  ctx.lineJoin='round';ctx.lineCap='round';
  // A dark silhouette and a continuous snow crest remain visible even
  // against white buildings. Horizontal endpoints are the ledge bounds.
  ctx.fillStyle='#081329b8';rr(-half-.8,-2,w+1.6,h+5,4);ctx.fill();
  const g=ctx.createLinearGradient(0,-2.5,0,h);
  g.addColorStop(0,'#ffffff');g.addColorStop(.38,ice?'#c3fbff':'#fffdf4');
  g.addColorStop(.73,cold);g.addColorStop(1,base);
  ctx.fillStyle=g;ctx.strokeStyle='#0a1a33';ctx.lineWidth=2.3;
  if(!ice&&!split&&!moving&&!muck){
    // Leave the actual landing line straight. Give the lower edge a
    // scalloped snow lip instead of a second straight line like a gauge.
    ctx.beginPath();ctx.moveTo(-half+5,-2.7);ctx.lineTo(half-5,-2.7);
    ctx.quadraticCurveTo(half,-2.7,half,2);ctx.quadraticCurveTo(half,h+1,half-5,h);
    const n=Math.max(4,Math.round((w-10)/11)),step=(w-10)/n;
    for(let i=0;i<n;i++){
      const end=half-5-step*i,drop=1.5+2.3*Math.sin(p.id*5+i*11);
      ctx.quadraticCurveTo(end-step*.61,h+drop,end-step,h);
    }
    ctx.quadraticCurveTo(-half,h,-half,2);ctx.quadraticCurveTo(-half,-2.7,-half+5,-2.7);ctx.closePath();
  }else rr(-half,-2.7,w,h+2.7,Math.min(4,h*.58));
  ctx.stroke();ctx.fill();
  ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(-half+4,-1.5);ctx.lineTo(half-4,-1.5);ctx.stroke();
  if(ice){
    for(let i=0;i<Math.floor(w/18);i++){
      const a=-half+9+i*18;
      ctx.fillStyle='#8feaff';ctx.beginPath();ctx.moveTo(a-3,h-2);ctx.lineTo(a,h+5+(i%2)*3);
      ctx.lineTo(a+3,h-2);ctx.fill();
      ctx.strokeStyle='#fff';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(a-3,3);ctx.lineTo(a+1,-1);ctx.stroke();
    }
  }
  if(moving){
    ctx.strokeStyle='#0b5560';ctx.lineWidth=1.6;
    for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(s*(half-12),.3);ctx.lineTo(s*(half-9),2.5);ctx.lineTo(s*(half-12),4.7);ctx.stroke();
    }
  }
  if(split){
    ctx.strokeStyle='#40212b';ctx.lineWidth=2.8;
    for(const s of [-1,1]){
      const a=s*w*.275;
      ctx.beginPath();ctx.moveTo(a-1,-3);ctx.lineTo(a+2,1);ctx.lineTo(a-1,4);ctx.lineTo(a+1,h+1);ctx.stroke();
    }
  }
  if(muck){
    ctx.fillStyle='#a1cc30';rr(-half+1,-3,w-2,6,3);ctx.fill();
    ctx.fillStyle='#cbe657';rr(-half+5,-2,w-10,1.8,.9);ctx.fill();
  }
  // The golden section always spans the existing perfect-landing window.
  if(p.y>lastLandY+8){
    const r=w*.12,medal=ctx.createLinearGradient(0,-3,0,5);
    medal.addColorStop(0,'#fff6a4');medal.addColorStop(.34,'#ffd64b');medal.addColorStop(1,'#e28113');
    ctx.fillStyle=medal;ctx.strokeStyle='#713814';ctx.lineWidth=1.25;
    ctx.beginPath();ctx.moveTo(-r,-2.6);ctx.lineTo(r,-2.6);ctx.lineTo(r-1,4.7);
    ctx.quadraticCurveTo(0,8,-r+1,4.7);ctx.closePath();ctx.stroke();ctx.fill();
    ctx.strokeStyle='#fffbcc';ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(-r+2,-1);ctx.lineTo(r-2,-1);ctx.stroke();
    if(r>8)sparkle(0,1.9,3.8,0,'#fffbe1');
  }
  ctx.restore();
}
function highlightLanding(f,color){
  const p=f.p,y=sy(p.y)+branchDip(p),w=p.w;
  ctx.save();ctx.translate(p.x,y);
  // Only the real platform gets solid brackets. The faint dashed position
  // shows where a moving ledge will be when the player reaches it.
  for(const s of [-1,1]){
    const x=s*(w/2+3);
    ctx.beginPath();ctx.moveTo(x-s*6,-6);ctx.lineTo(x,-6);ctx.lineTo(x,10);ctx.lineTo(x-s*6,10);
    ctx.strokeStyle='#09162e';ctx.lineWidth=5;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.stroke();
  }
  if(Math.abs(f.cx-p.x)>5){
    ctx.setLineDash([4,4]);ctx.strokeStyle=color;ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(f.cx-p.x-w/2,-5);ctx.lineTo(f.cx-p.x+w/2,-5);ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.translate(f.x-p.x,0);ctx.fillStyle=color;ctx.strokeStyle='#061934';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-6,-15);ctx.lineTo(6,-15);ctx.lineTo(0,-7);ctx.closePath();ctx.stroke();ctx.fill();
  ctx.restore();
}
// Keep score popups away from the head, other popups and the next step.
function scoreLane(x,y,r,placed){
  const head=sy(pl.y),origin=y;
  for(let n=0;n<10;n++){
    y=origin+((n+1)>>1)*19*(n%2?-1:1);
    if(y<90||y>LH-22)continue;
    if(Math.abs(x-pl.x)<r+27&&y>head-104&&y<head+12)continue;
    if(placed.some(a=>Math.abs(a.x-x)<r+a.r&&Math.abs(a.y-y)<20))continue;
    let blocked=false;
    const worldY=cam+LH-y;
    for(let i=lb(worldY-18);i<P.length&&P[i].y<worldY+24;i++){
      const p=P[i];
      if(!p.fall&&Math.abs(x-p.x)<r+p.w/2+3){blocked=true;break}
    }
    if(!blocked){placed.push({x,y,r});return y}
  }
  return null;
}
