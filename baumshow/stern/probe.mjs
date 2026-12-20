// Run from any directory with "node --test baumshow/stern/probe.mjs".
// Tests the actual classic scripts; no real browser storage or network access.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
import {performance} from 'node:perf_hooks';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const core=read('../kraxler.html').split('<script src="stern/rueckblick.js"></script>')[1].split('<script>')[1].split('</script>')[0];
function simulate(fn){
  const noop=()=>{},ui=new Map(),storage=new Map(),requests=[];
  function element(){
    return {getContext:noop,pause:noop,play:()=>Promise.resolve(),addEventListener:noop,
      classList:{toggle:noop,add:noop,remove:noop},setAttribute:noop,
      style:{setProperty:noop},querySelector:element,querySelectorAll:()=>[],
      appendChild:noop,children:[],options:[],value:'0',dataset:{}};
  }
  const sandbox={assert,performance,innerWidth:390,innerHeight:844,devicePixelRatio:2,
    document:{...element(),body:element(),documentElement:element(),createElement:element,
      getElementById(id){if(!ui.has(id))ui.set(id,element());return ui.get(id)}},
    navigator:{},Image:class {},addEventListener:noop,requestAnimationFrame:noop,
    setTimeout:noop,clearTimeout:noop,matchMedia:()=>({matches:false}),
    KRAX_PREVIEW:true,fetch:(...a)=>{requests.push(a);throw Error('Network access')},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};
  sandbox.window=sandbox;
  const result=runInNewContext([read('nacht.js'),read('rueckblick.js'),core,'Math.random=rngMaker(2612);('+fn+')()'].join('\n;'),sandbox);
  assert.equal(requests.length,0);
  assert.ok([...storage.keys()].every(k=>k.startsWith('sternennacht1:')));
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
