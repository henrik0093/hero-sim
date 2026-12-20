'use strict';
// Articulation uses the existing 512 px character portraits. Measurements are
// in the original PNG, never in game coordinates or the collision model.
const KraxFigur=(()=>{
  // Waist, collar, hair silhouette, knitted jumper, loose arm (shoulder,
  // elbow, fist), forward leg (hip, knee, ankle, toe) and individual tempo.
  const cast={
    henrik:{
      waist:[161,310],neck:[170,190],
      head:'M75 0H257V175L208 175 Q170 216 135 175H75Z',
      knit:'M95 185Q114 174 141 182L195 182Q224 192 233 200L215 217L188 219L191 244L210 261L221 315L181 323L104 305L112 245Z',
      arm:[101,203,75,239,73,273],leg:[133,335,139,379,137,436,147,491],tempo:1
    },
    eric:{
      waist:[160,333],neck:[166,241],
      head:'M80 0H249V225H199 Q165 259 129 222H80Z',
      knit:'M95 229L122 222L203 227L228 241L211 256L184 254L184 288L208 305L213 344L109 333L111 274Z',
      arm:[106,243,87,277,86,304],leg:[133,356,139,395,137,454,141,496],tempo:1.13
    },
    fred:{
      waist:[165,309],neck:[167,188],
      head:'M78 0H248V179H192 Q157 195 136 179H78Z',
      knit:'M109 194Q134 178 198 185L233 202L214 216L187 213L190 244L210 257L221 319L110 308L119 249Z',
      arm:[109,212,90,248,82,284],leg:[144,333,155,384,163,452,169,494],tempo:.94
    },
    jerome:{
      waist:[154,312],neck:[157,195],
      head:'M71 0H242V190H181Q155 200 130 190H71Z',
      knit:'M84 220L115 201L192 193L225 210L208 255L211 311L101 324L102 283L125 267L131 242Z',
      arm:[213,222,244,259,248,293],leg:[175,334,169,390,166,445,157,493],tempo:1.08
    },
    alica:{
      waist:[163,300],neck:[171,174],
      head:'M42 0H265V207L226 179L192 165Q171 174 150 163L148 166Q91 189 73 215H42Z',
      knit:'M95 195L140 167L195 166L237 182L229 202L201 196L207 230L219 243L221 310L109 292L120 230Z',
      arm:[101,213,81,250,74,281],leg:[132,320,155,365,158,429,174,491],tempo:1.06
    },
    moni:{
      waist:[165,305],neck:[167,199],
      head:'M81 0H267V192H226L223 215L217 215L218 174L188 193L151 195L123 173L126 199L114 197L104 185H81Z',
      knit:'M98 206L127 193L199 191L235 205L220 215L195 209L196 242L213 257L223 315L111 302L125 243Z',
      arm:[105,218,87,253,86,285],leg:[139,329,155,370,165,439,171,493],tempo:.99
    },
    sophia:{
      waist:[158,302],neck:[167,185],
      head:'M69 0H262V221L238 212L225 205L203 209L202 232L198 234L199 172L190 170L190 183Q169 187 150 178L142 170Q139 221 116 225L105 213L86 189L69 186Z',
      knit:'M92 195L136 183L205 177L237 192L217 208L194 207L197 243L212 249L218 314L106 296L113 242Z',
      arm:[94,210,76,239,74,270],leg:[132,323,155,366,162,437,169,491],tempo:1.12
    },
    selina:{
      waist:[157,294],neck:[160,164],
      head:'M46 0H271V220L242 218Q226 177 180 165L180 154Q149 166 142 154L141 170L119 234Q100 227 91 183L68 198L46 190Z',
      knit:'M88 188L136 165L185 162L222 179L227 206L195 195L180 199L185 230L206 246L212 306L102 284L111 232Z',
      arm:[91,205,72,238,70,272],leg:[132,312,152,366,157,429,161,487],tempo:.97
    }
  };
  const rigs=new Map(),{sin,cos,abs,PI}=Math;
  const unit=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  function smooth(a,b,x){const f=unit((x-a)/(b-a));return f*f*(3-2*f)}
  function part(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d');
  }
  // Rasterise each piece once. Mirroring the unobstructed side of the
  // jumper restores the knit behind the raised fist in the running photo.
  // Wool mittens are painted once per outfit. Separate thumbs and cuffs
  // let the wrist turn without stretching the little hand in the source.
  function mitten(id){
    const c=part(72,88),[deep,main,gold]=palettes[id];
    c.translate(36,43);
    const wool=c.createLinearGradient(-24,-5,24,7);
    for(const [x,col] of [[0,'#390f28'],[.24,deep],[.78,main],[1,gold]])wool.addColorStop(x,col);
    c.fillStyle=wool;c.strokeStyle='#310d2d88';c.lineWidth=2;
    c.beginPath();c.moveTo(-17,-18);c.quadraticCurveTo(-31,-9,-28,6);
    c.quadraticCurveTo(-25,13,-18,8);c.bezierCurveTo(-19,38,21,34,22,10);
    c.quadraticCurveTo(25,-3,17,-18);c.closePath();c.fill();c.stroke();
    c.lineCap='round';c.lineWidth=4;c.strokeStyle=gold;c.beginPath();
    for(let i=0;i<3;i++){const a=i*PI/3;c.moveTo(2-9*cos(a),3-9*sin(a));c.lineTo(2+9*cos(a),3+9*sin(a))}
    c.stroke();c.lineWidth=13;c.strokeStyle='#fff0ce';
    c.beginPath();c.moveTo(-17,-18);c.lineTo(17,-18);c.stroke();
    c.lineWidth=3;c.strokeStyle=gold;c.stroke();
    return c.canvas;
  }
  function rig(id,photo){
    if(rigs.has(id))return rigs.get(id);
    const d=cast[id];if(!d||!photo?.naturalWidth||!photo.complete)return null;
    const [cx,cy]=d.waist,[nx,ny]=d.neck,[ax,ay,ex,ey,hx,hy]=d.arm,
      [ux,uy,kx,ky,bx,by,tx,ty]=d.leg,side=Math.sign(ax-cx);
    const head=part(240,ny+70);
    head.translate(120-nx,0);head.clip(new Path2D(d.head));head.drawImage(photo,0,0);
    const shirt=part(158,174);
    shirt.translate(79-cx,158-cy);
    shirt.save();shirt.clip(new Path2D(d.knit));shirt.drawImage(photo,0,0);shirt.restore();
    // Complete just the sleeve-side panel, preserving each centre motif.
    shirt.save();shirt.translate(cx,cy);shirt.scale(-side,1);
    shirt.beginPath();shirt.moveTo(43,-115);shirt.quadraticCurveTo(77,-113,61,-78);
    shirt.lineTo(51,-35);shirt.lineTo(26,-40);shirt.lineTo(23,-100);shirt.closePath();shirt.clip();
    shirt.scale(side,1);shirt.drawImage(photo,-cx,-cy);shirt.restore();
    // Straighten the photographed joint axes once. Each bone has a rounded
    // overlap so rotating a shoulder or knee never exposes a rectangular cut.
    function bone(x,y,X,Y,r,R,cap,tip){
      const len=Math.hypot(X-x,Y-y),g=part(r*2+10,Math.ceil(len+cap+tip)+4),u=r+5,v=cap+2;
      g.translate(u,v);g.beginPath();g.moveTo(-r,0);
      g.ellipse(0,0,r,cap,0,PI,2*PI);g.lineTo(R,len);
      g.ellipse(0,len,R,tip,0,0,PI);g.closePath();g.clip();
      g.rotate(Math.atan2(X-x,Y-y));g.drawImage(photo,-x,-y);
      return {im:g.canvas,u,v,len};
    }
    const model={...d,head:head.canvas,shirt:shirt.canvas,side,mitt:mitten(id),
      sleeve:bone(ax,ay,ex,ey,22,18,20,16),
      cuff:bone(ex,ey,hx,hy,18,21,14,23),
      thigh:bone(ux,uy,kx,ky,24,17,8,11),
      shin:bone(kx,ky,bx,by,19,21,16,7),
      boot:bone(bx,by+5,tx,ty,20,24,10,22)};
    rigs.set(id,model);return model;
  }
  function link(c,part,x,y,angle,length,side=1,width=1){
    c.save();c.translate(x,y);c.rotate(-angle);c.scale(side*width,length/part.len);
    c.drawImage(part.im,-part.u,-part.v);c.restore();
  }
  // A pose contains only screen-space joints. Blend from a frozen pose on
  // launch, wall contact and touchdown, including fast chained jumps.
  function blendPose(to,from,u){
    if(!from||u>=1)return to;
    if(u<=0)return from;
    const blend=(a,b)=>{for(const k in a)if(typeof a[k]==='number')a[k]=mix(b[k],a[k],u)};
    blend(to,from);
    for(let i=0;i<2;i++){blend(to.arms[i],from.arms[i]);blend(to.legs[i],from.legs[i])}
    return to;
  }
  function pose(d,t,p,quiet){
    const time=t*d.tempo,idle=quiet?0:1,breath=sin(time*3.65)*idle,
      shift=sin(time*2.35)*idle,dir=p.dir||1,ground=!!p.on,
      vx=p.vx||0,vy=p.vy||0,travel=Math.max(-1,Math.min(1,vx/370)),
      age=Math.max(0,t-(p.takeoff??-10)),land=Math.max(0,t-(p.touch??-10)),
      // Follow the velocity, including a shortened launch or a bounce.
      lift=Math.max(185,p.launchVy||800),rise=ground?0:unit(vy/lift),
      drive=smooth(.41,.89,rise),float=ground?0:1-smooth(24,Math.min(340,lift*.62),abs(vy)),
      fall=ground?0:smooth(25,570,-vy),brace=ground?0:smooth(180,580,-vy),
      reach=ground?0:smooth(-55,280,vy)*(1-.07*drive),
      kick=ground?0:smooth(.012,.13,age)*(1-smooth(80,490,-vy)),
      stretch=ground?0:(1-smooth(.03,.16,age))*(p.spring||0),
      star=!ground&&p.boost?smooth(.012,.112,age)*smooth(.46,.19,age):0,
      // The hips lead, then the shoulder, elbow and wrist. Separate timings
      // keep the climb alive through the longer jumps, also in slow motion.
      air=!ground&&!p.grab&&!p.won&&!p.splash&&!p.rocket&&!quiet,
      prepare=air?unit(p.approach||0):0,
      lead=p.lead||-dir,arc=air?unit(1-vy/lift):0,
      power=.55+.45*(p.spring??.65),
      push=air?smooth(.012,.085,age)*smooth(.28,.11,age)*power:0,
      fold=air?smooth(.16,.76,arc)*smooth(1.47,.93,arc)*(1-prepare):0,
      sweep=air?smooth(.4,.99,arc)*smooth(1.58,1.15,arc)*(1-prepare):0,
      spread=air?star*(1-prepare):0,
      rebound=ground?0:smooth(.27,.025,t-(p.wallTime??-2)),
      hit=smooth(.03,.38,p.stun||0),won=p.won?1:0,ride=p.rocket>0?1:0,
      grip=p.grab?unit((p.grab.t||0)/.38):0,
      hook=p.grab?sin(PI*grip):0,pull=ground?p.pull||0:0,
      loading=ground&&land<.42?(p.force??1)*(smooth(0,.071,land)
        -1.12*smooth(.074,.236,land)+.12*smooth(.236,.377,land)):0,
      impact=loading*(1-pull*.75),residual=ground?(p.touchX||0)*smooth(.34,0,land):0,
      side=ground?(p.aimX||0):travel,slide=ground?travel:0,
      wobble=p.tipsy?sin(t*6)*.103:0,
      balance=ground?Math.max(-1,Math.min(1,p.balance||0)):0,
      roll=lead*(.15*fold-.13*push-.1*prepare)+dir*.28*spread,
      lean=roll+side*(ground?.19:.14+drive*.17+reach*.08-.10*brace)+shift*.026+wobble+
        hit*sin(t*24)*.22-balance*.17-(p.grab?.side||0)*.24*hook+
        residual*.16-slide*.24+dir*(.09*stretch-.12*star)+travel*rebound*.16,
      settle=ground&&!quiet?(p.force??1)*smooth(.045,.15,land)*smooth(.38,.17,land)*(1-pull):0,
      crouch=72*pull+65*impact+hook*39+abs(slide)*22+(won?14*(1+sin(t*13)):0),
      waveT=time%5.1,wave=idle*(p.menu||p.waiting?1:0)*smooth(.08,.51,waveT)*smooth(2.04,1.66,waveT)*(1-pull),
      tap=(p.menu||p.waiting?1:0)*idle*(1-pull)*smooth(2.39,2.77,waveT)*smooth(3.43,3.04,waveT),
      hipX=shift*7-side*pull*30-balance*14+tap*14+residual*14-travel*stretch*10+
        lead*(fold*13-push*8+settle*10)-dir*spread*12,
      hipY=d.waist[1]-512+14+crouch+3*breath+kick*9-stretch*10-float*4+tap*6+
        16*fold-8*push-12*prepare-15*spread,
      nod=idle*(.04*sin(time*3.25)+.032*sin(time*1.6))-.07*wave
        -.54*lean+dir*(.092*drive-.075*float+.066*fall)+
        .135*impact-.1*settle+lead*(.093*sweep-.06*push)+wobble+hit*.14*sin(t*25),
      arms=[],legs=[];
    for(const s of [-1,1]){
      const step=s===(p.lead||-dir),loose=s*shift,forward=s*travel,
        flutter=idle*sin(13*time+s)*fall,hand=s*(p.aimX||0);
      let a=.39+loose*.115+.055*breath,b=.02+.17*loose;
      a+=pull*(.65-hand*.64)+impact*.96+abs(balance)*(.77+s*balance*.29)+abs(slide);
      b+=pull*(1-hand*.72)+impact*.29+abs(balance)*.7+abs(slide)*1.32;
      if(!ground){
        // The hand opposite the leading knee reaches first. The rear arm
        // catches up at the apex. Both wrists lead on the way down.
        a=1.44+(.4+loose*.08)*float-.21*fall+.12*flutter;
        b=1.88+.20*float+.19*fall+.31*flutter;
        a=mix(a,step?.68-.3*drive:2.38+.09*drive,reach);
        b=mix(b,step?-.12+.51*drive:3.02-.1*drive,reach);
        a+=rebound*(forward<0?.46:-.44)+s*.24*fall*travel;
        b+=rebound*(forward<0?.56:-.85)+s*.26*fall*travel;
        a=mix(a,2.17+s*.16,star);b=mix(b,2.62+s*.19,star);
      }
      if(air){
        // Open out from the tucked jump, then sweep both arms back to
        // counterbalance the forward foot. Do not mask the player's face.
        a+=step?.15*push+.59*fold-.33*sweep:-.09*push-.1*fold+.13*sweep;
        b+=step?-.44*push+.78*fold-.32*sweep:-.13*push-.08*fold+.32*sweep;
        a=mix(a,step?1.45:2.52,spread);
        b=mix(b,step?1.74:2.8,spread);
        a=mix(a,step?1.64:1.04,prepare);
        b=mix(b,step?2.16:1.39,prepare);
      }else if(ground&&!quiet){
        a+=pull*(.34+hand*.11)-settle*.29;
        b+=pull*.31+settle*(step?-.34:.41);
      }
      if(wave&&s===1){a=mix(a,1.6+.1*sin(time*13),wave);b=mix(b,2.88+.53*sin(time*13),wave)}
      if(p.grab){
        const inside=s===-p.grab.side;
        a=inside?.64-.34*hook:1.55-.73*hook;
        b=inside?-.33-.34*hook:1.88-1.6*hook;
      }
      if(ride){a=.48+.08*sin(t*16);b=-.65}
      if(won||p.splash){a=2+.23*sin(13*t+s);b=2.58+.25*sin(15*t+s)}
      if(hit){a=mix(a,1.6+.64*sin(t*24+s),hit);b=mix(b,2+.9*sin(t*22+s),hit)}
      const jab=s===p.punch?smooth(.36,.07,t-p.counter)*smooth(0,.08,t-p.counter):0;
      if(jab){a=mix(a,1.48,jab);b=mix(b,1.98,jab)}
      const swing=step?1:-1;
      arms.push({s,a,b,
        rise:swing*(13*push+12*fold-7*prepare-9*impact+7*pull),
        depth:swing*(.7*push-.76*sweep+.45*prepare-.63*pull)+s*.42*travel,
        fist:step?-.38*fold+.33*push:.34*sweep-.19*push});
      const bend=unit(crouch/65),ankle=-51;
      // Scissor the boots past each other at the top. On the way down
      // return the first sole to the contact line before the other one.
      let tuck=kick*(step?.91-.51*float:.19+.39*float)+(!step?.36*fall:0)*(1-.69*brace);
      let x=s*43+(s<0?-tap*13:0),y=ankle-(s<0?tap*31:0),toe=s*.09;
      if(!ground){
        x=hipX+s*(44+float*30+kick*12+brace*8+star*38)-travel*(step?4:51)*(1-brace*.74);
        y=ankle-67*tuck-6*float-7*stretch-12*star+(step?0:-7*fall);
        toe+=s*(.47*tuck+.1*float+.13*star)-travel*(.17+.28*drive)*(1-brace);
      }
      // Keep weight on the inside ski boot near the end of a narrow bough.
      if(ground&&balance){
        const edge=abs(balance);
        x-=balance*(s*balance>0?39:19);
        if(s*balance>0)toe+=s*.21*edge;
      }
      if(air){
        // Draw the trailing heel up under the hip while the opposite knee
        // drives. Exchange feet around the apex. A star jump opens wider.
        x+=s*((step?10:-12)*push+(step?-11:4)*sweep)-travel*(step?-14:15)*fold;
        y-=(step?21:2)*push+(step?5:21)*fold+(step?2:14)*sweep;
        toe+=s*((step?.19:-.25)*push+(step?-.17:.28)*sweep);
        x=mix(x,hipX+s*(step?80:116),spread);
        y=mix(y,ankle-(step?92:31),spread);
        toe=mix(toe,s*(step?.72:.38),spread);
        x=mix(x,hipX+s*(step?51:44)+travel*(step?24:-28),prepare);
        y=mix(y,ankle-(step?0:26),prepare);
        toe=mix(toe,s*(step?.04:.29),prepare);
        tuck=unit((ankle-y)/100);
      }
      if(p.grab){
        const inside=s===-p.grab.side;
        tuck=inside?1-grip:.37*hook;
        x=hipX+s*(49+hook*19);y=ankle-65*tuck;
      }
      if(ride){x=hipX+s*62;y=ankle-28}
      const hip=hipX+s*21,
        kneeX=mix(hip,x,.46)+s*(5+26*bend+28*tuck+ride*24)+
          travel*(16+18*tuck)+6*residual,
        kneeY=mix(hipY+16,y,.46)-18*tuck-13*bend;
      legs.push({s,hip,kneeX,kneeY,x,y,toe,front:(step?1:-1)*(push+.7*fold-sweep+.6*prepare),
        bend:unit(tuck+bend*.32)});
    }
    const result={hipX,hipY,lean,nod,arms,legs,breath,pull,
      lift:push+spread,tilt:roll,load:impact,overlap:fold};
    return blendPose(result,p.fromPose,smooth(0,p.blendTime||.09,t-(p.blendAt??-5)));
  }
  function capture(id,t,p,quiet){
    return cast[id]?pose(cast[id],t,p,quiet):null;
  }
  // Angular springs for a short knit scarf. Angles are measured from down,
  // with fixed-length links. Return a fresh state so rewind never mutates
  // a previous frame. Only the player's scarf needs to be simulated.
  const palettes={
    henrik:['#981124','#ee233b','#ffbe55'],eric:['#144078','#187eb4','#ffcb54'],
    fred:['#115351','#11a487','#ffd576'],jerome:['#72265d','#c54486','#ffb46f'],
    alica:['#b22646','#f44952','#ffd19e'],moni:['#723c9e','#bc70e9','#ffdc90'],
    sophia:['#056673','#18babf','#ffe299'],selina:['#983069','#fa6489','#ffe0aa']
  };
  function scarfStep(p,t,dt,wind){
    const n=10,last=p.scarf,chain=new Float32Array(2*n);
    const vx=(p.vx||0)-.44*wind,vy=p.on?0:p.vy||0,
      dir=abs(vx)>65?-Math.sign(vx):Math.sign(last?.[0])||-1,
      strength=unit(abs(vx)/350),rise=unit(vy/630),sink=unit(-vy/650),
      flutter=.1+.19*(strength+rise+sink);
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;
      // Propagate the reversal down the fabric, so the tip keeps flying
      // along the old path briefly instead of cutting through the body.
      const turn=i&&last?mix(dir,Math.tanh(last[i-1]*2.2),u*.66):dir;
      const hit=p.on?smooth(.32,0,t-(p.touch??-1))*(p.force||0):0;
      const aim=turn*(1.61-.97*u+.63*strength*u-.54*rise*u+sink*(.24+.88*u)-hit*.75*u)
        +flutter*sin(t*9.4-u*6.3)*u+.085*cos(t*4.3-u*4);
      const old=last?.[i]??aim,prev=i?chain[i-1]:aim;
      const omega=(last?.[n+i]||0)+(aim-old)*dt*(i?340:720)+(prev-old)*dt*530;
      chain[i+n]=omega*Math.exp(-dt*30);
      chain[i]=Math.max(-2.66,Math.min(2.66,old+chain[i+n]*dt));
    }
    return chain;
  }
  function scarfTail(c,palette,chain,t,quiet){
    const [deep,main,gold]=palette,pts=[[0,0]];
    for(let i=0;i<10;i++){
      const a=quiet?-1.49+i*.09:chain?.[i]??(-1.55+i*.082+.17*sin(t*5-i*.45));
      pts.push([pts[i][0]+sin(a)*20,pts[i][1]+cos(a)*20]);
    }
    function strand(lo,hi,w,col,y=0){
      c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(pts[lo][0],pts[lo][1]+y);
      for(let j=lo+1;j<hi;j++){
        const a=pts[j],b=pts[j+1];
        c.quadraticCurveTo(a[0],a[1]+y,(a[0]+b[0])/2,(a[1]+b[1])/2+y);
      }
      c.lineTo(pts[hi][0],pts[hi][1]+y);c.stroke();
    }
    c.lineJoin='round';c.lineCap='butt';
    strand(0,10,35,'#330e29',3);strand(0,10,34,deep);
    strand(0,10,24,main,-4);strand(0,10,3,gold,-13);
    strand(7,8,33,'#fff1c8');strand(8,9,33,gold);strand(9,10,33,deep);
    c.translate(...pts[10]);c.rotate(Math.atan2(pts[10][1]-pts[9][1],pts[10][0]-pts[9][0]));
    c.lineCap='round';c.lineWidth=5;
    for(let j=-2;j<=2;j++){
      c.beginPath();c.moveTo(-2,6*j);c.lineTo(12+3*sin(j),j*7+(quiet?0:4*sin(t*20+j)));
      c.strokeStyle=j%2?gold:'#fff1d2';c.stroke();
    }
  }
  function collar(c,palette){
    const [deep,main,gold]=palette,g=c.createLinearGradient(-53,0,50,0);
    g.addColorStop(0,deep);g.addColorStop(.47,main);g.addColorStop(1,deep);
    c.save();c.lineCap='round';
    for(const [dy,w,col] of [[4,28,'#491429'],[0,28,g],[9,4,gold],[-4,3,'#fff2bf']]){
      c.beginPath();c.moveTo(-45,dy);c.quadraticCurveTo(-4,dy+23,44,dy);
      c.lineWidth=w;c.strokeStyle=col;c.stroke();
    }
    c.restore();
  }
  function paint(c,id,photo,x,y,h,t,p,quiet=false){
    const d=rig(id,photo);if(!d)return null;
    const {hipX,hipY,lean,nod,arms,legs,breath,pull,tilt,load}=pose(d,t,p,quiet);
    const [cx,cy]=d.waist,[nx,ny]=d.neck,scale=h/500;
    c.save();c.translate(x,y);c.scale(scale,scale);
    const neckX=(nx-cx)*.8,neckY=ny-cy+breath*1.7+pull*4;
    if(!p.ghost){
      c.save();c.translate(hipX,hipY);c.rotate(lean);c.translate(neckX,neckY+3);
      c.rotate(-lean);scarfTail(c,palettes[id],p.scarf,t,quiet);c.restore();
    }
    // The overlapping denim yoke sits behind both articulated legs.
    c.fillStyle='#192334';c.beginPath();c.ellipse(hipX,hipY+9,48,25,0,0,2*PI);c.fill();
    for(const {s,hip,kneeX,kneeY,x:fx,y:fy,toe,bend,front} of legs){
      const flip=s*Math.sign(d.leg[0]-cx);
      link(c,d.thigh,hip,hipY+16,Math.atan2(kneeX-hip,kneeY-hipY-16),
        Math.hypot(kneeX-hip,kneeY-hipY-16),flip,1.08+.13*bend+.036*front);
      link(c,d.shin,kneeX,kneeY,Math.atan2(fx-kneeX,fy-kneeY),
        Math.hypot(fx-kneeX,fy-kneeY),flip,1.08+.047*front);
      link(c,d.boot,fx,fy,toe,52*d.boot.len/(d.boot.len+19),s,1+.085*front);
    }
    c.translate(hipX,hipY);c.rotate(lean);
    const shoulderY=d.arm[1]-cy+breath*1.8;
    const longHair=id==='selina'||id==='alica'||id==='sophia';
    function arm({s,a,b,depth,rise,fist}){
      // Keep the glove outside the real hair silhouette on the upswing.
      const reach=smooth(1.45,2.4,a)*smooth(2.15,2.8,b);
      const width=1.13+depth*.085;
      const x=s*(54+depth*3),len=61+depth*4,y=shoulderY+rise;
      a-=reach*(longHair?.39:.085);b-=reach*(longHair?.35:.085);
      const ex=x+s*len*sin(a),ey=y+len*cos(a);
      link(c,d.sleeve,x,y,s*a,len,s*d.side,width);
      link(c,d.cuff,ex,ey,s*b,51,s*d.side,width);
      c.save();c.translate(ex+s*53*sin(b),ey+53*cos(b));
      c.rotate(-s*(b+fist));c.scale(s*(1.11+.08*depth),1.1+.08*depth);
      c.drawImage(d.mitt,-36,-43);c.restore();
    }
    for(const joint of arms)if(joint.depth<=.22)arm(joint);
    c.save();c.scale(1-Math.abs(tilt)*.18,1-.035*load);c.drawImage(d.shirt,-79,-158);c.restore();
    for(const joint of arms)if(joint.depth>.22)arm(joint);
    // A real pivot at the collar, with the original face kept at a fixed
    // aspect ratio. Return the head position for the crown and sparkles.
    if(longHair){
      const neck=c.createLinearGradient(neckX-18,0,neckX+17,0);
      neck.addColorStop(0,'#a35236');neck.addColorStop(.58,'#dc9064');neck.addColorStop(1,'#ac5939');
      c.fillStyle=neck;
      c.beginPath();c.ellipse(neckX,ny-cy-9,18,17,0,0,PI*2);c.fill();
    }
    c.translate(neckX,neckY);
    if(!p.ghost)collar(c,palettes[id]);
    c.rotate(nod);
    c.drawImage(d.head,-120,-ny);
    c.restore();
    const rot=lean+nod;
    return {x:x+scale*(hipX+neckX*cos(lean)-neckY*sin(lean)+ny*sin(rot)),
      y:y+scale*(hipY+neckX*sin(lean)+neckY*cos(lean)-ny*cos(rot)),rot};
  }
  // Composite one silhouette for the local player. The upper snow light
  // stays outside the portrait, with a warmer edge during a star jump.
  // Two small reusable surfaces instead of filters on every single limb.
  let actor,light;
  function paintLit(c,id,photo,x,y,h,t,p,quiet,gold){
    if(!photo?.complete||!photo.naturalWidth)return null;
    const w=384,H=320,ox=192,oy=292,k=h/240;
    if(!actor)actor=part(w,H);
    if(!light)light=part(w,H);
    if(!actor||!light||actor.isContextLost?.()||light.isContextLost?.())
      return paint(c,id,photo,x,y,h,t,p,quiet);
    actor.clearRect(0,0,w,H);
    const head=paint(actor,id,photo,ox,oy,240,t,p,quiet);
    if(!head)return null;
    light.clearRect(0,0,w,H);
    light.drawImage(actor.canvas,0,0);
    light.globalCompositeOperation='source-in';
    const edge=light.createLinearGradient(0,48,0,oy);
    edge.addColorStop(0,gold?'#fff5b3':'#fff4d6');
    edge.addColorStop(.51,gold?'#ffcd57':'#bdeaff');
    edge.addColorStop(1,gold?'#ffaf31':'#96c9ff');
    light.fillStyle=edge;light.fillRect(0,0,w,H);
    const left=x-ox*k,top=y-oy*k;
    c.save();c.globalAlpha*=gold?.88:.56;
    c.drawImage(light.canvas,left-.66,top-.86,w*k,H*k);
    light.fillStyle='#061127';light.fillRect(0,0,w,H);
    light.globalCompositeOperation='source-over';
    c.drawImage(light.canvas,left+1,top+1.24,w*k,H*k);
    c.restore();c.drawImage(actor.canvas,left,top,w*k,H*k);
    return {x:left+head.x*k,y:top+head.y*k,rot:head.rot};
  }
  return {paint,paintLit,capture,scarfStep};
})();
