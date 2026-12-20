// The canvas game owns the fixed-step simulation. At z=0 the perspective projection
// is exactly one game unit per logical pixel, including after viewport changes.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createWorld(){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement,scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const api={canvas,render,shots:new Set(),actors:new Set(),lost:false};
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();api.lost=true});
  canvas.addEventListener('webglcontextrestored',()=>{api.lost=false});
  scene.fog=new THREE.FogExp2(0x102451,.00032);
  const distance=710;
  const light=(color,intensity,x,y,z)=>{
    const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
  };
  scene.add(new THREE.HemisphereLight(0xfffaff,0x8992c5,1.85));
  light(0xffe6c6,2.1,-3,6,4);
  light(0x91eaff,2.45,3,3,-4);
  const aura=new THREE.PointLight(0xffac45,7500,175,2);
  scene.add(aura);
  // One draw per geometry/material, independent of the number of visible lights or platforms.
  const matte=new THREE.MeshStandardMaterial({roughness:.87});
  const glossy=new THREE.MeshPhongMaterial({shininess:85,specular:0xffffff});
  const lit=new THREE.MeshBasicMaterial({fog:false});
  const matrix=new THREE.Object3D(),color=new THREE.Color(),batches=[];
  function batch(geometry,material,limit){
    const m=new THREE.InstancedMesh(geometry,material,limit);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;
    scene.add(m);batches.push(m);
    return (x,y,z,w,h,d,c,rz=0,ry=0,rx=0)=>{
      if(m.count>=limit)return;
      matrix.position.set(x,y,z);matrix.scale.set(w,h,d);
      matrix.rotation.set(rx,ry,rz,'YXZ');matrix.updateMatrix();
      m.setMatrixAt(m.count,matrix.matrix);m.setColorAt(m.count++,color.set(c));
    };
  }
  const block=batch(new RoundedBoxGeometry(1,1,1,1,.16),matte,280);
  const orb=batch(new THREE.SphereGeometry(1,16,12),glossy,120);
  const snow=batch(new THREE.SphereGeometry(1,10,7),matte,340);
  const cylinder=batch(new THREE.CylinderGeometry(1,1,1,10),matte,450);
  const spike=batch(new THREE.ConeGeometry(1,1,6),matte,850);
  const bulb=batch(new THREE.SphereGeometry(1,8,6),lit,560);
  const wire=batch(new THREE.CylinderGeometry(1,1,1,5),matte,810);
  const spot=document.createElement('canvas');spot.width=spot.height=64;
  const g=spot.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,.82)');grad.addColorStop(.21,'rgba(255,255,255,.28)');
  grad.addColorStop(.55,'rgba(255,255,255,.08)');grad.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const flare=batch(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(spot),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false
  }),601);
  function lamp(x,y,z,r,c){
    const pad=30+Math.max(0,-z)*LH/(2*distance);
    if(y<cam-pad||y>cam+LH+pad)return;
    bulb(x,y,z,r,r*1.15,r,0xfff5c7);
    flare(x,y,z+r,r*11,r*11,1,c);
  }
  function line(a,b,r,c){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    wire(a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,r,len,r,c,0,Math.atan2(dx,dz),Math.acos(dy/len));
  }
  const gold=0xffb837,cream=0xf6fbff,red=0xca0728;
  function bauble(x,y,z,r,pigment){
    cylinder(x,y+r,z,r*.3,r*.4,r*.3,gold);
    orb(x,y,z,r,r,r,pigment);
    bulb(x-r*.35,y+r*.48,z+r*.76,r*.13,r*.2,r*.05,cream,-.55);
    cylinder(x,y-r*.05,z,r*1.012,r*.095,r*1.012,gold);
    cylinder(x,y-r*.24,z,r*.986,r*.044,r*.986,gold);
  }
  // Printed colour on cut-out, depth-tested planes. Instancing keeps the whole canopy to one draw.
  function illustratedPlane(url,limit){
    const map=new THREE.TextureLoader().load(url);
    map.colorSpace=THREE.SRGBColorSpace;
    const paint=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,alphaTest:.32});
    const stamp=batch(new THREE.PlaneGeometry(1,1),paint,limit);
    return (...args)=>{if(!map.image)return false;stamp(...args);return true};
  }
  const fir=illustratedPlane('stern/fir.webp',76);
  const ledge=illustratedPlane('stern/bough.webp',44);
  const trim=new THREE.Color();
  // Rounded double loops, folded tails and a gold bead.
  const satin=batch(new THREE.TorusGeometry(1,.38,6,16),glossy,50);
  function ribbon(x,y,z,k){
    for(const dir of [-1,1]){
      const a=dir*.38;
      satin(x+dir*11*k,y+4*k,z,10*k,6*k,9*k,0xc80d32,a,dir*.15);
      block(x+dir*7*k,y-10*k,z,7*k,22*k,3*k,0xa80724,a);
      block(x+dir*9*k,y-9*k,z+1.5,1.1*k,22*k,1,0xffbc53,a);
    }
    orb(x,y,z+4,5*k,5*k,4*k,gold);
  }
  // Old brass storm lantern, modelled in the existing instance batches.
  // Its warm centre is visible through the gaps between the uprights.
  function lantern(x,y,z,k,breath){
    const dark=0x451c29;
    for(const s of [-1,1]){
      cylinder(x,y+s*10*k,z,8*k,2.4*k,8*k,dark);
      cylinder(x,y+s*8.6*k,z,7.3*k,.86*k,7.3*k,gold);
      for(const d of [-1,1])line([x+s*4.4*k,y-9*k,z+d*4.4*k],[x+s*5.5*k,y+9*k,z+d*5.5*k],.79*k,0xad6c37);
    }
    cylinder(x,y-12*k,z,6*k,2*k,6*k,0x97272a);
    spike(x,y+15*k,z,11*k,10*k,11*k,0x912637);
    snow(x-1*k,y+16*k,z,7*k,2.5*k,7*k,cream);
    orb(x,y+20*k,z,2*k,2*k,2*k,gold);
    bulb(x,y-1*k,z,4.2*k,6*k*breath,4.2*k,0xffde76);
    flare(x,y,z+6*k,49*k,59*k,1,0xff9716);
    flare(x,y,z+7*k,24*k,32*k*breath,1,0xffdb49);
  }
  function tree(){
    if(cam>TREE_TOP+350)return;
    const top=Math.min(cam+LH+360,TREE_TOP),bottom=Math.max(-120,cam-370);
    const radius=36-19*clamp(cam/TREE_TOP,0,1),quiet=prefs.lessContrast;
    cylinder(180,(top+bottom)/2,-149,radius,top-bottom,radius,quiet?0x381e23:0x582623);
    for(let i=0;i<13;i++){
      const a=i*Math.PI*2/13;
      cylinder(180+Math.sin(a)*radius,(top+bottom)/2,-149+Math.cos(a)*radius,
        3+i%5,top-bottom,5,(quiet?[0x211c2b,0x1d1928,0x392020]:[0x302336,0x23182b,0x542a2a])[i%3]);
    }
    const z=zoneOf(Math.max(0,pl.y/PPM));
    trim.set([0x829caf,0x9fafcb,0xbd91ba,0x92cafa,0xd39883,0x8795ba,0x92cce9,0xc8bcff][z]);
    if(quiet)trim.multiplyScalar(.48);
    for(let k=Math.floor(bottom/147);k*147<top;k++){
      const y=k*147,r=rngMaker(k*13+778);
      for(const side of [-1,1]){
        const width=180+r()*95,depth=-265+r()*90;
        const tilt=(.14+r()*.33),h=y+33+r()*18,brush=ornamentSway(180+side*width*.55,h);
        // Two layers of blue shaded fir behind the warm playable ledges.
        for(let l=0;l<2;l++){
          const w=width*(l?.75:1),d=depth+l*68;
          fir(180+side*w*.46,h-l*49,d,w,w*.47,1,l?trim:quiet?0x435b6d:0x688394,
              tilt-.25+(prefs.motion?Math.sin(k+T*.86)*.016:0)+brush*.071,side<0?Math.PI:0);
          for(let j=1;j<=4;j+=quiet?2:1){
            if(quiet&&l)continue;
            const t=j/5;
            lamp(180+side*w*t,h-l*49-w*t*.13,d+4,1.45+.32*Math.sin(j+T*2+k),j%2?0xffaa23:0x97dbff);
          }
        }
        const offset=width*(.50+r()*.26);
        const bx=180+side*offset,by=h-67,dd=depth+79;
        line([180+side*offset*.8,h,depth],[bx,by+34,dd],.85,0xb18a3d);
        const a=(prefs.motion?.14*Math.sin(T*1.35+k+side):0)+ornamentSway(bx,by)*.66;
        const swing=34*Math.sin(a),hook=by+34*(1-Math.cos(a)),size=11+r()*8;
        line([bx,by+34,dd],[bx+swing,hook,dd],.74,gold);
        if((k+side+6)%5===0)lantern(bx+swing,hook-24,dd,1.22,1+.083*Math.sin(T*11+k));
        else bauble(bx+swing,hook-size,dd,size,[0xbe0a2e,gold,0x144eac,0x8e0737][Math.abs(k+(side>0?1:0))%4]);
        if((k+side+1)%3===0)ribbon(bx,by+27,dd,.72);
      }
    }
    // A second string crosses the canopy. Its sag stays anchored in world coordinates.
    for(let k=Math.ceil(bottom/340);k*340<top;k++){
      let last;
      for(let j=0;j<=22;j++){
        const u=j/22,point=[-34+428*u,k*340+60-Math.sin(u*Math.PI)*70+(u-.5)*(k%2?50:-50),-89+Math.sin(Math.PI*u)*20];
        if(last)line(last,point,1,0x684221);
        if(j%(quiet?4:2)===0)lamp(point[0],point[1]-3,point[2],1.9+.5*Math.sin(T*3+j*.34),[0xfb4c3a,0xffcb45,0x6fffff][j%3]);
        last=point;
      }
    }
    let prev;
    for(let i=Math.ceil(bottom/5);i*5<top;i++){
      const angle=i*.154,pt=[180+Math.sin(angle)*(radius+11),i*5,-149+Math.cos(angle)*(radius+11)];
      if(prev)line(prev,pt,1.6,0xb77b2b);
      if(i%(quiet?4:2)===0)lamp(...pt,(quiet?1.58:2.1)+Math.sin(i+T*3)*.34,0xffa02a);
      prev=pt;
      if(i%64===0)ribbon(180+(i%128===0?1:-1)*radius,i*5,-84,.93);
    }
  }
  const bellMetal=new THREE.MeshPhongMaterial({color:0xffffff,specular:0xffefb5,shininess:54});
  const bell=batch(new THREE.LatheGeometry([[0,9],[3,9],[6,7],[7,4],[8,-3],[10,-6],[11,-8],[0,-8]].map(([x,y])=>new THREE.Vector2(x,y)),18),bellMetal,22);
  function platform(p){
    if(['star','sled','ground'].includes(p.type))return;
    const w=p.w,ice=p.type==='ice',crack=p.type==='crack',move=p.type==='move';
    const x=p.x+(p.crack>0?Math.sin(T*70)*2:0);
    const y=p.y+(p.fall?p.fy:0)-branchDip(p);
    if(y<cam-100||y>cam+LH+110)return;
    if(!p.fall){
      if(move){
        for(const s of [-1,1])line([x+s*(w/2-7),y,0],[p.bx+s*17,y+143,-63],1.3,0xecc78d);
        line([p.bx-21,y+143,-63],[p.bx+21,y+143,-63],4,0x80522e);
        line([p.bx,y+143,-63],[180,y+156,-149],4,0x73432a);
      }else if(y<TREE_TOP){
        line([180,y-48,-142],[x,y-11,-9],8,0x573021);
      }
    }
    const theta=p.fall?p.rot:0;
    if(p.fall){block(x,y-11,-5,w,16,27,0xae4825,theta);return}
    const h=Math.min(36,Math.max(20,w*.3));
    const natural=!crack&&!ice&&ledge(x,y-h*.27,-1,w*1.045,h,1,move?0xcaefff:0xffffff);
    if(!natural){
      block(x,y-11,-5,w,16,27,ice?0x36b5e0:crack?0xae4825:0x743c26,theta);
      if(ice)for(let j=0;j<w/9;j++)spike(x-w*.46+j*9,y-19,4,4,12+Math.sin(j*4)*10,4,0x95ecff,Math.PI);
      if(crack){
        for(let j=-1;j<2;j++)block(x+j*w*.32,y-4,0,w*.29,6,23,0xe5954b,j*.09);
        for(let j=-1;j<=1;j+=2)block(x+j*w*.15,y-11,9,3,14,2,0x361617,j*.32);
      }else{
        block(x,y-3,-3,w+2,8,30,ice?0x9feaff:cream);
        for(let j=0;j<w/11;j++)snow(x-w*.45+j*10,y-3,7,8,4+Math.sin(j+p.id)*1.5,6,ice?0xb4f8ff:cream);
      }
    }else{
      // The collision surface is always at z=0. Round the snow into the distance only.
      block(x,y-6,-6,w*.928,7,9,0xcce3fc);
      // Frost hanging underneath the snow, outside the collision surface.
      const count=Math.floor(w/28);
      for(let j=0;j<count;j++){
        const sx=x+w*((j+.42)/count-.5),h=5+3*Math.sin(p.id*11+j*11.7);
        spike(sx,y-9-h*.5,1,1.57,h,1.6,0xb6ccf4,Math.PI);
      }
      if(move)for(const d of [-1,1])orb(x+d*(w/2-7),y-6,1,4,4,4,0x53eeff);
    }
    if(p.bell&&!p.taken){
      const tilt=.17*Math.sin(T*4+p.y),bx=x+w*.29,by=y+19;
      bell(bx,by,1,1,1,1,0xffbc22,tilt);
      orb(bx,by-9,1,3,3,3,0xf98a11);
      cylinder(bx,by-5,1,10,1.5,10,0xa84c12);
      for(const s of [-1,1])orb(bx+s*4,by+10,1,5,3.8,3,red,s*.37);
      flare(bx,by,12,39,39,1,0xffb526);
      flare(x,by,15,62,47,1,0xff9513);
    }
    if(!prefs.lessContrast){
      block(x,y-.8,1,w*.24,5.5,6,gold);
      bulb(x,y+.6,4,w*.112,1.25,1.4,0xffe577);
    }
    const flash=prefs.motion&&p.bob>0?p.bob**3:0;
    for(let j=0;j<3;j++){
      const lx=x+w*(j-1)*.34,sz=prefs.lessContrast?9+14*flash:18+26*flash;
      flare(lx,y-12,5,sz,sz,1,ice?0x50caff:0xffb84f);
    }
  }
  const loader=new GLTFLoader(),models=new Map(),pool=[];
  let used=0;
  function load(key){
    if(models.has(key))return models.get(key);
    models.set(key,null);
    loader.load('img/'+key+'.glb',asset=>{
      const obj=asset.scene,box=new THREE.Box3().setFromObject(obj);
      const center=box.getCenter(new THREE.Vector3()),height=box.max.y-box.min.y;
      obj.position.set(-center.x,-box.min.y,-center.z);
      obj.traverse(n=>{
        if(n.isMesh){
          n.material.roughness=1;n.material.metalness=0;
          n.material.emissiveMap=n.material.map;n.material.emissive.set(0x646464);
        }
      });
      const node=new THREE.Group();node.add(obj);node.scale.setScalar(1/height);
      models.set(key,node);
    },undefined,()=>console.warn('Kein 3D-Modell',key));
  }
  function model(key,x,y,z,height,yaw,roll=0,squash=1){
    const src=load(key);if(!src)return false;
    let node=pool[used++];
    if(!node){node=new THREE.Group();scene.add(node);pool.push(node)}
    if(node.name!==key){node.clear();node.add(src.clone());node.name=key}
    node.visible=true;node.position.set(x,y,z);
    node.scale.set(height*(1.5-.5*squash),height*squash,height);
    node.rotation.set(0,yaw,roll,'ZXY');
    return true;
  }
  function starGeometry(){
    const s=new THREE.Shape();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?.54:1;
      s[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    s.closePath();
    return new THREE.ExtrudeGeometry(s,{depth:.19,bevelSegments:2,bevelSize:.08,bevelThickness:.09});
  }
  const star=batch(starGeometry(),glossy,50);
  function pickups(){
    for(const it of ITEMS){
      if(it.got||it.y<cam-50||it.y>cam+LH+50)continue;
      const x=it.x,y=it.y+Math.sin(T*3+x)*2;
      if(it.k==='geschenk'){
        block(x,y,0,23,20,20,red);block(x,y+7,0,25,6,22,0xe7192f);
        block(x,y,0,5,21,23,gold);block(x,y,0,26,4,23,gold);
        for(const s of [-1,1])orb(x+s*4,y+12,1,6,3,4,gold,s*.44);
      }else if(it.k==='stern'){
        const yaw=Math.sin(T*3)*.84;
        star(x,y,1,16,16,16,0xffbb19,.16*Math.sin(T*3),yaw);
        flare(x,y,4,69,69,1,0xffba39);
        for(const side of [-1,1])bulb(x+side*3*Math.cos(yaw),y+1,6-side*3*Math.sin(yaw),1,2.4,1,0x6b3b0a);
      }else if(it.k==='cookie'){
        const angle=T+x;
        star(x,y,0,11,11,11,0xac5016,angle);
        star(x,y,2,8.5,8.5,8.5,cream,angle);
        star(x,y,4,6.6,6.6,6.6,0xce601e,angle);
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4-angle;
          bulb(x+Math.sin(a)*4,y+Math.cos(a)*4,7,1.3,1.3,1.3,i%2?0x24cd74:0xff4356);
        }
      }
    }
    for(const b of BAUB){
      if(b.y<cam-100||b.y>cam+LH+80)continue;
      const x=b.x+Math.sin(T*1.4+b.sw)*4,r=b.r*(1+b.pop*.5);
      line([b.x,b.y+70,-2],[x,b.y+r,0],.65,gold);
      bauble(x,b.y,0,r,b.c);
      flare(x,b.y,r+1,68,68,1,b.c);
      for(const s of [-1,1])bulb(x+s*4,b.y,r,5,1.6,1.4,cream,-s*.55);
    }
  }
  function village(){
    if(cam>320)return;
    snow(180,-88,-80,460,90,620,0xbfd2fa);
    for(const [id,x,h,z] of [['whchurch',-5,122,-154],['dkchurch',375,134,-158],['koeck',105,62,-104],['mueck',255,65,-105]]){
      model('m_'+id,x,-5,z,h,x<180?.28:-.3);
    }
    for(const side of [-1,1]){
      const x=180+side*123;
      cylinder(x,23,-4,2,55,2,0x243040);
      lantern(x,66,-4,1.22,1+.071*Math.sin(T*9+x));
      ribbon(x,47,4,.46);
    }
  }
  function characters(){
    api.actors.clear();
    if(!pl||state==='menu')return;
    aura.position.set(pl.x-14,pl.y+53,72);
    aura.color.set(fever>0?0xffa014:0xffe6c6);
    for(const t of TH){
      const p=t.plat;if(p.y<cam-130||p.y>cam+LH+110||t.knock>0||t.pukeT>0||sharesSpace(t))continue;
      load('m_'+ITEM[t.id]);
      const motion=throwPose(t);
      if(model('m3_'+t.id,p.x+motion.dx,p.y-motion.dy,-6,69,-t.side*.48+motion.turn,-motion.tilt))api.actors.add(t);
    }
  }
  function projectiles(){
    api.shots.clear();
    for(const q of PROJ){
      if(!ITEM[q.who]||q.kind==='puke'||q.y<cam-80||q.y>cam+LH+80)continue;
      const walking=!!q.mode;
      const roll=walking?Math.sin(T*12)*.08:q.rot;
      const yaw=walking?(q.dir||1)*.52:Math.sin(q.rot*.7)*.85;
      if(model('m_'+ITEM[q.who],q.x,q.y,0,q.sz,yaw,roll)){
        const node=pool[used-1];
        if(!walking){
          node.position.x+=Math.sin(roll)*q.sz/2;
          node.position.y-=Math.cos(roll)*q.sz/2;
        }
        api.shots.add(q);
      }
    }
  }
  const themes=[0x132941,0x21315c,0x42174d,0x175b77,0x521a2f,0x28225b,0x111c54,0x290d52];
  const rim=new THREE.DirectionalLight(0xffc478,1.1);rim.position.set(-5,.6,-3);scene.add(rim);
  const frost=new THREE.Color();
  function lighting(){
    const m=Math.max(0,(cam+LH*.5)/PPM),z=zoneOf(m),next=Math.min(7,z+1);
    const mix=z===7?0:clamp((m-ZONES[next][0]+24)/24,0,1);
    scene.fog.color.set(themes[z]).lerp(frost.set(themes[next]),mix);
    rim.color.set([0xffc783,0xb7dcff,0xff739b,0x72ffff,0xff8030,0x90adff,0x9d8aff,0xe18cff][z]);
    rim.intensity=fever>0?2.35:1.04;
    if(state==='play'||state==='replay'){
      if(T<ringUntil){
        aura.color.set(0xffc32d);aura.intensity=19000;
        for(let i=0;i<10;i++){
          const a=T*4+i*.628;
          star(pl.x+37*Math.sin(a),pl.y+35+Math.cos(a)*11+Math.sin(T*9+i)*3,38*Math.cos(a),4,4,4,gold,T*2);
        }
      }else{
        const pulse=prefs.motion&&pl.contactFX?Math.max(0,1-(T-pl.contactFX.t)*3.2)**2:0;
        aura.intensity=6200+pulse*10000+(pl.boost?5400:0);
        if(pl.boost||pulse>.14)aura.color.set(0xffaf3f);
      }
    }
  }
  function render(){
    const ratio=Math.max(1,Math.min(2,DPR*SC)*night.scale);
    if(canvas.width!==Math.floor(LW*ratio)||canvas.height!==Math.floor(LH*ratio)){
      renderer.setSize(LW*ratio,LH*ratio,false);
      camera.aspect=LW/LH;camera.fov=2*Math.atan(LH/(2*distance))*180/Math.PI;
      camera.near=10;camera.far=1900;camera.updateProjectionMatrix();
    }
    // Asymmetric frustum: only objects above or behind the plane of play drift.
    const slide=prefs.motion?clamp((pl.x-180)*.22,-31,31):0;
    camera.position.set(180+slide,cam+LH/2,distance);
    camera.projectionMatrix.elements[8]=-slide/180;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    for(const m of batches)m.count=0;
    used=0;
    tree();village();
    if(P)for(let i=lb(cam-180),end=lb(cam+LH+220);i<end;i++)platform(P[i]);
    pickups();characters();projectiles();lighting();
    for(let i=used;i<pool.length;i++)pool[i].visible=false;
    for(const m of batches){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  return api;
}
