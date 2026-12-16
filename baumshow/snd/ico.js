// Ersetzt Emojis überall durch die Higgsfield-Bilder (Text auf der Seite UND Text, der auf Canvas gemalt wird)
(function(){
  var M={'👆':'tap','💥':'boom','📸':'kamera','🎅':'santa','❄':'schnee','🛡':'schild','🪙':'muenze','🥔':'kartoffel','🔩':'schrott','🐈':'katze','🐱':'katze',
    '🦒':'giraffe','🐖':'ferkel','🐷':'ferkel','💨':'wind','🌟':'stern','⚡':'blitz','🧱':'mauer','🛷':'sled','⚠':'warn','🏔':'berg','🍷':'mug','☄':'komet','❓':'frage',
    '🌌':'polar','🌑':'mond','👹':'krampus','👻':'geist','👑':'krone','🤮':'kotz','🔥':'feuer','🏆':'pokal','✅':'haken','🎉':'party','⚔':'schwerter','🔒':'schloss',
    '🕳':'loch','🏃':'laeufer','🎨':'palette','💡':'lichter','🕯':'kerze','🤫':'psst','🥇':'gold','🥈':'silber','🥉':'bronze','😱':'schreck','👀':'augen','🎁':'geschenk',
    '😵':'schwindel','🔇':'tonaus','🔊':'tonan','🎄':'baum','🖌':'pinsel','🚀':'rakete','💫':'funken','😢':'traurig','🐌':'schnecke','⏱':'uhr','🎮':'controller','🧸':'baer'};
  var keys=Object.keys(M).sort(function(a,b){return b.length-a.length});
  var RE=new RegExp('('+keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|')+')\uFE0F?','g');
  var base=(document.currentScript&&document.currentScript.src||'').replace(/snd\/ico\.js.*$/,'');
  var IMG={},pending=0,done;
  window.EMO_READY=new Promise(function(r){done=r});
  keys.forEach(function(k){var n=M[k];if(IMG[n])return;var im=new Image();pending++;im.onload=im.onerror=function(){if(--pending===0)done()};im.src=base+'img/w_'+n+'.png';IMG[n]=im});
  setTimeout(function(){done()},4000);
  function has(s){RE.lastIndex=0;return typeof s==='string'&&RE.test(s)}
  window.emoHTML=function(s){return String(s).replace(RE,function(m,k){return '<img class="emo" src="'+base+'img/w_'+M[k]+'.png" alt="">'})};

  // --- Canvas: Emojis als Bild malen ---
  var C=CanvasRenderingContext2D.prototype,of=C.fillText,os=C.strokeText,om=C.measureText;
  function px(ctx){var m=/(\d+(?:\.\d+)?)px/.exec(ctx.font);return m?parseFloat(m[1]):16}
  function parts(t){var out=[],last=0,m;RE.lastIndex=0;while((m=RE.exec(t))){if(m.index>last)out.push({t:t.slice(last,m.index)});out.push({e:M[m[1]]});last=RE.lastIndex}if(last<t.length)out.push({t:t.slice(last)});return out}
  function draw(ctx,t,x,y,fill,mw){
    var ps=parts(t),fs=px(ctx),ew=fs*1.12,w=0,al=ctx.textAlign,bl=ctx.textBaseline;
    ps.forEach(function(p){p.w=p.e?ew:om.call(ctx,p.t).width;w+=p.w});
    var sx=x;if(al==='center')sx=x-w/2;else if(al==='right'||al==='end')sx=x-w;
    var cy=y;if(bl==='alphabetic'||bl==='bottom'||bl==='ideographic')cy=y-fs*.36;else if(bl==='top'||bl==='hanging')cy=y+fs*.5;
    ctx.textAlign='left';
    ps.forEach(function(p){
      if(p.e){var im=IMG[p.e];if(fill&&im&&im.complete&&im.naturalWidth)ctx.drawImage(im,sx+(ew-fs*1.05)/2,cy-fs*.55,fs*1.05,fs*1.05)}
      else (fill?of:os).call(ctx,p.t,sx,y);
      sx+=p.w});
    ctx.textAlign=al;
  }
  C.fillText=function(t,x,y,mw){if(has(t))return draw(this,String(t),x,y,true,mw);return mw===undefined?of.call(this,t,x,y):of.call(this,t,x,y,mw)};
  C.strokeText=function(t,x,y,mw){if(has(t))return draw(this,String(t),x,y,false,mw);return mw===undefined?os.call(this,t,x,y):os.call(this,t,x,y,mw)};
  C.measureText=function(t){if(!has(t))return om.call(this,t);var ps=parts(String(t)),fs=px(this),w=0,self=this;ps.forEach(function(p){w+=p.e?fs*1.12:om.call(self,p.t).width});var r=om.call(this,'M');return {width:w,actualBoundingBoxAscent:r.actualBoundingBoxAscent,actualBoundingBoxDescent:r.actualBoundingBoxDescent}};

  // --- Seite: Textknoten mit Emojis durch Bilder ersetzen ---
  var css=document.createElement('style');css.textContent='img.emo{height:1.15em;width:auto;vertical-align:-.2em;margin:0 .06em;display:inline-block;pointer-events:none}';
  (document.head||document.documentElement).appendChild(css);
  function fix(node){
    if(node.nodeType===3){if(!has(node.nodeValue))return;var p=node.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/.test(p.nodeName))return;
      var span=document.createElement('span');span.innerHTML=emoHTML(node.nodeValue.replace(/&/g,'&amp;').replace(/</g,'&lt;'));
      var f=document.createDocumentFragment();while(span.firstChild)f.appendChild(span.firstChild);p.replaceChild(f,node);return}
    if(node.nodeType===1&&!/^(SCRIPT|STYLE|TEXTAREA)$/.test(node.nodeName)){var w=document.createTreeWalker(node,4),a=[],n;while((n=w.nextNode()))if(has(n.nodeValue))a.push(n);a.forEach(fix)}
  }
  function start(){fix(document.body);new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData')fix(m.target);else m.addedNodes.forEach(fix)})}).observe(document.body,{childList:true,subtree:true,characterData:true})}
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
  // Titel/Buttons, die per value gesetzt werden, sind selten – document.title bleibt Text
})();
