import { finish } from './surfaces.js?v=cedar2';
import * as THREE from './vendor/three.module.min.js';
import { shape } from './cats.js?v=movement';
import { noren } from './fabric.js?v=cedar2';

export const villageStations = [
  {id:'home', name:'Oreo’s Bakery', x:-7.3, z:4.0, mx:-7.3, my:3.7, mz:2.95},
  {id:'bridge', name:'Sakura bridge', x:0, z:3.25, mx:0, my:1.45, mz:3.25},
  {id:'tea', name:'Tea house', x:7.4, z:3.85, mx:7.4, my:3.7, mz:2.85},
  {id:'onsen', name:'Stone onsen', x:-7.2, z:-3.55, mx:-7.8, my:1.85, mz:-5.65},
  {id:'temple', name:'Hillside temple', x:7.35, z:-3.58, mx:7.35, my:3.6, mz:-5.5}
];

const buildingSites = [
  {x:-7.3,z:1.5,w:2.35,d:1.85},
  {x:7.4,z:1.5,w:2.35,d:1.85},
  {x:7.35,z:-6.1,w:2.54,d:2.05}
];
const trees = [[-11.5,-5.6,1.08],[-10.8,.05,1.02],[-11.3,7.5,1.15],[-4.15,6.2,.93],
  [-3.75,-2.8,1.0],[-1.95,-6.7,1.13],[2.75,-7.0,.93],[3.7,.1,1.03],[10.9,-4,1.14],[11.2,5.6,1.04]];
const spring={x:-7.65,z:-5.92,rx:2.32,rz:1.68};

export function villageWalkable(x,z) {
  if((x/13.0)**2+(z/10.2)**2>1 || z < -8.9 || z > 8.6) return false;
  if(Math.abs(x)<1.84 && Math.abs(z-3.25)>.77) return false;
  if(buildingSites.some(site=>Math.abs(x-site.x)<site.w+.24 && Math.abs(z-site.z)<site.d+.16)) return false;
  if(trees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<.53)) return false;
  return ((x-spring.x)/(spring.rx+.27))**2+((z-spring.z)/(spring.rz+.24))**2>1;
}

export function villageFloor(x,z) {
  if(Math.abs(z-3.25)<.9 && Math.abs(x)<2.35) return Math.max(0,.65*(1-(x/2.35)**2));
  return 0;
}

const boxGeometry=new THREE.BoxGeometry(1,1,1);
const stoneGeometry=new THREE.IcosahedronGeometry(1,1);
const sphere=new THREE.SphereGeometry(1,16,12);
const cylinder=new THREE.CylinderGeometry(1,1,1,20);
const tapered=new THREE.CylinderGeometry(.65,1,1,12);
const box=(p,c,x,y,z,w,h,d)=>finish(shape(p,boxGeometry,c,x,y,z,w,h,d),'wood');
const rock=(p,c,x,y,z,w,h,d)=>shape(p,stoneGeometry,c,x,y,z,w,h,d);
const oval=(p,c,x,y,z,w,h,d)=>shape(p,sphere,c,x,y,z,w,h,d);
const drum=(p,c,x,y,z,w,h,d=w)=>shape(p,cylinder,c,x,y,z,w,h,d);
const point=(x,y,z)=>new THREE.Vector3(x,y,z);
const bark='#79515b', plum='#633e53', ivory='#ffe1ba', red='#ba575d';
const rand=i=>((Math.sin(i*157.21)*43758.5453)%1+1)%1;

function tube(group,color,points,radius) {
  const curve=new THREE.CatmullRomCurve3(points);
  const tube=shape(group,new THREE.TubeGeometry(curve,24,radius,7),color,0,0,0,1,1,1);
  return color===bark?finish(tube,'bark'):tube;
}

function groundShape(group,color,coordinates,height) {
  const outline=new THREE.Shape(coordinates.map(([x,z])=>new THREE.Vector2(x,-z)));
  const geometry=new THREE.ShapeGeometry(outline);
  geometry.rotateX(-Math.PI/2);
  const kind=height===-.038?'meadow':height===-.025 || height>0?'water':'stone';
  return finish(shape(group,geometry,color,0,height,0,1,1,1),kind);
}

function place(parent,x,z) {
  const group=new THREE.Group();
  group.position.set(x,0,z);
  parent.add(group);
  return group;
}

function roof(parent,width,depth,y,color,temple=false) {
  const positions=[],indices=[],samples=16;
  function surface(x,z) {
    const ratio=Math.abs(z)/(depth/2);
    return y+1.13*(1-ratio)**2+.23*(Math.abs(x)/(width/2))**7+.055*ratio**8;
  }
  for(let i=0;i<=samples;i++) for(let j=0;j<=samples;j++) {
    const x=(i/samples-.5)*width,z=(j/samples-.5)*depth;
    positions.push(x,surface(x,z),z);
    if(i<samples && j<samples) {
      const a=i*(samples+1)+j,b=a+samples+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const sheet=shape(parent,geometry,color,0,0,0,1,1,1);
  finish(sheet,'slate');
  sheet.material=sheet.material.clone();
  sheet.material.side=THREE.DoubleSide;
  for(let i=0;i<=12;i++) {
    const x=(i/12-.5)*width;
    const points=Array.from({length:7},(_,j)=>{
      const z=(j/6-.5)*depth;
      return point(x,surface(x,z)+.015,z);
    });
    tube(parent,temple?'#796079':'#a27377',points,.038);
  }
  for(const z of [-depth/2,0,depth/2]) {
    const points=Array.from({length:9},(_,i)=>{
      const x=(i/8-.5)*width;
      return point(x,surface(x,z)+.03,z);
    });
    tube(parent,plum,points,z===0?.10:.079);
  }
}

function lantern(group,x,y,z) {
  tube(group,plum,[point(x,y+.43,z),point(x,y+.14,z)],.027);
  oval(group,'#e38976',x,y,z,.22,.275,.22);
  for(const level of [-.10,0,.10]) drum(group,'#d76e68',x,y+level,z,.221-Math.abs(level)*.14,.016);
  drum(group,plum,x,y+.22,z,.121,.08);
  drum(group,plum,x,y-.22,z,.113,.07);
}

function shop(parent,x,z,accent,bakery) {
  const group=place(parent,x,z);
  box(group,'#c98c79',0,.15,0,4.78,.30,3.67);
  finish(box(group,ivory,0,1.62,0,4.38,2.86,3.35),'plaster');
  for(const side of [-1,1]) {
    box(group,bark,side*2.14,1.56,1.68,.18,2.9,.18);
    box(group,bark,side*2.14,1.56,-1.67,.18,2.9,.18);
    box(group,plum,side*1.42,1.67,1.715,1.12,1.17,.12);
    box(group,'#f7c596',side*1.42,1.67,1.785,.88,.91,.03);
    for(const d of [-.26,0,.26]) box(group,bark,side*1.42+d,1.67,1.817,.036,.94,.034);
    for(const d of [-.27,0,.27]) box(group,bark,side*1.42,1.67+d,1.817,.91,.035,.034);
    lantern(group,side*1.72,2.36,2.03);
  }
  box(group,bark,0,2.93,1.68,4.44,.20,.19);
  box(group,'#b88974',0,.185,1.97,3.97,.16,.55);
  box(group,'#e2ad88',0,.27,2.15,3.97,.045,.12);
  for(const x of [-1.9,-1.15,1.15,1.9]) {
    box(group,bark,x,2.79,1.86,.122,.18,.36);
  }
  box(group,plum,0,1.16,1.74,1.25,2.1,.15);
  box(group,'#d89c80',0,1.19,1.828,1.025,1.87,.06);
  noren(group,{y:2.57,z:2.01,width:1.38,height:.61,color:accent,
    marks:bakery?['','桜','']:['','茶','']});
  if(bakery) {
    box(group,plum,-1.47,.70,2.22,.96,.11,.57);
    for(let i=0;i<3;i++) oval(group,'#de9d6c',-1.77+i*.28,.82,2.23,.12,.09,.132);
  } else {
    box(group,bark,1.44,.50,2.19,1.06,.13,.63);
    oval(group,'#a9b58c',1.44,.65,2.16,.20,.13,.18);
    oval(group,'#788c74',1.65,.61,2.28,.09,.082,.094);
  }
  roof(group,5.33,4.37,2.96,bakery?'#936271':'#747e81');
}

function temple(parent) {
  const {x,z}=buildingSites[2];
  const group=place(parent,x,z);
  box(group,'#ad938b',0,.18,0,4.69,.36,3.55);
  box(group,'#ccae98',0,.13,2.04,2.43,.26,.66);
  box(group,'#dfbca4',0,.30,1.87,2.09,.33,.55);
  box(group,'#b4796a',0,1.46,-.12,3.79,2.29,2.55);
  box(group,plum,0,1.39,1.23,1.48,1.94,.12);
  box(group,'#deab79',0,1.38,1.295,.115,1.65,.048);
  for(const side of [-1,1]) {
    for(const tz of [-1.46,1.43]) box(group,red,side*1.76,1.56,tz,.24,2.46,.22);
    box(group,'#ecc990',side*1.15,1.53,1.184,.59,.85,.063);
    for(const dx of [-.16,0,.16]) box(group,bark,side*1.15+dx,1.53,1.23,.026,.83,.04);
    lantern(group,side*1.51,2.14,1.81);
    drum(group,'#b5a1a0',side*2.18,.25,1.85,.20,.50);
    rock(group,'#c5b0a6',side*2.18,.52,1.85,.28,.19,.29);
  }
  roof(group,5.42,4.25,2.66,'#62516e',true);
  box(group,red,0,3.39,0,2.06,1.08,1.70);
  roof(group,3.09,2.77,3.81,'#72607c',true);
  drum(group,'#edc27d',0,5.13,0,.085,.60);
  for(let i=0;i<4;i++) drum(group,'#edc27d',0,5.01+i*.105,0,.19-i*.034,.043);
}

let blossomMaterial;
function blossomPaint() {
  if(blossomMaterial) return blossomMaterial;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<5;i++) {
    ctx.save();
    ctx.translate(48,49);
    ctx.rotate(i*Math.PI*2/5);
    const glow=ctx.createRadialGradient(0,-25,1,0,-18,28);
    glow.addColorStop(0,'#fff7e7');
    glow.addColorStop(.64,'#ffd6df');
    glow.addColorStop(1,'#d883a6');
    ctx.fillStyle=glow;
    ctx.beginPath();
    ctx.moveTo(0,3);
    ctx.bezierCurveTo(-23,-19,-18,-43,-5,-42);
    ctx.quadraticCurveTo(0,-38,4,-43);
    ctx.bezierCurveTo(22,-44,20,-22,0,3);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle='#ad557c';
  ctx.beginPath();
  ctx.arc(48,48,7,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#ffe3a5';
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    ctx.beginPath();
    ctx.arc(48+Math.cos(angle)*7,48+Math.sin(angle)*7,1.4,0,Math.PI*2);
    ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  blossomMaterial=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,alphaTest:.42,toneMapped:false});
  return blossomMaterial;
}

function cherry(parent,x,z,size,index) {
  const group=place(parent,x,z);
  group.scale.setScalar(size);
  tube(group,bark,[point(0,0,0),point(.08,1.03,-.04),point(-.08,1.96,.035),point(.025,2.65,0)],.185);
  for(let i=0;i<4;i++) {
    const turn=i*Math.PI/2+index;
    const flare=rock(group,'#816360',Math.cos(turn)*.16,.08,Math.sin(turn)*.16,.22,.19,.14);
    flare.rotation.y=turn;
  }
  const colors=['#d988a5','#eaa0b6','#f4b2c4','#f0a4bf','#cf84a4'];
  const paint=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),blossomPaint(),96);
  group.add(paint);
  const blossom=new THREE.Object3D();
  let count=0;
  for(let i=0;i<6;i++) {
    const a=i*2.399+index;
    const radius=i===0?0:1.03+rand(i+index)*.52;
    const y=2.5+rand(i+index*3)*.7;
    const tx=Math.cos(a)*radius,tz=Math.sin(a)*radius;
    tube(group,bark,[point(0,.88+i*.11,0),point(tx*.55,1.88,tz*.60),point(tx,y,tz)],.103);
    oval(group,colors[(i+index)%colors.length],tx,y,tz,1.01,.77,1.02).rotation.y=a;
    for(let j=0;j<3;j++) {
      const dx=(rand(index+i*17+j*5)-.5)*1.46,dz=(rand(index*4+i*8+j*11)-.5)*1.40;
      oval(group,colors[(i+j+index+1)%colors.length],tx+dx,y+.32+rand(j+i)*.29,tz+dz,.54,.33,.51);
    }
    for(let j=0;j<16;j++) {
      const angle=j*2.399+rand(i*21+index*7)*Math.PI*2;
      const vertical=(j/15)*1.52-.61;
      const r=.90*Math.sqrt(Math.max(.08,1-vertical*vertical));
      const noise=rand(j*9+i*48+index*3);
      blossom.position.set(tx+Math.cos(angle)*(r+.13*noise),y+vertical*.77,tz+Math.sin(angle)*(r+.17*noise));
      blossom.rotation.set(-vertical*.79,Math.PI/2-angle,noise*.59);
      blossom.scale.setScalar(.13+noise*.22);
      blossom.updateMatrix();
      paint.setMatrixAt(count++,blossom.matrix);
    }
  }
}

function bridge(group) {
  const z=3.25;
  for(let i=0;i<18;i++) {
    const x=(i-8.5)*.263;
    const y=villageFloor(x,z);
    const board=box(group,i%3?'#b77765':'#c28470',x,y-.054,z,.255,.14,1.65);
    board.rotation.z=Math.atan2(villageFloor(x+.07,z)-villageFloor(x-.07,z),.14);
  }
  for(const side of [-1,1]) {
    const railZ=z+side*.88;
    for(const x of [-2.07,-1.05,0,1.05,2.07]) {
      const y=villageFloor(x,z);
      box(group,'#a8515b',x,y+.37,railZ,.15,.78,.15);
      box(group,plum,x,y+.78,railZ,.20,.082,.20);
    }
    for(const h of [.37,.70]) {
      const points=Array.from({length:9},(_,i)=>{
        const x=(i/8-.5)*4.47;
        return point(x,villageFloor(x,z)+h,railZ);
      });
      tube(group,h>.5?red:'#9a5760',points,h>.5?.085:.047);
    }
  }
}

function onsen(parent) {
  const {x,z,rx,rz}=spring;
  const group=place(parent,x,z);
  const rim=Array.from({length:22},(_,i)=>{
    const a=i*2*Math.PI/22, r=.91+.11*rand(i+63);
    return [Math.cos(a)*rx*r,Math.sin(a)*rz*r];
  });
  groundShape(group,'#71bbb4',rim,.035);
  groundShape(group,'#a4d2bb',rim.map(([x,z])=>[x*.78,z*.73]),.040);
  rim.forEach(([x,z],i)=>{
    const size=.33+rand(i+15)*.28;
    finish(rock(group,['#8d8990','#a7a199','#b3a69b'][i%3],x,.13,z,size,.18+rand(i)*.25,size*.76),'stone');
  });
  for(let i=0;i<8;i++) {
    const x=(rand(i+11)-.5)*2.9,z=(rand(i+54)-.5)*1.75;
    tube(group,'#cff2db',[point(x-.30,.055,z),point(x,.055,z+.03),point(x+.30,.055,z)],.015);
  }
  const vapor=new THREE.Group();
  const material=new THREE.MeshBasicMaterial({color:'#fff4df',transparent:true,opacity:.26,depthWrite:false});
  for(let i=0;i<9;i++) {
    const mist=new THREE.Mesh(sphere,material);
    vapor.add(mist);
  }
  group.add(vapor);
  return vapor;
}

export const villageObstacles=[
  ...buildingSites.map(site=>({...site,h:4.4})),
  ...trees.map(([x,z])=>({x,z,w:.38,d:.38,h:3.3})),
  ...trees.map(([x,z,size])=>({x,z,w:2.19*size,d:2.16*size,bottom:1.78*size,h:4.7*size}))
];

export function makeGardenBackdrop(group) {
  const treesAround=[[-8.8,-3.9,1.16],[-8.6,3.8,1.0],[-6.5,-8.7,1.2],[-1.9,-10.1,1.05],
    [4.2,-9.3,1.12],[7.85,-6.25,1.2],[9.7,-.5,1.05],[9.13,5.35,.95],[-3.9,8.7,1.10]];
  for(const [index,[x,z,size]] of treesAround.entries()) cherry(group,x,z,size,index+4);
  shop(group,12.3,-7.65,'#879b89',false);
  shop(group,-11.8,-8.8,'#b9879d',false);
  groundShape(group,'#dfc99f',[[5.15,5.1],[6.9,4.9],[14,8.1],[18.3,13.6],[15,14.1],[11.6,10.4]],-.27);
  for(let i=0;i<35;i++) {
    const x=(rand(i+141)-.5)*36,z=(rand(i+339)-.5)*34;
    if(Math.abs(x)<8.5 && Math.abs(z)<7.4) continue;
    const grass=rock(group,i%2?'#8faa82':'#acc092',x,-.19,z,.42+rand(i+155)*.53,.17,.31+rand(i+9)*.54);
    grass.castShadow=false;
    if(i%3===0) oval(group,'#e9a9b7',x,.00,z,.15,.10,.12).castShadow=false;
  }
}

export function makeVillage(group) {
  const island=Array.from({length:56},(_,i)=>{
    const a=i*Math.PI/28,r=1+.045*Math.sin(a*5)+.035*Math.cos(a*7);
    return [Math.cos(a)*14.6*r,Math.sin(a)*11.6*r];
  });
  groundShape(group,'#b8c48c',island,-.038);
  const river=[[-1.85,-11.1],[-2.02,-7.4],[-1.76,-4.35],[-1.93,-1.5],[-1.72,1.3],[-1.84,4.15],[-2.04,7.1],[-2.3,11.3]];
  const water=river.concat(river.map(([x,z],i)=>[-x+.17*Math.sin(i*1.31),z]).reverse());
  groundShape(group,'#76b5bf',water,-.025);
  const glints=[];
  for(let i=0;i<40;i++) {
    const z=-10.2+rand(i+79)*20.6,x=(rand(i+19)-.5)*3.2;
    const sparkle=box(group,i%3?'#acd6cb':'#cee5d6',x,-.01,z,.15+rand(i+29)*.48,.009,.038);
    delete sparkle.userData.finish;
    sparkle.castShadow=false;
    sparkle.userData.animated=true;
    glints.push({mesh:sparkle,z});
  }
  for(let side of [-1,1]) {
    for(let i=0;i<20;i++) {
      const z=-9.9+i*1.05;
      if(Math.abs(z-3.25)<1.20) continue;
      const x=side*(1.88+rand(i+side)*.26);
      finish(rock(group,i%3?'#a3a49a':'#9b8f98',x,.036,z,.17+rand(i)*.15,.14,.28+rand(i+15)*.13),'stone');
    }
    const sidePath=[[2.2,2.48],[5.3,3.21],[7.4,3.19],[8.35,3.19],[9.4,1.0],[9.1,-1.82],[8.08,-3.65],[7.34,-4],[6.59,-3.2],[7.76,-1.73],[7.8,1.88],[6.53,1.97],[4.85,2.21],[2.20,1.95]];
    groundShape(group,side===1?'#e4c797':'#e2c495',sidePath.map(([x,z])=>[side*x,z+.66]),-.015);
  }
  bridge(group);
  shop(group,-7.3,1.5,'#974d70',true);
  shop(group,7.4,1.5,'#518276',false);
  temple(group);
  const vapor=onsen(group);
  trees.forEach(([x,z,s],i)=>cherry(group,x,z,s,i));
  for(let i=0;i<58;i++) {
    const randX=(rand(i+510)-.5)*26,randZ=(rand(i+601)-.5)*19;
    if(!villageWalkable(randX,randZ) || Math.abs(randX)<2.8) continue;
    const clump=rock(group,i%2?'#a5b782':'#d1cd92',randX,-.015,randZ,.32+rand(i)*.51,.07,.22+rand(i+23)*.3);
    clump.castShadow=false;
    if(i%2) for(let j=0;j<3;j++) {
      const flower=oval(group,j%2?'#fff2ba':'#e69fb0',randX+j*.14-.15,.08,randZ+(j%2)*.14,.068,.052,.063);
      flower.castShadow=false;
    }
  }
  for(let i=0;i<8;i++) {
    const x=-15+i*4.1,z=-10.4-rand(i+24)*3.3;
    rock(group,i%2?'#9db6a2':'#aaba9d',x,-.55,z,4.7,1.9+rand(i+5)*2.1,3.45);
  }

  const petals=new THREE.InstancedMesh(
    new THREE.CircleGeometry(.082,5),
    new THREE.MeshBasicMaterial({color:'#ffe1e3',side:THREE.DoubleSide}), 88
  );
  petals.frustumCulled=false;
  group.add(petals);
  const petal=new THREE.Object3D();
  return (time,reduced)=>{
    const moment=reduced?0:time;
    vapor.children.forEach((mist,i)=>{
      const lift=((moment*.22+i*.39)%1);
      const spread=.17+lift*.33;
      mist.position.set((rand(i*7+18)-.5)*2.8+lift*.62,.23+lift*1.58,(rand(i*8+2)-.5)*1.6);
      mist.scale.set(spread*1.42,.14+lift*.19,spread);
    });
    glints.forEach(({mesh,z},i)=>{ mesh.position.z=((z+10.5+moment*(.25+(i%3)*.055))%21)-10.5; });
    for(let i=0;i<petals.count;i++) {
      const [x,z]=trees[i%trees.length];
      const t=(moment*.21+rand(i+44))%1;
      petal.position.set(x+(rand(i+52)-.5)*3.6+t*1.8,.11+(1-t)*(1.7+rand(i+20)*2.9),z+(rand(i+92)-.5)*2.6+Math.sin(moment+i)*.34);
      petal.rotation.set(moment+i,i*1.8+t*4,i*1.9);
      petal.updateMatrix();
      petals.setMatrixAt(i,petal.matrix);
    }
    petals.instanceMatrix.needsUpdate=true;
  };
}
