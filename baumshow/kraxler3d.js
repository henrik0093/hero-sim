// The canvas game owns the fixed-step simulation. At z=0 the perspective projection
// is exactly one game unit per logical pixel, including after viewport changes.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createWorld(){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement,scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const api={canvas,render,shots:new Set(),actors:new Set(),hero:false,lost:false};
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
  const bulb=batch(new THREE.SphereGeometry(1,8,6),lit,350);
  const wire=batch(new THREE.CylinderGeometry(1,1,1,5),matte,810);
  const spot=document.createElement('canvas');spot.width=spot.height=64;
  const g=spot.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,.82)');grad.addColorStop(.21,'rgba(255,255,255,.28)');
  grad.addColorStop(.55,'rgba(255,255,255,.08)');grad.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const flare=batch(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(spot),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false
  }),350);
  function lamp(x,y,z,r,c){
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
  // An evergreen spray has its own needle geometry, reused at varying depths.
  function spruce(){
    const pos=[],rgb=[],r=rngMaker(812);
    function tri(a,b,c,shade){
      pos.push(...a,...b,...c);color.set(shade);for(let n=0;n<3;n++)rgb.push(color.r,color.g,color.b);
    }
    for(let i=0;i<18;i++){
      const u=i/18,angle=i*2.4,rad=.24*(1-u*.72),v=Math.cos(angle)*rad,z=Math.sin(angle)*rad;
      const shade=[0x087062,0x085146,0x0d6250,0x1c8971,0x084439][i%5];
      for(let j=0;j<6;j++){
        const t=j/6,x=u+t*.16,y=v*t,w=z*t;
        const tip=[x+.09+r()*.05,y+.065*(j%2?1:-1),w+.08*(r()-.5)];
        tri([x,y,w],[x+.035,y+.03,w-.023],tip,shade);
        tri([x,y,w],[x+.04,y-.026,w+.04],tip,shade);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
    return batch(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),440);
  }
  const sprig=spruce();
  function tree(){
    if(cam>TREE_TOP+350)return;
    const top=Math.min(cam+LH+360,TREE_TOP),bottom=Math.max(-120,cam-370);
    const radius=36-19*clamp(cam/TREE_TOP,0,1);
    cylinder(180,(top+bottom)/2,-149,radius,top-bottom,radius,0x582623);
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;
      cylinder(180+Math.sin(a)*radius,(top+bottom)/2,-149+Math.cos(a)*radius,
        3+i%4,top-bottom,4,[0x72362a,0x482022,0x854633][i%3]);
    }
    for(let k=Math.floor(bottom/127);k*127<top;k++){
      const y=k*127,r=rngMaker(k*13+778);
      for(const side of [-1,1]){
        const len=139+r()*76,z=-225+r()*102;
        const tilt=side*(.21+r()*.27);
        line([180,y+50,-152],[180+side*len,y-27,z],7,0x43252a);
        for(let j=0;j<13;j++){
          const t=j/13,x=180+side*t*len,h=y+48-78*t,d=z+r()*48;
          const size=(78+r()*51)*(1-t*.26);
          sprig(x,h,d,size,size,size,0xffffff,-Math.abs(tilt)+(r()-.5)*.98,side<0?Math.PI:0);
          if(j%3===0)snow(x+side*23,h+6,d+20,26,4+r()*6,18,0xc0e2f5,-side*.27);
          if(j%3===1)lamp(x+side*13,h-8,d+37,1.9+.38*Math.sin(T*3+j+k),j%2?0xa9ffff:0xffae35);
        }
        const bx=180+side*(85+r()*98),by=y-34,depth=z+50;
        const swing=5*Math.sin(T*1.35+k+side);
        line([bx,by+33,depth],[bx+swing,by,depth],.75,gold);
        bauble(bx+swing,by-13,depth,11+r()*8,[red,gold,0x106ab8,0xb51449][Math.abs(k+(side>0?1:0))%4]);
      }
    }
    // A second string crosses the canopy. Its sag stays anchored in world coordinates.
    for(let k=Math.ceil(bottom/255);k*255<top;k++){
      let last;
      for(let j=0;j<=22;j++){
        const u=j/22,point=[-34+428*u,k*255+60-Math.sin(u*Math.PI)*70+(u-.5)*(k%2?50:-50),-89+Math.sin(Math.PI*u)*20];
        if(last)line(last,point,1,0x684221);
        if(j%2===0)lamp(point[0],point[1]-3,point[2],2.65+.65*Math.sin(T*3+j*.34),[0xfb4c3a,0xffcb45,0x6fffff][j%3]);
        last=point;
      }
    }
    let prev;
    for(let i=Math.ceil(bottom/5);i*5<top;i++){
      const angle=i*.154,pt=[180+Math.sin(angle)*(radius+11),i*5,-149+Math.cos(angle)*(radius+11)];
      if(prev)line(prev,pt,1.6,0xb77b2b);
      if(i%2===0)lamp(...pt,2.9+Math.sin(i+T*3)*.6,0xffa02a);
      prev=pt;
      if(i%42===0){
        const x=180+(i%84===0?1:-1)*radius,y=i*5;
        for(const side of [-1,1]){
          orb(x+side*11,y,-84,12,9,6,red,side*.36);
          block(x+side*8,y-11,-85,8,24,4,red,side*.39);
        }
        orb(x,y,-77,6,6,5,gold);
      }
    }
  }
  const bellMetal=new THREE.MeshPhongMaterial({color:0xffffff,specular:0xffefb5,shininess:54});
  const bell=batch(new THREE.LatheGeometry([[0,9],[3,9],[6,7],[7,4],[8,-3],[10,-6],[11,-8],[0,-8]].map(([x,y])=>new THREE.Vector2(x,y)),18),bellMetal,22);
  function platform(p){
    if(['star','sled','ground'].includes(p.type))return;
    const w=p.w,ice=p.type==='ice',crack=p.type==='crack',move=p.type==='move';
    const x=p.x+(p.crack>0?Math.sin(T*70)*2:0);
    const y=p.y+(p.fall?p.fy:0)-(p.bob>0?Math.sin((1-p.bob)*20)*p.bob*5:0);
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
    block(x,y-11,-5,w,16,27,ice?0x36b5e0:crack?0xae4825:move?0xb8642f:0x743c26,theta);
    if(p.fall)return;
    if(!crack&&!move){
      for(let j=0;j<w/9;j++){
        const px=x-w*.46+j*9;
        if(ice)spike(px,y-19,4,4,12+Math.sin(j*4)*10,4,0x95ecff,Math.PI);
        else sprig(px,y-10,9,19,37,35,0xffffff,-.7-j%3*.17,j%2?0:Math.PI);
      }
    }
    if(crack){
      for(let j=-1;j<2;j++)block(x+j*w*.32,y-4,0,w*.29,6,23,0xe5954b,j*.09);
      for(let j=-1;j<=1;j+=2)block(x+j*w*.15,y-11,9,3,14,2,0x361617,j*.32);
    }else{
      block(x,y-3,-3,w+2,8,30,ice?0x9feaff:cream);
      for(let j=0;j<w/11;j++)snow(x-w*.45+j*10,y-3,7,8,4+Math.sin(j+p.id)*1.5,6,ice?0xb4f8ff:cream);
    }
    if(p.bell&&!p.taken){
      const tilt=.17*Math.sin(T*4+p.y),bx=x+w*.29,by=y+19;
      bell(bx,by,1,1,1,1,0xffbc22,tilt);
      orb(bx,by-9,1,3,3,3,0xf98a11);
      cylinder(bx,by-5,1,10,1.5,10,0xa84c12);
      for(const s of [-1,1])orb(bx+s*4,by+10,1,5,3.8,3,red,s*.37);
      flare(bx,by,12,39,39,1,0xffb526);
      block(x,y-11,13,w*.81,3.5,3,0xe99412);
    }
    block(x,y+.4,0,w*.24,3.8,24,gold);
    bulb(x,y+1,11,w*.115,1.3,1.4,0xffe677);
    for(let j=0;j<4;j++)lamp(x+w*(j/3-.5)*.82,y-11,12,2.15,[0xff394f,0xffaa11,0x33efff,0xffb900][j]);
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
    snow(180,-88,-80,460,90,620,0xd3e6ff);
    for(const [id,x,h,z] of [['whchurch',-5,122,-154],['dkchurch',375,134,-158],['koeck',105,62,-104],['mueck',255,65,-105]]){
      model('m_'+id,x,-5,z,h,x<180?.28:-.3);
    }
    for(const side of [-1,1]){
      const x=180+side*123;
      cylinder(x,23,-4,2,55,2,0x243040);
      block(x,53,-4,12,16,12,0xffac3a);
      spike(x,65,-4,12,10,12,0x334156);
      lamp(x,53,4,5,0xff8832);
      for(let j=0;j<4;j++){
        const px=180+side*(153+j*12);
        for(let tier=0;tier<3;tier++){
          const h=13+tier*17-j*4,w=19-tier*4;
          spike(px,h,-58,w,37,w,0x0b554a);
          spike(px,h+6,-58,w*.85,34,w*.85,cream);
        }
      }
    }
    for(let side of [-1,1]){
      const x=180+side*82;
      for(let j=0;j<8;j++){
        const px=x+side*(j-3.5)*10;
        block(px,-37,320,8,37+Math.cos(j)*4,9,0x714338);
        snow(px,-18+Math.cos(j)*2,320,6,4,7,cream);
      }
      block(x,-40,324,85,8,6,0x442622);
      for(let j=0;j<8;j++)lamp(x+(j-3.5)*10,-26+Math.cos(j*1.6 )*4,329,1.95,0xff9312);
    }
    for(let i=0;i<13;i++)snow(16+i*28,-50-9*Math.cos(i),60,48,20,34,0xe3f4ff);
  }
  // Rig a separate jumper: the GLBs include the thrower's pedestal and props.
  const body=new THREE.Group(),head=new THREE.Group(),hips=new THREE.Group();
  scene.add(body);body.add(head,hips);head.position.y=56;head.scale.setScalar(1.50);hips.position.y=21;
  const suit=new THREE.MeshStandardMaterial({color:red,roughness:.82,fog:false});
  const fluff=new THREE.MeshStandardMaterial({color:cream,roughness:.9,fog:false});
  const boot=new THREE.MeshStandardMaterial({color:0x381e23,roughness:.55,fog:false});
  const jeans=new THREE.MeshStandardMaterial({color:0x15244a,roughness:.82,fog:false});
  const scarf=new THREE.MeshStandardMaterial({color:0xffb52c,fog:false});
  const sphere=new THREE.SphereGeometry(1,14,10);
  function spherePart(parent,x,y,z,w,h,d,material){
    const m=new THREE.Mesh(sphere,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  spherePart(body,0,26,0,11,12,8,suit);
  spherePart(body,0,20,0,11,3.8,8.5,fluff);
  spherePart(body,0,35,0,12,4,10,scarf);
  spherePart(body,0,25,7,1.3,1.3,1.3,scarf);
  spherePart(body,0,30,7,1.3,1.3,1.3,scarf);
  const arms=[],legs=[];
  for(const s of [-1,1]){
    const arm=new THREE.Group(),leg=new THREE.Group();
    body.add(arm);arm.position.set(s*8,31,0);arms.push(arm);
    spherePart(arm,0,-6,0,4.1,8.5,4.4,suit);
    spherePart(arm,0,-11,0,4.5,2.4,4.5,fluff);
    spherePart(arm,0,-15,0,4.3,4.6,4.5,boot);
    hips.add(leg);leg.position.set(s*5,0,0);legs.push(leg);
    spherePart(leg,0,-8,0,4.8,10,5,jeans);
    spherePart(leg,0,-14,0,5,2.2,5,fluff);
    spherePart(leg,0,-17,2,5.6,4.3,7,boot);
  }
  const hair=new THREE.MeshStandardMaterial({roughness:.95,fog:false});
  spherePart(head,0,0,-1,14,15,12,hair);
  const faceMat=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.22,fog:false});
  const portrait=new THREE.Mesh(new THREE.PlaneGeometry(1,1,16,12),faceMat);
  const verts=portrait.geometry.attributes.position;
  for(let i=0;i<verts.count;i++){
    const u=verts.getX(i),v=verts.getY(i);
    verts.setZ(i,-(u*u+v*v)*8);
  }
  portrait.scale.set(33,31,1);portrait.position.set(0,0,13.4);head.add(portrait);
  spherePart(head,0,13.3,0,15,4,13.4,fluff);
  spherePart(head,0,16.3,0,13.4,7,12.5,suit);
  spherePart(head,6,18,0,9,5,7,suit);
  spherePart(head,13,16,0,4,4,4,fluff);
  const portraits=new Map();
  function jumper(){
    const sad=pl.face?.k==='s'&&pl.face.t>0;
    const key=(sad?'s_':'h_')+me,image=IM[key];
    body.visible=!!ok(image);
    if(!body.visible)return false;
    if(!portraits.has(key)){
      const tex=new THREE.Texture(image);tex.offset.y=.15;tex.repeat.y=.85;tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;
      portraits.set(key,tex);
    }
    faceMat.map=portraits.get(key);
    suit.color.set(pcol(me));hair.color.set(['sophia','selina'].includes(me)?0xbb8239:0x583727);
    const v=aim&&launchVec(),pull=pl.on&&v&&!v.bad?v.pow:0;
    const hanging=!!pl.grab,up=!pl.on&&pl.vy>55,air=!pl.on,cycle=Math.sin(T*17);
    const target=hanging?pl.grab.side*.66:pl.dir*(up?.64:.23);
    facing+=(target-facing)*Math.min(1,Math.max(0,T-lastTime)*11);
    lastTime=T;
    const bob=pl.on?Math.sin(T*3.4)*.015:0;
    const lean=pl.stun>0?Math.sin(T*25)*.36:hanging?.12*cycle:-clamp(pl.vx/1350,-.34,.34);
    body.position.set(pl.x,pl.y-1,0);body.rotation.set(0,facing,lean,'ZXY');
    body.scale.set(1,clamp(pl.sq,.82,1.09)-pull*.18+bob,1);
    head.quaternion.copy(body.quaternion).invert();
    head.rotateZ(Math.sin(T*3)*.035+lean*.28);
    head.rotateX(.08*pull);
    for(let i=0;i<6;i++){
      const side=-pl.dir,trail=Math.min(1,Math.abs(pl.vx)/300);
      const x=pl.x+side*(8+i*(1.9+2*trail));
      const y=pl.y+34-(2.3+pl.vy*.002)*i+Math.sin(T*8-i*.8)*1.8;
      block(x,y,-4,7,9,5,i===4?cream:gold,-side*.25);
    }
    arms.forEach((arm,i)=>{
      const s=i*2-1;
      arm.rotation.z=s*(hanging?2.74:air?1.72+s*cycle*.56:.37+pull*.64+.08*Math.sin(T*4));
      arm.rotation.x=hanging?-.53:air?-.42:pull*.58;
      legs[i].rotation.x=air?s*cycle*.68-.12:pull*.2;
      legs[i].rotation.z=-s*(air?.24:.08);
    });
    aura.position.set(pl.x-14,pl.y+53,72);aura.color.set(fever>0?0xffa014:0xffe6c6);
    return true;
  }
  let facing=0,lastTime=0;
  function characters(){
    api.hero=false;api.actors.clear();
    body.visible=false;
    if(!pl||state==='menu')return;
    if(state==='play')api.hero=jumper();
    for(const t of TH){
      const p=t.plat;if(p.y<cam-130||p.y>cam+LH+110||t.knock>0||t.pukeT>0)continue;
      load('m_'+ITEM[t.id]);
      if(model('m3_'+t.id,p.x,p.y,-6,69,-t.side*.48,t.wind?t.side*.24:Math.sin(T*3+p.id)*.04,t.wind?.92:1))api.actors.add(t);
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
    if(state==='play'){
      if(T<ringUntil){
        aura.color.set(0xffc32d);aura.intensity=19000;
        for(let i=0;i<10;i++){
          const a=T*4+i*.628;
          star(pl.x+37*Math.sin(a),pl.y+35+Math.cos(a)*11+Math.sin(T*9+i)*3,38*Math.cos(a),4,4,4,gold,T*2);
        }
      }else aura.intensity=6500;
    }
  }
  function render(){
    const ratio=Math.min(1.9,DPR*SC);
    if(canvas.width!==Math.floor(LW*ratio)||canvas.height!==Math.floor(LH*ratio)){
      renderer.setSize(LW*ratio,LH*ratio,false);
      camera.aspect=LW/LH;camera.fov=2*Math.atan(LH/(2*distance))*180/Math.PI;
      camera.near=10;camera.far=1900;camera.updateProjectionMatrix();
    }
    camera.position.set(180,cam+LH/2,distance);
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
