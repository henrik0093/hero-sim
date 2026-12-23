// Run from any directory with "node --test baumshow/stern/probe.mjs".
// Tests the actual classic scripts; no real browser storage or network access.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
import {performance} from 'node:perf_hooks';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const core=read('../kraxler.html').split('src="stern/rueckblick.js')[1].split('<script>')[1].split('</script>')[0];
function simulate(fn,liveStorage=false,search='',preview=true){
  const noop=()=>{},ui=new Map(),storage=new Map(),requests=[];
  function element(){
    const paint=new Proxy({
      createLinearGradient:()=>({addColorStop:noop}),
      createRadialGradient:()=>({addColorStop:noop}),
      isContextLost:()=>false,measureText:s=>({width:String(s).length*6})
    },{get:(t,k)=>t[k]??noop});
    return {getContext:()=>paint,pause:noop,play:()=>Promise.resolve(),
      listeners:{},addEventListener(type,fn){this.listeners[type]=fn},setPointerCapture:noop,
      classList:{toggle:noop,add:noop,remove:noop},setAttribute:noop,
      style:{setProperty:noop},querySelector:element,querySelectorAll:()=>[],
      appendChild:noop,children:[],options:[],value:'0',dataset:{}};
  }
  const sandbox={assert,performance,location:{search},AbortController,Path2D:class {},innerWidth:390,innerHeight:844,devicePixelRatio:2,
    document:{...element(),body:element(),documentElement:element(),createElement:element,
      getElementById(id){if(!ui.has(id))ui.set(id,element());return ui.get(id)}},
    navigator:{},Image:class {},addEventListener:noop,requestAnimationFrame:noop,
    setTimeout:noop,clearTimeout:noop,matchMedia:()=>({matches:false}),
    KRAX_PREVIEW:preview,fetch:(...a)=>{requests.push(a);throw Error('Network access')},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};
  sandbox.window=sandbox;
  const result=runInNewContext([read('figur.js'),read('zeiten.js'),read('nacht.js'),read('rueckblick.js'),core,'Math.random=rngMaker(2612);('+fn+')()'].join('\n;'),sandbox);
  assert.equal(requests.length,0);
  if(!liveStorage)assert.ok([...storage.keys()].every(k=>k.startsWith('sternennacht1:')));
  return result;
}

test('62 m – both sides remain solid within the 8 px landing tolerance',()=>simulate(()=>{
  for(const side of [-1,1]){
    start();const a=P.find(p=>Math.abs(p.y-1848)<1);
    pl.x=a.x+side*(a.w/2+7.5);pl.y=a.y+.3;pl.on=null;pl.vy=-80;maxY=1876;
    wineY=a.y-300;cam=a.y-LH*.36;
    for(let i=0;i<120;i++){step(1/120);assert.equal(pl.on,a)}
    aim={sx:160,sy:450,cx:151,cy:573,air:false};release();
    assert.equal(stats.jumps,1);assert.ok(pl.vy>0);
  }
}));
test('Rapid jump is only buffered until the next touchdown',()=>simulate(()=>{
  for(const age of [.01,.15]){
    start();pl.on=null;pl.y=.3;pl.vy=-80;
    night.queued={expires:T+.14-age,sx:150,sy:300,cx:150,cy:415,air:false};
    step(1/120);assert.equal(stats.jumps,age<.14?1:0);assert.equal(night.queued,null);
  }
}));
test('A lamp is redeemed once, awards require finishing, progress is per player',()=>simulate(()=>{
  selectMode('train');
  for(let i=0;i<8;i++){
    $('practice').value=String(i);start();
    assert.equal(night.lanterns.length,3);
    for(const a of night.lanterns){lightLanding(a);lightLanding(a)}
    assert.equal(night.count,3);showCourse(false);assert.equal(totalLights(),i*3);
    showCourse(true);assert.equal(totalLights(),(i+1)*3);
  }
  me='alica';assert.equal(totalLights(),0);
}));
test('Only classic runs get sleigh mail, the effect expires and recap is bounded',()=>simulate(()=>{
  start();started=true;maxY=6*PPM;parcelStep(1/120);
  assert.ok(night.parcel);lightLanding(night.parcel);lightLanding(night.parcel);
  assert.equal(stats.gifts,1);assert.equal(night.magnet-T,8);
  for(let i=0;i<360;i++){T+=.04;rememberFrame()}
  assert.ok(night.magnet<T);assert.ok(recap.frames.length<=245);
  assert.ok(T-recap.frames[0].T<=8);
  selectMode('sprint');start();assert.equal(night.parcel,null);
  assert.equal(recap.frames.length,0);assert.equal(night.magnet,0);
}));
test('A preview round and a restart do not submit any scores',()=>simulate(()=>{
  start();started=true;maxY=1876;bonus=165;die();assert.equal(pts(),785);
  start();assert.equal(pts(),0);
}));

test('The breakdown includes each bonus once and counts only the extra half of a doubled award',()=>simulate(()=>{
  start();maxY=1876;
  addBonus(5,0,0,'');addBonus(10,0,0,'PERFEKT',null,'Perfekt');
  addBonus(50,0,0,'Schlittenpost');fever=1;addBonus(50,0,0,'Geschenk');
  assert.equal(pts(),785);assert.equal(night.doubled,50);
  assert.equal([...night.bonuses.values()].reduce((acc,b)=>acc+b.sum,0),165);
  assert.match(pointsReceipt(62),/620 Höhenpunkte.*165 Bonus.*1 × Geschenk.*\+100.*785/);
  start();assert.equal(night.bonuses.size,0);assert.equal(night.doubled,0);
  for(const entry of ['sprint','train']){
    selectMode(entry);start();addBonus(50,0,0,'Geschenk');
    assert.equal(night.bonuses.size,0);assert.equal(FLO.at(-1).s,'Geschenk');
  }
}));
test('All eight articulated characters keep a finite pose, a consistent replay and unchanged physics',()=>simulate(()=>{
  const transforms=[];
  const painter=new Proxy({canvas:{}},{get:(target,key)=>target[key]||((...args)=>{
    if(key==='createLinearGradient')return {addColorStop:()=>{}};
    if(key==='rotate'||key==='translate'||key==='scale'){
      assert.ok(args.every(Number.isFinite));transforms.push(...args);
    }
  })});
  start();assert.equal(PEOPLE.length,8);
  document.createElement=()=>({getContext:()=>painter});
  for(const {id} of PEOPLE){
    const original=JSON.stringify(pl),photo={complete:true,naturalWidth:320};
    const draw=p=>{
      transforms.length=0;
      const head=KraxFigur.paint(painter,id,photo,180,520,96,2,p);
      assert.ok(head.y>385&&head.y<455);assert.ok(transforms.length>50);return transforms.slice();
    };
    const idle=draw(pl);
    const jump={...pl,on:null,vx:230,vy:685,takeoff:1.9,lead:-1};
    const first=draw(jump);assert.notDeepEqual(first,idle);
    assert.notDeepEqual(first,draw({...jump,vy:-600}));
    assert.notDeepEqual(idle,draw({...pl,pull:.9,aimX:-.3}));
    draw({...pl,touch:1.93,force:1.1});draw({...jump,grab:{side:-1}});
    draw({...jump,stun:.3});draw({...jump,rocket:2});draw({...pl,won:true});
    assert.deepEqual(draw(jump),first);assert.equal(JSON.stringify(pl),original);
  }
}));
test('Drawing a later position cannot alter the recorded edge balance or charge',()=>simulate(()=>{
  start();started=true;
  const edge=P[1];pl.on=edge;aim={sx:100,cx:96,sy:190,cy:310,air:false};
  const x=edge.x;rememberFrame(true);edge.x+=20;aim=null;
  assert.equal(recap.frames.at(-1).pl.on.x,x);assert.equal(recap.frames.at(-1).charge.pow,1);
}));

test('The two time awards never write to the cup. A faster incomplete stage is ineligible',()=>simulate(()=>{
  window.KRAX_PREVIEW=false;meKnown=true;
  const sent=[];
  fetch=(url,opt)=>{sent.push([url,JSON.parse(opt.body).results]);return new Promise(()=>{})};
  start();const before=pts();
  recordFinish('sprint',{elapsed:22.25},3,0);
  recordFinish('sprint',{elapsed:23.1},1,0);
  assert.equal(timeLeaders(localTimes(),'sprint')[0].cs,2000);
  for(let i=0;i<8;i++)recordFinish('train',{index:i,elapsed:12},0,i===7?2:3);
  assert.equal(timeLeaders(localTimes(),'train')[0].rank,undefined);
  recordFinish('train',{index:7,elapsed:15},0,3);
  recordFinish('train',{index:7,elapsed:9},0,2);
  assert.equal(timeLeaders(localTimes(),'train')[0].cs,9900);
  recordFinish('train',{index:7,elapsed:14.25},0,3);
  assert.equal(timeLeaders(localTimes(),'train')[0].cs,9825);
  assert.equal(localTimes().length,9);assert.equal(pts(),before);
  assert.equal(timeLeaders([...localTimes(),{player:'moni',slot:0,cs:1930,lights:0}],'sprint')[0].id,'moni');
  // Only the sprint is shared, and only through its own endpoint.
  assert.equal(sent.length,1);assert.equal(sent[0][0],API+'-zeiten');
  assert.equal(sent[0][1].length,1);assert.equal(sent[0][1][0].slot,0);assert.equal(sent[0][1][0].cs,2000);
  window.KRAX_PREVIEW=true;assert.equal(localTimes().length,0);
},true));

test('New devices must pick a player before ranked play',()=>simulate(()=>{
  window.KRAX_PREVIEW=false;meKnown=false;start();
  assert.equal(state,'menu');assert.equal($('drawer').hidden,false);
  meKnown=true;start();assert.equal(state,'play');
},true));

test('Only a confirmed, long enough classic run submits a score. Replay and both side modes stay separate',async()=>{
  await simulate(async()=>{
    const sent=[];
    window.KRAX_PREVIEW=false;meKnown=true;
    window.fetch=async(url,opt)=>{
      assert.equal(url,API);sent.push(JSON.parse(opt.body));
      return {ok:true,json:async()=>({ok:true})};
    };
    start();runT0=performance.now()-14000;started=true;maxY=1876;bonus=165;
    GREC=Array(20).fill(10);await saveRound();
    assert.equal(sent.filter(b=>b.game==='krax'&&b.score===785).length,1);
    assert.equal(sent.filter(b=>b.kstat?.m===62&&b.kstat.score===785).length,1);
    assert.equal(sent.filter(b=>b.kghost).length,1);
    runT0=performance.now()-7000;await saveRound();
    assert.equal(sent.length,4);assert.ok(sent[3].kstat);
    for(const which of ['sprint','train']){mode=which;await saveRound()}
    window.BB_TEST=4;mode='classic';await saveRound();
    assert.equal(sent.length,4);
  },true);
});

test('The first frame inherits the exact crouch, flight opens at the apex, and each boot returns to the branch',()=>simulate(()=>{
  for(const {id} of PEOPLE){
    me=id;start();T=1;
    aim={sx:150,sy:310,cx:136,cy:425,air:false};
    const sample=()=>KraxFigur.capture(id,T,playerPose(aim&&launchVec()),false);
    const ready=sample(),v=launchVec();release();
    assert.deepEqual(sample(),ready);
    assert.equal(pl.vx,v.vx);assert.equal(pl.vy,v.vy);
    for(let i=0;i<18;i++)step(1/120);
    const high=sample();
    assert.ok(high.arms[1].b>2.65);
    assert.ok(high.legs[0].y+28<high.legs[1].y);
    const mid=KraxFigur.capture(id,T+.3,{...pl,vy:0},false);
    assert.ok(mid.legs[1].x-mid.legs[0].x>132);
    pl.vy=-610;const air=sample();land(P[1]);assert.deepEqual(sample(),air);
    T+=.08;const squat=sample();T+=.4;const rest=sample();
    assert.ok(squat.hipY-rest.hipY>36);
    for(const a of [squat,rest])assert.ok(a.legs.every(l=>l.y===-51));
  }
}));

test('A star jump blends from flight, keeps its own momentum and can be replayed without changing the scarf',()=>simulate(()=>{
  start();prefs.motion=true;pl.stars=1;aim={sx:148,sy:240,cx:119,cy:360};release();
  for(let i=0;i<27;i++)step(1/120);
  const old=KraxFigur.capture(me,T,playerPose(null),false);
  aim={sx:148,sy:240,cx:184,cy:360,air:true};
  const v=launchVec();release();assert.equal(pl.stars,0);assert.ok(pl.boost);
  assert.deepEqual(pl.fromPose,old);assert.equal(pl.vy,v.vy);assert.equal(pl.vx,v.vx);
  rememberFrame(true);
  const sample=recap.frames.at(-1),angles=[...sample.pl.scarf];
  for(let i=0;i<35;i++)step(1/120);
  assert.deepEqual([...sample.pl.scarf],angles);assert.notDeepEqual([...pl.scarf],angles);
  assert.ok(pl.scarf.every(Number.isFinite));
  assert.equal(sample.pl.pushFX.kind,'star');
  assert.equal(stats.starJumps,1);assert.equal(stats.jumps,2);
  assert.ok(pl.scarf[0]>0);
}));

test('Ornament response and branch bounce are cosmetic, bounded and disabled for reduced motion',()=>simulate(()=>{
  start();prefs.motion=true;
  pl.contactFX={x:170,y:100,t:T,power:1};T+=.21;
  const p={bob:.87,type:'normal',y:100};
  assert.ok(branchDip(p)>2);assert.equal(p.y,100);
  assert.ok(ornamentSway(280,100)>0);
  assert.equal(ornamentSway(170,550),0);
  prefs.motion=false;assert.equal(ornamentSway(280,100),0);assert.equal(branchDip(p),0);
}));

test('The 62 m shortcut is isolated and only works in a preview',()=>{
  simulate(()=>{
    start();assert.equal(Math.floor(maxY/PPM),62);assert.equal(pl.stars,1);
    assert.ok(pl.on&&Math.abs(pl.y-1848)<1);
    assert.match(storageKey('bb_krax_best'),/^sternennacht62:/);
    for(let i=0;i<120;i++)step(1/120);
    assert.ok(pl.on);aim={sx:170,sy:560,cx:200,cy:673,air:false};release();
    assert.ok(pl.vy>0);assert.equal(stats.jumps,1);
  },false,'?probe=62');
  simulate(()=>{
    meKnown=true;start();assert.equal(pl.y,0);assert.equal(pts(),0);assert.equal(pl.stars,0);
  },true,'?probe=62',false);
});
test('Clear ledges leave the forecast unchanged and keep text off faces and landing surfaces',()=>simulate(()=>{
  start();assert.equal(prefs.lessContrast,false);
  aim={sx:170,sy:400,cx:164,cy:520,air:false};
  const v=launchVec(),f=forecast(v);
  prefs.lessContrast=true;assert.deepEqual(forecast(v),f);
  const p=P[1],placed=[],y=scoreLane(p.x,sy(p.y),38,placed);
  assert.ok(y!==null);assert.ok(Math.abs(y-sy(p.y))>17);
  assert.ok(y<sy(pl.y)-104||y>sy(pl.y)+12||Math.abs(p.x-pl.x)>65);
  p.bob=.8;
  const old=JSON.stringify(p);
  assert.ok(Number.isFinite(branchDip(p)));assert.equal(JSON.stringify(p),old);
}));

test('The 62 m view paints the branch and character before hiding the menu, even with no images loaded',()=>simulate(()=>{
  let drawn=0,hidden=false;
  const paint=drawPlayer;
  drawPlayer=()=>{paint();drawn++};
  $('menu').classList.add=k=>{if(k==='hidden'){hidden=true;assert.ok(drawn>0)}};
  assert.equal(prefs.quality,false);
  assert.equal(prefs.lessContrast,false);
  start();assert.equal(state,'play');assert.ok(hidden);assert.equal(drawn,1);
  assert.equal(Math.floor(maxY/PPM),62);assert.ok(pl.on);
  prefs.lessContrast=true;savePreferences();
  assert.equal(lsGet('kraxPrefs',null).quality,true);
  assert.equal(lsGet('kraxPrefs',null).lessContrast,true);
  draw();assert.equal(drawn,2);
},false,'?probe=62&v=6'));

test('A failed 3D canvas copy redraws the same frame in 2D and the jump remains available',()=>simulate(()=>{
  start();const edge=P.find(p=>Math.abs(p.y-1848)<1);
  Object.assign(pl,{x:edge.x,y:edge.y,on:edge});cam=edge.y-LH*.36;maxY=1876;wineY=edge.y-260;
  let tried=0,painted=0;
  const sentinel={},paint=drawPlayer,copy=ctx.drawImage,old=console.warn;
  drawPlayer=()=>{paint();painted++};
  world={canvas:sentinel,render(){tried++},lost:false};
  ctx.drawImage=(img,...args)=>{if(img===sentinel)throw Error('WebGL transfer failed');copy(img,...args)};
  try{
    console.warn=()=>{};draw();
    assert.equal(tried,1);assert.equal(painted,1);assert.equal(worldActive,false);assert.equal(prefs.quality,false);
    assert.equal(pl.on,edge);assert.equal(pts(),620);
    aim={sx:150,sy:310,cx:151,cy:390,air:false};release();
    assert.equal(stats.jumps,1);assert.ok(pl.vy>0);draw();
    assert.equal(painted,2);assert.equal(tried,1);
  }finally{console.warn=old}
}));

test('A temporarily empty viewport and one lost frame recover without a blank start screen',()=>simulate(()=>{
  innerHeight=innerWidth=0;resize();
  assert.ok(cv.width>0&&cv.height>0&&Number.isFinite(LH)&&SC>0);
  let attempts=0;const paint=drawScene,old=console.warn;
  drawScene=()=>{if(++attempts===1)throw Error('Frame unavailable');paint()};
  try{console.warn=()=>{};start();assert.equal(attempts,2);assert.equal(state,'play');assert.ok(pl.on)}
  finally{console.warn=old}
},false,'?probe=62'));

test('Gipfeljagd reaches the 62 m ledge from the ground and continues in both contrast settings',()=>simulate(()=>{
  for(const soft of [false,true]){
    prefs.lessContrast=soft;
    start();
    assert.equal(pl.y,0);
    let atLedge=false;
    for(let n=0;n<26&&pl.y<PPM*65;n++){
      // After a snowball hit the controls unlock when the stun wears off.
      for(let i=0;i<120&&!canAim();i++)step(1/120);
      assert.ok(canAim());
      const target=P.find(p=>p.y>pl.y+8&&!p.side&&p.type!=='perch');
      assert.ok(target);
      // Aim for the centre of the next snowy branch after 72 physics ticks.
      const d=72/120,vx=(target.x-pl.x)/d,vy=(target.y-pl.y)/d+G*(d+1/120)/2;
      const speed=Math.hypot(vx,vy),pull=PULL*(speed-300)/(VMAX-300);
      aim={sx:160,sy:310,cx:160-pull*vx/speed,cy:310+pull*vy/speed,air:false};
      release();
      assert.equal(pl.on,null);
      for(let i=0;i<180&&!pl.on&&state==='play';i++){
        step(1/120);
        if(i%24===0)draw();
      }
      assert.equal(state,'play');assert.ok(pl.on);
      draw();
      if(Math.abs(pl.y-1848)<1)atLedge=true;
    }
    assert.ok(atLedge);
    assert.ok(pl.y>=65*PPM);
  }
}));

test('The boots reach only for a branch on the actual path, including moving or missed ledges',()=>simulate(()=>{
  start();prefs.motion=true;
  const edge=P[1];
  Object.assign(pl,{x:180,y:edge.y+23,on:null,vx:0,vy:-405});
  Object.assign(edge,{x:180,bx:180,w:70,type:'move',amp:38,sp:1.75,ph:-T*1.75});
  const before=JSON.stringify([pl,edge,stats]);
  const weight=landingPose(0);
  assert.ok(weight>.65&&weight<1);
  assert.equal(JSON.stringify([pl,edge,stats]),before);
  edge.bx=300;assert.equal(landingPose(0),0);
  edge.bx=180;pl.dropFrom=edge;assert.equal(landingPose(0),0);
  pl.dropFrom=null;edge.fall=1;assert.equal(landingPose(0),0);
  edge.fall=0;prefs.motion=false;assert.equal(landingPose(0),0);
}));

test('Short and long jumps keep exactly the same track, score and timing with motion disabled',()=>{
  const run=motion=>simulate(()=>{
    prefs.motion=location.search.includes('motion=1');start();
    const frames=[];
    for(const len of [48,97,119]){
      aim={sx:170,sy:320,cx:162,cy:320+len,air:false};release();
      for(let i=0;i<200;i++){
        step(1/120);frames.push([pl.x,pl.y,pl.vy,pl.on?.id,T,pts()]);
        if(pl.on||state!=='play')break;
      }
    }
    assert.equal(stats.jumps,3);
    return JSON.stringify(frames);
  },false,'?probe=62&motion='+Number(motion));
  assert.equal(run(true),run(false));
});

test('Flight opens into a split step, then the lead foot arrives before the other sole in all eight outfits',()=>simulate(()=>{
  for(const {id} of PEOPLE)for(const dir of [-1,1]){
    const p={dir,lead:dir,vy:-350,launchVy:785,vx:dir*120,approach:1};
    const a=KraxFigur.capture(id,2,p,false);
    assert.equal(a.legs.find(l=>l.s===dir).y,-51);
    assert.ok(a.legs.find(l=>l.s!==dir).y<-72);
    const star=KraxFigur.capture(id,2,{...p,approach:0,takeoff:1.85,boost:true,vy:430},false);
    assert.ok(star.legs[1].x-star.legs[0].x>172);
    assert.ok(Math.abs(star.lean+star.nod)<.52);
    assert.notEqual(star.arms[0].rise,star.arms[1].rise);
  }
}));

test('Landing flashes, snow and score text stay in separate layers in play and replay',()=>simulate(()=>{
  start();prefs.motion=true;
  const p=P[1];pl.x=p.x;pl.y=p.y;pl.on=null;pl.vy=-410;started=true;land(p);T+=.11;
  assert.equal(stats.perf,1);assert.equal(night.shines.at(-1).w,p.w);
  const order=[],fx=drawFx,player=drawPlayer,labels=drawLabels;
  drawFx=()=>{order.push('snow');fx()};
  drawPlayer=()=>{order.push('player');player()};
  drawLabels=()=>{order.push('points');labels()};
  const original=pts();rememberFrame(true);draw();
  state='replay';recap.idx=-1;recap.at=T;animateRecap(0);
  assert.deepEqual(order,['snow','player','points','snow','player','points']);
  assert.equal(pts(),original);assert.equal(stats.perf,1);
}));

test('417 m – a fresh drag after the impact lands on the next branch, exactly once',()=>simulate(()=>{
  me='henrik';start();assert.equal(Math.floor(maxY/PPM),417);
  assert.equal(PROJ.length,1);assert.equal(PROJ[0].who,'selina');
  const branch=pl.on,t=TH.find(t=>t.id==='moni'&&t.rec);
  assert.equal(branch.y,t.plat.y);assert.equal(P.includes(t.plat),false);
  assert.ok(sharesSpace(t));assert.equal(t.L,417);
  const tap=(k,x,y,id=1)=>cv.listeners['pointer'+k]({clientX:x*SC+OX,clientY:y*SC,button:0,pointerId:id,timeStamp:T*1000,preventDefault(){}});
  tap('down',180,330);tap('move',173,432);
  for(let i=0;i<280&&!pl.stun;i++)step(1/120);
  assert.equal(lastHit,'selina');assert.equal(finger,null);assert.equal(aim,null);
  for(let i=0;i<27;i++)step(1/120);
  assert.equal(pl.on,branch);assert.ok(pl.stun>0);assert.equal(t.wind,0);
  tap('up',170,450);tap('down',180,330,2);tap('move',162,432,2);
  for(let i=0;i<20;i++)step(1/120);
  tap('up',162,432,2);assert.equal(night.queued?.ledge,branch);assert.equal(stats.jumps,0);
  hud();assert.equal($('fine').textContent,'Sprung vorgemerkt');
  for(let i=0;i<19;i++)step(1/120);
  assert.ok(pl.vy>0);assert.equal(stats.jumps,1);assert.equal(night.queued,null);draw();
  for(let i=0;i<150&&!pl.on;i++)step(1/120);
  assert.ok(pl.on&&pl.y>branch.y,'next ledge at '+pl.x+', '+pl.y/PPM);
  assert.equal(stats.jumps,1);assert.equal(overtaken.filter(id=>id==='moni').length,1);
},true,'?test=4&probe=417'));

test('417 m – the practice shortcut is disabled in competition',()=>simulate(()=>{
  meKnown=true;start();assert.equal(pl.y,0);assert.equal(pts(),0);assert.ok(!trialLedge);
},true,'?probe=417',false));

test('A queued recovery jump expires on a fall, interruption, or a new round',()=>simulate(()=>{
  for(const reason of ['fall','cancel','restart']){
    start();pl.stun=.16;night.queued={expires:T+.24,ledge:pl.on,sx:150,sy:300,cx:151,cy:415,air:false};
    if(reason==='fall'){pl.y+=12;pl.on=null}
    if(reason==='cancel')cancelInput();
    if(reason==='restart')start();
    for(let i=0;i<36;i++)step(1/120);
    assert.equal(stats.jumps,0);assert.equal(night.queued,null);
  }
}));

test('Fall warnings count distinct players, never repeat in a zone and respect reduced contrast',()=>simulate(()=>{
  me='henrik';start();
  const falls=[{player:'eric',m:415},{player:'eric',m:416},{player:'moni',m:417}];
  assert.equal(fallHotspots(falls,[]).length,0);
  assert.equal(fallHotspots(falls,[422]).length,0);
  hotspots=fallHotspots([...falls,{player:'henrik',m:420},null,{player:'nope',m:417}],[420,420]);
  assert.equal(hotspots.length,1);assert.equal(hotspots[0].players,3);
  assert.equal(fallWarning(417),'Hier stürzten 3 Spieler');
  assert.equal(fallWarning(421),'');assert.equal(fallWarning(408),'');
  prefs.lessContrast=true;assert.equal(fallWarning(417),'');
  prefs.lessContrast=false;mode='train';assert.equal(fallWarning(417),'');
  const dense=[];
  for(let m=20;m<1020;m+=10)for(const player of ['eric','moni','alica'])dense.push({player,m});
  const areas=fallHotspots(dense,[]);
  assert.ok(areas.length>1);assert.equal(new Set(areas.map(a=>a.zone)).size,areas.length);
  for(const a of areas)for(const b of areas)if(a!==b)assert.ok(Math.abs(a.low-b.low)>=40);
}));

test('The occupied 417 m branch cannot fire at point-blank range and the record stays at 417 m',()=>simulate(()=>{
  me='henrik';REC={eric:415,moni:417,alica:422};start();gen(14000);
  const a=P.find(p=>p.type==='normal'&&p.x<100&&Math.floor(p.y/PPM)===417);
  const rival=TH.find(t=>t.rec&&t.id==='moni');
  assert.equal(rival.plat.y,a.y);assert.ok(!P.includes(rival.plat));
  assert.equal(P.filter(p=>Math.abs(p.y-a.y)<25&&p.x<100).length,1);
  Object.assign(pl,{x:34,y:a.y,on:a});maxY=lastLandY=a.y;cam=a.y-LH*.36;wineY=a.y-300;
  started=true;tStart=T;flagHit[250]=1;rival.wind=1;rival.cd=.002;
  for(let i=0;i<30;i++)step(1/120);
  assert.equal(rival.passed,false);assert.equal(rival.wind,0);assert.ok(rival.cd>=.65);
  assert.ok(!PROJ.some(q=>q.th===rival));
  maxY=418*PPM+1;step(1/120);assert.ok(rival.passed);
  assert.equal(night.bonuses.get('Überholt').sum,100); // Eric and Moni
  for(let i=0;i<20;i++)step(1/120);
  assert.equal(overtaken.filter(id=>id==='moni').length,1);
  assert.equal(night.bonuses.get('Überholt').sum,100);
}));
