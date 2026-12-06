// Tagessieger-Kasten für das jeweilige Wochenspiel (Start- und Endbildschirm)
window.BBday=async function(game,me,P,ids){try{
  const API='https://cfenuthulbpndrqboimq.supabase.co/functions/v1/baumshow';
  const b=await (await fetch(API+'?game='+game+'&t='+Date.now(),{cache:'no-store'})).json();const d=b&&b.day;
  const set=h=>ids.forEach(id=>{const e=document.getElementById(id);if(e)e.innerHTML=h});
  if(!d||['run','loch','arena','paint'][(b.week||0)-1]!==game){set('');return}
  const nm=id=>(P.find(p=>p.id===id)||{}).name||id,f=v=>Number(v).toLocaleString('de-DE')+' P.',col=id=>(P.find(p=>p.id===id)||{}).color||'#fff';
  const av=id=>'<img src="img/h_'+id+'.png" style="width:30px;height:30px;border-radius:50%;vertical-align:middle;margin-right:8px;border:2px solid '+col(id)+';background:'+col(id)+'">';
  const y=d.yday||[],t=d.today||[],dt=String(d.date||'').split('-');
  let h='<div style="margin:10px 0 4px;padding:10px 14px;border-radius:14px;background:rgba(255,213,74,.16);border:1px solid rgba(255,213,74,.5);text-align:left;font-size:15px;color:#fff">';
  h+='<div style="font-size:12px;opacity:.8;margin-bottom:4px">Tageswertung vom '+(+dt[2])+'.'+(+dt[1])+'.'+(game==='loch'?' · Tageskarte, für alle gleich':'')+'</div>';
  h+=y.length?'<div style="margin:4px 0">🏅 <b>Tagessieger gestern:</b><br>'+av(y[0].player)+'<b>'+nm(y[0].player)+'</b> mit '+f(y[0].score)+'</div>':'<div style="margin:4px 0;opacity:.85">🏅 Gestern gab es noch keinen Tagessieger.</div>';
  if(t.length){const mi=t.findIndex(x=>x.player===me);h+='<div style="margin-top:6px">🔥 <b>Heute vorn:</b> '+nm(t[0].player)+' mit '+f(t[0].score)+(t[0].player===me?' (du!)':mi>0?'<br><span style="opacity:.85">Du bist heute Platz '+(mi+1)+' von '+t.length+'</span>':'<br><span style="opacity:.85">Du hast heute noch nicht gespielt.</span>')+'</div>'}
  else h+='<div style="margin-top:6px">🔥 Heute hat noch niemand gespielt. Hol dir den Tagessieg!</div>';
  h+='<div style="margin-top:6px;font-size:12px;opacity:.75">👑 Wer bis zum 27.12. die meisten Tagessiege sammelt, wird bei der Baumshow als Tageskönig geehrt.</div></div>';
  set(h)}catch(e){}};
