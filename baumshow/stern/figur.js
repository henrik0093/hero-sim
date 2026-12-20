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
    const model={...d,head:head.canvas,shirt:shirt.canvas,side,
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
  // Sample the pose from simulation time. No free-running physics here: seeking
  // a replay, pausing and rendering the same frame all give the same joints.
  function pose(d,t,p,quiet){
    const time=t*d.tempo, idle=quiet?0:1,breath=sin(time*3.65)*idle,
      shift=sin(time*2.35)*idle,dir=p.dir||1,ground=!!p.on,
      vx=p.vx||0,vy=p.vy||0,travel=Math.max(-1,Math.min(1,vx/370)),
      age=t-(p.takeoff??-10),land=t-(p.touch??-10),
      air=ground?0:smooth(0,.1,age),push=ground?0:1-smooth(.04,.23,age),
      up=air*smooth(-125,450,vy),down=air*smooth(50,-490,vy),
      apex=air-up-down,hit=smooth(.03,.38,p.stun||0),
      won=p.won?1:0,ride=p.rocket>0?1:0,grab=p.grab?1:0,
      fall=down*(1-grab)*(1-ride),
      // Absorb a faster landing deeper, then release the knees.
      impact=ground&&land<.42?(p.force??1)*sin(land*18)*Math.exp(-land*8):0,
      pull=ground?p.pull||0:0,side=ground?(p.aimX||0):travel,
      wobble=p.tipsy?sin(t*6)*.103:0,
      balance=ground?Math.max(-1,Math.min(1,p.balance||0)):0,
      lean=side*(ground?.19:.25)+shift*.027+wobble+hit*sin(t*24)*.22
        -balance*.12-(p.grab?.side||0)*.21,
      crouch=57*pull+88*impact+grab*35+(won?12*(1+sin(t*13)):0),
      waveT=time%5.1,wave=idle*(p.menu||p.waiting?1:0)*smooth(.08,.51,waveT)*smooth(2.04,1.66,waveT)*(1-pull),
      hipX=shift*7*(1-air)-side*pull*20+balance*4,
      hipY=d.waist[1]-512+14+crouch+3*breath+air*4+push*(p.spring||0)*35*(1-air),
      nod=idle*(.04*sin(time*3.25)+.032*sin(time*1.6))-.07*wave
        -.23*lean+dir*.06*push+.072*impact+wobble+hit*.14*sin(t*25),
      arms=[],legs=[];
    for(const s of [-1,1]){
      const lead=s===dir,step=s===(p.lead||-dir),loose=s*shift;
      let a=.4+loose*.115+.055*breath,b=.02+.17*loose;
      a+=pull*(.65-side*s*.48)+impact*.83+abs(balance)*.66;
      b+=pull*(1-side*s*.52)+impact*.32+abs(balance)*.5;
      if(!ground){
        // Opposed swing of arms and legs, full extension at take-off,
        // floating at the apex, then spread hands for balance on descent.
        a=mix(.81,(lead?2.36:.77)*up+(lead?1.86:1.13)*apex+1.1*down,air);
        b=mix(1,(lead?2.85:.31)*up+(lead?2.29:1.22)*apex+1.65*down,air);
        a+=loose*.12+s*.2*sin(t*15)*fall+push*.34;
        b+=loose*.16+s*.35*sin(t*15-.7)*fall+push*.28;
      }
      if(wave&&s===1){a=mix(a,1.6+.1*sin(time*13),wave);b=mix(b,2.88+.53*sin(time*13),wave)}
      if(grab){a=s===p.grab.side?1.32:.67;b=s===p.grab.side?1.99:-.66}
      if(ride){a=.48+.08*sin(t*16);b=-.65}
      if(won||p.splash){a=2+.23*sin(13*t+s);b=2.58+.25*sin(15*t+s)}
      if(hit){a=mix(a,1.6+.64*sin(t*24+s),hit);b=mix(b,2+.9*sin(t*22+s),hit)}
      const jab=s===p.punch?smooth(.36,.07,t-p.counter)*smooth(0,.08,t-p.counter):0;
      if(jab){a=mix(a,1.48,jab);b=mix(b,1.98,jab)}
      arms.push({s,a,b});
      const footX=s*43,ankle=-51;
      // Foreshortening at the hip lets the knees move towards the viewer
      // while the soles stay fixed at the actual platform height.
      const bend=unit(crouch/65),tuck=step?up*.87+apex*.62:up*.09+apex*.2;
      let x=mix(footX,hipX+s*(49+apex*27+fall*14)-travel*(step?13:44),air);
      let y=ankle+tuck*(-65)-air*8-(step?fall*13:0)+air*4*sin(time*13+s);
      if(grab){x=hipX+s*54;y=ankle-(s===p.grab.side?57:19)}
      if(ride){x=hipX+s*62;y=ankle-28}
      const hip=hipX+s*21,
        kneeX=mix(hip,x,.46)+s*(5+21*bend+30*tuck+ride*24)+16*travel,
        kneeY=mix(hipY+16,y,.46)-12*tuck-10*bend;
      legs.push({s,hip,kneeX,kneeY,x,y,toe:s*(.09+.4*tuck+.16*apex)-travel*.18});
    }
    return {hipX,hipY,lean,nod,arms,legs,breath,pull};
  }

  function paint(c,id,photo,x,y,h,t,p,quiet=false){
    const d=rig(id,photo);if(!d)return null;
    const {hipX,hipY,lean,nod,arms,legs,breath,pull}=pose(d,t,p,quiet);
    const [cx,cy]=d.waist,[nx,ny]=d.neck,scale=h/500;
    c.save();c.translate(x,y);c.scale(scale,scale);
    // The overlapping denim yoke sits behind both articulated legs.
    c.fillStyle='#192334';c.beginPath();c.ellipse(hipX,hipY+9,48,25,0,0,2*PI);c.fill();
    for(const {s,hip,kneeX,kneeY,x:fx,y:fy,toe} of legs){
      const flip=s*Math.sign(d.leg[0]-cx);
      link(c,d.thigh,hip,hipY+16,Math.atan2(kneeX-hip,kneeY-hipY-16),
        Math.hypot(kneeX-hip,kneeY-hipY-16),flip,1.08);
      link(c,d.shin,kneeX,kneeY,Math.atan2(fx-kneeX,fy-kneeY),
        Math.hypot(fx-kneeX,fy-kneeY),flip,1.09);
      link(c,d.boot,fx,fy,toe,52*d.boot.len/(d.boot.len+19),s);
    }
    c.translate(hipX,hipY);c.rotate(lean);
    const shoulderY=d.arm[1]-cy+breath*1.8;
    for(const {s,a,b} of arms){
      const x=s*53,len=51;
      link(c,d.sleeve,x,shoulderY,s*a,len,s*d.side,1.14);
      link(c,d.cuff,x+s*len*sin(a),shoulderY+len*cos(a),s*b,45,s*d.side,1.14);
    }
    c.drawImage(d.shirt,-79,-158);
    // A real pivot at the collar, with the original face kept at a fixed
    // aspect ratio. Return the head position for the crown and sparkles.
    const neckX=(nx-cx)*.8,neckY=ny-cy+breath*1.7+pull*4;
    if(id==='selina'||id==='alica'||id==='sophia'){
      const neck=c.createLinearGradient(neckX-18,0,neckX+17,0);
      neck.addColorStop(0,'#a35236');neck.addColorStop(.58,'#dc9064');neck.addColorStop(1,'#ac5939');
      c.fillStyle=neck;
      c.beginPath();c.ellipse(neckX,ny-cy-9,18,17,0,0,PI*2);c.fill();
    }
    c.translate(neckX,neckY);c.rotate(nod);
    c.drawImage(d.head,-120,-ny);
    c.restore();
    const rot=lean+nod;
    return {x:x+scale*(hipX+neckX*cos(lean)-neckY*sin(lean)+ny*sin(rot)),
      y:y+scale*(hipY+neckX*sin(lean)+neckY*cos(lean)-ny*cos(rot)),rot};
  }
  return {paint};
})();
