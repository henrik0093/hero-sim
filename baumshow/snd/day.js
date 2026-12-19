// Tagessieger-Kasten für das jeweilige Wochenspiel (Start- und Endbildschirm)
window.BBday=async function(game,me,P,ids){try{
  const API='https://cfenuthulbpndrqboimq.supabase.co/functions/v1/baumshow';
  const b=await (await fetch(API+'?game='+game+'&t='+Date.now(),{cache:'no-store'})).json();const d=b&&b.day;
  const set=h=>ids.forEach(id=>{const e=document.getElementById(id);if(e)e.innerHTML=h});
  if(!d||['run','loch','arena','kette'][(b.week||0)-1]!==game){set('');return}
  const nm=id=>(P.find(p=>p.id===id)||{}).name||id,f=v=>window.BB&&BB.fmt?BB.fmt(game,v):Number(v).toLocaleString('de-DE')+' P.',col=id=>(P.find(p=>p.id===id)||{}).color||'#fff';
  const av=id=>'<img src="img/h_'+id+'.png" style="width:30px;height:30px;border-radius:50%;vertical-align:middle;margin-right:8px;border:2px solid '+col(id)+';background:'+col(id)+'">';
  const y=d.yday||[],t=d.today||[],dt=String(d.date||'').split('-');
  let h='<div style="margin:10px 0 4px;padding:10px 14px;border-radius:14px;background:rgba(255,213,74,.16);border:1px solid rgba(255,213,74,.5);text-align:left;font-size:15px;color:#fff">';
  h+='<div style="font-size:12px;opacity:.8;margin-bottom:4px">Tageswertung vom '+(+dt[2])+'.'+(+dt[1])+'.'+'</div>';
  h+=y.length?'<div style="margin:4px 0">🏅 <b>Tagessieger gestern:</b><br>'+av(y[0].player)+'<b>'+nm(y[0].player)+'</b> mit '+f(y[0].score)+'</div>':'<div style="margin:4px 0;opacity:.85">🏅 Gestern gab es noch keinen Tagessieger.</div>';
  if(t.length){const mi=t.findIndex(x=>x.player===me);h+='<div style="margin-top:6px">🔥 <b>Heute vorn:</b> '+nm(t[0].player)+' mit '+f(t[0].score)+(t[0].player===me?' (du!)':mi>0?'<br><span style="opacity:.85">Du bist heute Platz '+(mi+1)+' von '+t.length+'</span>':'<br><span style="opacity:.85">Du hast heute noch nicht gespielt.</span>')+'</div>'}
  else h+='<div style="margin-top:6px">🔥 Heute hat noch niemand gespielt. Hol dir den Tagessieg!</div>';
  h+='<div style="margin-top:6px;font-size:12px;opacity:.75">👑 Wer bis zum 27.12. die meisten Tagessiege sammelt, wird bei der Baumshow als Tageskönig geehrt.</div></div>';
  // Spruch von Platz 1 der Woche: anzeigen, und Platz 1 darf ihn setzen
  const top=(b.best||[])[0],tt=b.taunt,esc=x=>String(x).replace(/[<>&"]/g,'');
  if(tt&&tt.text&&top&&tt.player===top.player&&P.find(p=>p.id===tt.player))h+='<div style="margin:6px 0;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.12);text-align:left;font-style:italic;color:#fff">'+av(tt.player)+'„'+esc(tt.text)+'“<br><small style="font-style:normal;opacity:.8">'+nm(tt.player)+', Platz 1 der Woche</small></div>';
  if(top&&top.player===me)h+='<div style="margin:8px 0 2px;padding:10px 12px;border-radius:14px;background:#ffd54a;color:#5a3500;font-weight:700;text-align:left;animation:bbPulse 1s infinite alternate">🏆 Du bist Platz 1 der Woche!<br><span style="font-weight:600;font-size:14px">'+(tt&&tt.player===me?'Dein Spruch steht bei allen. Du kannst ihn jederzeit ändern:':'Schreib jetzt einen Spruch. Alle sehen ihn mit deinem Gesicht, bis dich jemand überholt:')+'</span></div><style>@keyframes bbPulse{to{transform:scale(1.03)}}</style>';
  if(top&&top.player===me)h+='<div style="display:flex;gap:8px;margin:6px 0"><input data-tin maxlength="70" placeholder="Dein Spruch als Platz 1 …" style="flex:1;min-width:0;border:none;border-radius:10px;padding:10px 12px;font:inherit;font-size:15px"><button data-tbtn style="border:none;border-radius:10px;padding:10px 14px;font:inherit;font-weight:700;background:#ffd54a;color:#5a3500">Senden</button></div>';
  set(h);
  ids.forEach(id=>{const e=document.getElementById(id);if(!e)return;const bt=e.querySelector('[data-tbtn]');if(!bt)return;bt.onclick=async()=>{const v=e.querySelector('[data-tin]').value.trim();if(!v)return;bt.disabled=true;
    try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({player:me,game,taunt:v})});const j=await r.json();if(j.ok){window.BBday(game,me,P,ids)}else{bt.textContent=j.error==='not_leader'?'Nur für Platz 1':'Fehler';bt.disabled=false}}catch(x){bt.disabled=false}}})}catch(e){}};
