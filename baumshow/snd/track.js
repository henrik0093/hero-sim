// Spielzeit-Erfassung (jeder Versuch, auch verlorene/abgebrochene) + Testmodus (?test=2)
(function(){
  var API='https://cfenuthulbpndrqboimq.supabase.co/functions/v1/baumshow';
  var q=new URLSearchParams(location.search),S=window.sessionStorage,T=0;
  try{
    if(q.has('test')){T=parseInt(q.get('test'),10)||0;if(T>0)S.setItem('bb_test',String(T));else S.removeItem('bb_test')}
    else T=parseInt(S.getItem('bb_test')||'0',10)||0;
  }catch(e){}
  window.BB_TEST=T>0&&T<=4?T:0;

  // Im Testmodus bekommt jeder Schreibzugriff das Kennzeichen test:true -> landet nur im Testprotokoll
  if(window.BB_TEST){
    var of=window.fetch.bind(window);
    window.fetch=function(u,o){
      try{if(String(u).indexOf(API)===0&&o&&String(o.method||'').toUpperCase()==='POST'&&typeof o.body==='string'){
        var b=JSON.parse(o.body);b.test=true;o=Object.assign({},o,{body:JSON.stringify(b)})}}catch(e){}
      return of(u,o)};
    var banner=function(){var d=document.createElement('div');
      d.style.cssText='position:fixed;left:0;right:0;top:0;z-index:99;background:#d8475a;color:#fff;font:700 12px/1.2 system-ui,sans-serif;text-align:center;padding:calc(env(safe-area-inset-top) + 3px) 8px 3px;pointer-events:none';
      d.textContent='TESTMODUS · Woche '+window.BB_TEST+' · nichts wird gewertet';document.body.appendChild(d)};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',banner);else banner();
  }

  // Aktive Spielzeit: zählt nur, solange das Spiel sichtbar ist und in der letzten Minute
  // getippt/gewischt wurde. Hintergrund, gesperrtes Handy, zweiter Tab oder Liegenlassen zählen nicht.
  var act=0,actLast=0,lastIn=0,IDLE=60000,lastActive=null;
  function vis(){return document.visibilityState!=='hidden'}
  function tick(){var n=Date.now();if(actLast&&vis()&&n-lastIn<IDLE)act+=Math.min(n-actLast,1500);actLast=n}
  ['pointerdown','pointermove','touchstart','touchmove','keydown','mousedown'].forEach(function(t){
    window.addEventListener(t,function(){lastIn=Date.now()},{passive:true,capture:true})});
  document.addEventListener('visibilitychange',function(){tick();if(!vis())actLast=0});
  setInterval(tick,1000);
  function actStart(g){IDLE=g==='td'?1e12:60000;act=0;actLast=Date.now();lastIn=Date.now()}
  function actNow(){tick();return act}
  function cap(ms){var a=actNow();return Math.round(Math.max(0,Math.min(ms||0,a)))}

  // Auch die Dauer beim Punkte-Speichern (duration_ms) wird auf die aktive Zeit begrenzt
  var of0=window.fetch.bind(window);
  window.fetch=function(u,o){
    try{if(String(u).indexOf(API)===0&&o&&typeof o.body==='string'&&o.body.indexOf('duration_ms')>=0){
      var b=JSON.parse(o.body);if(typeof b.duration_ms==='number'){
        var lim=cur?actNow():lastActive;if(lim!=null)b.duration_ms=Math.round(Math.min(b.duration_ms,lim));
        o=Object.assign({},o,{body:JSON.stringify(b)})}}}catch(e){}
    return of0(u,o)};

  // Spielzeit: jede Runde wird mit Dauer und Ergebnis gespeichert
  var KEY='bb_plays_q',cur=null;
  function me(){try{return JSON.parse(localStorage.getItem('bb_me'))}catch(e){return null}}
  function qGet(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}}
  function qSet(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(-40)))}catch(e){}}
  function body(p){var b={player:p.player,play:{game:p.game,level:p.level,ms:p.ms,result:p.result}};if(window.BB_TEST)b.test=true;return JSON.stringify(b)}
  var busy=false;
  function flush(){
    if(busy)return;var a=qGet();if(!a.length)return;busy=true;var rest=[];
    var go=function(i){
      if(i>=a.length){qSet(rest.concat(qGet().slice(a.length)));busy=false;return}
      fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:body(a[i])})
        .then(function(r){return r.json()}).then(function(j){if(!j||!j.ok)rest.push(a[i])})
        .catch(function(){rest.push(a[i])}).then(function(){go(i+1)})};
    go(0);
  }
  function log(game,level,ms,result){
    var p={player:me(),game:game,level:level||1,ms:Math.round(ms||0),result:result};
    if(!p.player||p.ms<1000)return;
    var a=qGet();a.push(p);qSet(a);flush();
  }
  window.BBplay={
    begin:function(game,level,getMs){cur={game:game,level:level,getMs:getMs};actStart(game)},
    end:function(result,ms){if(!cur)return;var c=cur;var m=cap(ms!=null?ms:c.getMs());lastActive=m;cur=null;log(c.game,c.level,m,result)},
    active:actNow,
    log:log
  };
  // Seite verlassen / neu laden / App weg mitten in einer Runde -> als Abbruch speichern
  function leave(){
    if(!cur)return;var c=cur;var m=cap(c.getMs());cur=null;var p={player:me(),game:c.game,level:c.level||1,ms:m,result:'abort'};
    if(!p.player||p.ms<1000)return;
    var ok=false;try{ok=navigator.sendBeacon(API,new Blob([body(p)],{type:'text/plain'}))}catch(e){}
    if(!ok){var a=qGet();a.push(p);qSet(a)}
  }

  // Lustige Momente zählen (gekotzt, Bäri gefressen, M5 erwischt ...) - gebündelt senden
  var EK='bb_ev_q',eBusy=false,eT=0;
  function eGet(){try{return JSON.parse(localStorage.getItem(EK))||[]}catch(e){return[]}}
  function eSet(a){try{localStorage.setItem(EK,JSON.stringify(a.slice(-300)))}catch(e){}}
  function eFlush(){
    if(eBusy)return;var p=me(),a=eGet();if(!p||!a.length)return;eBusy=true;var chunk=a.slice(0,50);
    var b={player:p,evs:chunk};if(window.BB_TEST)b.test=true;
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
      .then(function(r){return r.json()}).then(function(j){if(j&&j.ok){eSet(eGet().slice(chunk.length))}})
      .catch(function(){}).then(function(){eBusy=false;if(eGet().length&&eGet().length!==a.length)setTimeout(eFlush,1500)});
  }
  window.BBev=function(game,k){try{if(!/^[a-z0-9_]{1,32}$/.test(k))return;var a=eGet();a.push([game,k]);eSet(a);clearTimeout(eT);eT=setTimeout(eFlush,a.length>=40?100:4000)}catch(e){}};
  window.addEventListener('pagehide',function(){var p=me(),a=eGet();if(!p||!a.length)return;var b={player:p,evs:a.slice(0,50)};if(window.BB_TEST)b.test=true;
    try{if(navigator.sendBeacon(API,new Blob([JSON.stringify(b)],{type:'text/plain'})))eSet(a.slice(50))}catch(e){}});
  window.addEventListener('pagehide',leave);
  setTimeout(flush,2500);setTimeout(eFlush,3500);
})();
