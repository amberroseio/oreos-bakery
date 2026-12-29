import { finish, surfaces } from './surfaces.js?v=cedar2';
import * as THREE from './vendor/three.module.min.js';
import { makeCat, shape } from './cats.js?v=movement';
import { makeOreoRig } from './oreo-rig.js';
import { makeGardenBackdrop, makeVillage, villageObstacles } from './village.js?v=cedar2';
import { noren } from './fabric.js?v=cedar2';

const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 24, 16);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 32);
const bowlShape = new THREE.CylinderGeometry(1, .58, 1, 32, 1, true);
const wood = '#a35f50', darkWood = '#814951', cream = '#fff0d5';
const shadeRamp = new THREE.DataTexture(new Uint8Array([58, 98, 153, 210, 255]), 5, 1, THREE.RedFormat);
shadeRamp.minFilter = shadeRamp.magFilter = THREE.NearestFilter;
shadeRamp.generateMipmaps = false;
shadeRamp.needsUpdate = true;
const outlines = new THREE.MeshBasicMaterial({ color:'#503546', side:THREE.BackSide });
outlines.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed += normal * 0.015;'
  );
};
const inkEdges = new THREE.LineBasicMaterial({color:'#6f4252',transparent:true,opacity:.58});
const boxEdges = new THREE.EdgesGeometry(cube);

function celShade(scene, cookie, applyFinish) {
  const converted = new Map();
  const characterMeshes=[];
  scene.traverse(mesh => {
    if(!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return;
    if(applyFinish(mesh)) return;
    const source=mesh.material;
    if(!converted.has(source)) {
      converted.set(source,new THREE.MeshToonMaterial({
        color:source.color, side:source.side, vertexColors:source.vertexColors, map:source.map,
        gradientMap:shadeRamp
      }));
    }
    mesh.material=converted.get(source);
    let owner=mesh.parent;
    while(owner && owner!==cookie) owner=owner.parent;
    if((mesh.isSkinnedMesh && !mesh.userData.noOutline) || (owner===cookie && !mesh.userData.noOutline && Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z)>.14)) characterMeshes.push(mesh);
    else if(mesh.geometry===cube && mesh.position.y>.1 && [mesh.scale.x,mesh.scale.y,mesh.scale.z].sort((a,b)=>b-a)[1]>.41) {
      mesh.add(new THREE.LineSegments(boxEdges,inkEdges));
    }
  });
  for(const mesh of characterMeshes) {
    const outline = mesh.clone(false);
    outline.material=outlines;
    outline.castShadow=outline.receiveShadow=false;
    if(mesh.isSkinnedMesh) {
      outline.bind(mesh.skeleton,mesh.bindMatrix);
      mesh.parent.add(outline);
    } else {
      outline.position.set(0,0,0);
      outline.rotation.set(0,0,0);
      outline.scale.set(1+.011/mesh.scale.x,1+.011/mesh.scale.y,1+.011/mesh.scale.z);
      mesh.add(outline);
    }
  }
}

function batchVillage(group) {
  group.updateMatrixWorld(true);
  const batches=new Map();
  group.traverse(mesh=>{
    if(!mesh.isMesh || !(mesh.material.isMeshToonMaterial || mesh.userData.finish) || mesh.material.map || mesh.userData.animated) return;
    const key=mesh.material.id+':'+mesh.castShadow;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(mesh);
  });
  for(const meshes of batches.values()) {
    if(meshes.length<2) continue;
    const positions=[],normals=[],uvs=[];
    const local=group.matrixWorld.clone().invert();
    for(const mesh of meshes) {
      const geometry=mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(local.clone().multiply(mesh.matrixWorld));
      if(geometry.attributes.uv1) for(const value of geometry.attributes.uv1.array) uvs.push(value);
      for(const value of geometry.attributes.position.array) positions.push(value);
      for(const value of geometry.attributes.normal.array) normals.push(value);
      geometry.dispose();
      mesh.removeFromParent();
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    if(uvs.length) geometry.setAttribute('uv1',new THREE.Float32BufferAttribute(uvs,2));
    const joined=new THREE.Mesh(geometry,meshes[0].material);
    joined.castShadow=meshes[0].castShadow;
    joined.receiveShadow=true;
    group.add(joined);
  }
}

const box = (p, c, x, y, z, w, h, d) => shape(p, cube, c, x, y, z, w, h, d);
const oval = (p, c, x, y, z, w, h, d) => shape(p, ball, c, x, y, z, w, h, d);
const drum = (p, c, x, y, z, w, h, d = w) => shape(p, cylinder, c, x, y, z, w, h, d);
const point = (x, y, z) => new THREE.Vector3(x, y, z);

const roomScale={x:1.29,z:1.27};
const layout={
  cookie:{x:-1.15,z:.17}, bake:{x:0,z:-.65}, sell:{x:1.55,z:-.58},
  oven:{x:1.12,z:-1.06}, sign:{x:-1.25,z:.86}
};
function roomPoint(entry) {
  const shift=layout[entry.id];
  if(shift) return {...entry,x:entry.x+shift.x,z:entry.z+shift.z,mx:entry.mx+shift.x,mz:entry.mz+shift.z};
  return {...entry,x:entry.x*roomScale.x,z:entry.z*roomScale.z,mx:entry.mx*roomScale.x,mz:entry.mz*roomScale.z};
}

export const stations = [
  { id:'cookie', name:'Cookie', x:-3.5, z:.0, mx:-3.7, my:3.35, mz:-.9 },
  { id:'bake', name:'Baking table', x:0, z:1.1, mx:0, my:2.08, mz:-.53 },
  { id:'sell', name:'Sales counter', x:2.4, z:2.15, mx:4.25, my:2.02, mz:2.14 },
  { id:'window', name:'Window', x:-4.2, z:-2.75, mx:-3.9, my:3.45, mz:-4.55 },
  { id:'oven', name:'Oven', x:3.55, z:-2.13, mx:3.65, my:3, mz:-3.75 },
  { id:'sign', name:'Shop sign', x:-3.8, z:2.95, mx:-4.92, my:1.75, mz:2.95 },
  { id:'outside', name:'Village lane', x:5.41, z:4.28, mx:5.38, my:2.62, mz:4.45 }
].map(roomPoint);

const furniture = [
  { id:'bake', x:0, z:-.65, w:1.60, d:.92, h:1.29 },
  { id:'sell', x:4.28, z:2.2, w:1.02, d:1.02, h:1.98 },
  { id:'oven', x:3.6, z:-3.9, w:1.20, d:.76, h:2.28 },
  { id:'cookie', x:-3.7, z:-.9, w:.41, d:.38, h:3.25 },
  { id:'sign', x:-4.95, z:3.28, w:.35, d:.55, h:1.45 },
  { x:-5.85, z:-3.5, w:.47, d:.47, h:.9 }
].map(item=>layout[item.id] ? {...item,x:item.x+layout[item.id].x,z:item.z+layout[item.id].z}
  : {...item,x:item.x*roomScale.x,z:item.z*roomScale.z});

function roomGroup(parent,id) {
  const group=new THREE.Group();
  const shift=layout[id];
  if(shift) group.position.set(shift.x,0,shift.z);
  else group.scale.set(roomScale.x,1,roomScale.z);
  parent.add(group);
  return group;
}

const footprint=new THREE.Shape();
footprint.moveTo(-6.80,3.95);
footprint.bezierCurveTo(-5.98,5.50,-3.85,5.50,-1.38,5.38);
footprint.bezierCurveTo(1.63,5.65,4.84,5.45,6.55,4.65);
footprint.bezierCurveTo(7.10,4.18,7.22,2.34,7.02,1.03);
footprint.bezierCurveTo(7.06,-.94,6.30,-2.65,4.80,-3.52);
footprint.bezierCurveTo(3.72,-4.49,2.79,-6.02,.76,-6.09);
footprint.bezierCurveTo(-2.77,-6.33,-5.60,-5.48,-6.62,-3.81);
footprint.bezierCurveTo(-7.56,-2.24,-7.38,2.54,-6.80,3.95);

const wall=new THREE.CatmullRomCurve3([
    point(-6.8,0,-1.65),point(-6.85,0,-3.32),point(-6.28,0,-4.7),
    point(-4.65,0,-5.23),point(-2.1,0,-5.31),point(.52,0,-5.37),
    point(3.39,0,-5.22),point(5.40,0,-4.63),point(6.46,0,-3.35)
  ]).getPoints(56);

const ceilingHeight=4.62;
const sideWalls=[
  {a:[6.46,-3.35],b:[6.67,3.55],window:true},
  {a:[6.67,3.55],b:[6.42,4.52]},
  {a:[6.42,4.52],b:[4.40,4.52],door:true},
  {a:[4.40,4.52],b:[-5.60,4.52],window:true},
  {a:[-5.60,4.52],b:[-6.77,3.62]},
  {a:[-6.77,3.62],b:[-6.80,-1.65],window:true}
];
const enclosure=[...wall.map(({x,z})=>[x,z]),...sideWalls.map(wall=>wall.b)];
function insideShop(x,z) {
  let inside=false;
  for(let i=0,j=enclosure.length-1;i<enclosure.length;j=i++) {
    const [ax,az]=enclosure[i],[bx,bz]=enclosure[j];
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

function crossesWall(x,z,{a,b,door}) {
  if(door) return false;
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<.24;
}

export function walkable(x,z) {
  const localX=x/roomScale.x,localZ=z/roomScale.z;
  if(!insideShop(localX,localZ) || sideWalls.some(panel=>crossesWall(localX,localZ,panel))) return false;
  return furniture.every(item=>Math.abs(x-item.x)>item.w+.26 || Math.abs(z-item.z)>item.d+.26);
}

function floorTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const colors=['#c89873','#d7aa83','#d2a782','#ddb18a','#c39171'];
  for(let row=0;row<16;row++) for(let col=-1;col<4;col++) {
    const x=col*128+(row%3)*38,y=row*32;
    ctx.fillStyle=colors[(row*7+col+5)%colors.length];
    ctx.fillRect(x,y,128,32);
    ctx.strokeStyle='#9c665849';
    ctx.strokeRect(x,y,128,32);
    ctx.beginPath();
    ctx.moveTo(x+10,y+12);
    ctx.bezierCurveTo(x+44,y+18,x+74,y+8,x+116,y+14);
    ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  return texture;
}

function curvedBakery(scene) {
  oval(scene,'#a5b794',0,-.35,.13,8.08,.29,6.55);
  oval(scene,'#d0b890',5.25,-.12,4.72,2.75,.105,1.73);
  const rim=new THREE.ExtrudeGeometry(footprint,{depth:.23,bevelEnabled:true,bevelThickness:.047,bevelSize:.067,bevelSegments:2,curveSegments:14});
  rim.rotateX(-Math.PI/2);
  shape(scene,rim,'#aa6d78',0,-.278,0,1,1,1);

  const boards=new THREE.ShapeGeometry(footprint,14);
  for(let i=0;i<boards.attributes.uv.count;i++) {
    const uv=boards.attributes.uv;
    uv.setXY(i,uv.getX(i)/8,uv.getY(i)/6);
  }
  boards.rotateX(-Math.PI/2);
  const floor=shape(scene,boards,'#fff5e8',0,.003,0,1,1,1);
  floor.material=floor.material.clone();
  floor.material.map=floorTexture();
  finish(floor,'wood');
  floor.castShadow=false;

  const top=()=>ceilingHeight;
  function band(color,low,high,depth) {
    const positions=[],triangles=[];
    for(const [i,p] of wall.entries()) {
      positions.push(p.x,low(i),p.z+depth,p.x,high(i),p.z+depth);
      if(i<wall.length-1) triangles.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const mesh=shape(scene,geometry,color,0,0,0,1,1,1);
    mesh.material=mesh.material.clone();
    mesh.material.side=THREE.DoubleSide;
    finish(mesh,depth?'wood':'plaster');
    mesh.castShadow=false;
  }
  band('#f4d5b6',()=>.01,top,0);
  band('#d997a3',()=>.04,()=>.93,.048);
  line(scene,'#9b6171',wall.map((p,i)=>point(p.x,top(i),p.z)),.088);
  for(const y of [.10,.94]) line(scene,'#a66a77',wall.map(p=>point(p.x,y,p.z+.06)),.053);
  for(let i=1;i<wall.length;i+=2) box(scene,'#eeb1b4',wall[i].x,.5,wall[i].z+.069,.028,.69,.037);

  for(let i=0;i<6;i++) drum(scene,i%2?'#beaaa0':'#d2b8a0',4.37+i*.55,.008,3.84+i*.36,.40,.053,.28).rotation.y=i*.53;
  for(const [x,z] of [[-6.86,.6],[-5.81,4.26],[.85,5.82],[6.91,3.39],[7.38,4.84]]) {
    oval(scene,'#90a782',x,-.037,z,.43,.13,.37);
    for(let i=0;i<3;i++) oval(scene,i%2?'#edb2be':'#e2a3b6',x+(i-1)*.19,.065,z+Math.sin(i*2)*.16,.078,.056,.075);
  }
  for(const x of [4.91,6.50]) {
    box(scene,'#855764',x,.61,5.83,.105,1.22,.13);
    oval(scene,'#eaa0a0',x,1.27,5.83,.20,.23,.19);
    drum(scene,'#845969',x,1.48,5.83,.157,.057);
    drum(scene,'#845969',x,1.07,5.83,.137,.057);
  }
}

function table(scene, x, z, w, d, height, top, base) {
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    box(scene, base, x+dx*(w/2-.16), height/2, z+dz*(d/2-.15), .17, height, .17);
  }
  box(scene, base, x, height-.18, z, w-.06, .2, d-.07);
  box(scene, top, x, height, z, w, .14, d);
}

function cake(scene, x, y, z, color = '#ef929f') {
  drum(scene, '#fef0df', x, y+.045, z, .39, .09);
  for (let i=0;i<3;i++) {
    drum(scene, i===1 ? '#e4a477' : color, x, y+.13+i*.11, z, .29, .11);
  }
  for (let i=0;i<6;i++) {
    const a = i*Math.PI/3;
    oval(scene,'#b94668', x+Math.cos(a)*.19, y+.43, z+Math.sin(a)*.19, .055,.065,.055);
  }
}

function plant(scene,x,y,z) {
  drum(scene,'#d48b75',x,y+.23,z,.32,.46);
  drum(scene,'#a75951',x,y+.45,z,.35,.09);
  drum(scene,'#503b36',x,y+.50,z,.29,.04);
  for(let i=0;i<8;i++) {
    const a=i*2.399;
    const leaf=oval(scene,i%2?'#669b7d':'#9caf75',x+Math.sin(a)*.25,y+.75+(i%4)*.10,z+Math.cos(a)*.25,.12,.34,.08);
    leaf.rotation.set(Math.cos(a)*.71,a,-Math.sin(a)*.68);
  }
}

function line(scene, color, points, radius=.025) {
  const curve = new THREE.CatmullRomCurve3(points);
  const stroke=shape(scene,new THREE.TubeGeometry(curve,18,radius,8),color,0,0,0,1,1,1);
  stroke.userData.noOutline=true;
  return stroke;
}

function hairLock(parent,color,points,width,depth) {
  const curve=new THREE.CatmullRomCurve3(points);
  const segments=18,sides=12;
  const frames=curve.computeFrenetFrames(segments,false);
  const positions=[],index=[];
  const vertex=new THREE.Vector3();
  for(let i=0;i<=segments;i++) {
    const t=i/segments;
    const center=curve.getPointAt(t);
    const taper=.10+.90*Math.sin(Math.PI*(.23+.77*t))**.76;
    for(let j=0;j<sides;j++) {
      const angle=j/sides*Math.PI*2;
      vertex.copy(center).addScaledVector(frames.normals[i],Math.cos(angle)*width*taper)
        .addScaledVector(frames.binormals[i],Math.sin(angle)*depth*taper);
      positions.push(vertex.x,vertex.y,vertex.z);
      if(i<segments) {
        const here=i*sides+j,next=i*sides+(j+1)%sides;
        index.push(here,next,here+sides,next,next+sides,here+sides);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return shape(parent,geometry,color,0,0,0,1,1,1);
}

function fabricRibbon(parent,x,y,z,angle) {
  const group=new THREE.Group();
  group.position.set(x,y,z);
  group.rotation.z=angle;
  parent.add(group);
  for(const side of [-1,1]) {
    const loop=new THREE.Shape();
    loop.moveTo(0,0);
    loop.bezierCurveTo(side*.105,.15,side*.278,.158,side*.266,.06);
    loop.quadraticCurveTo(side*.272,-.081,side*.205,-.081);
    loop.quadraticCurveTo(side*.121,-.092,0,0);
    const geometry=new THREE.ExtrudeGeometry(loop,{depth:.029,bevelEnabled:true,bevelSize:.014,bevelThickness:.016,bevelSegments:2});
    shape(group,geometry,side===1?'#f4e1c7':'#ffedce',0,0,0,1,1,1);
    hairLock(group,'#eee0cb',[point(side*.039,-.030,-.01),point(side*.116,-.145,-.014),point(side*.162,-.27,-.025)],.046,.022);
  }
  oval(group,'#fff3db',0,0,.027,.056,.059,.044);
}

function makeCookie(scene) {
  const person=new THREE.Group();
  person.position.set(-3.7+layout.cookie.x,0,-.9+layout.cookie.z);
  person.rotation.y=.25;
  scene.add(person);
  const blue='#646eab',blueShade='#52598f',piping='#f1dcc0',skin='#f4c2b0';
  const coral='#ce6d87',pink='#e38aa0',highlight='#f4a1af',shadow='#9f526d';
  for(const side of [-1,1]) {
    oval(person,blue,side*.181,.53,0,.174,.55,.19);
    oval(person,piping,side*.181,.207,.014,.171,.029,.178);
    oval(person,'#88668d',side*.18,.12,.105,.163,.109,.231);
    const sleeve=oval(person,blue,side*.423,1.375,.016,.143,.398,.159);
    sleeve.rotation.z=side*.263;
    oval(person,skin,side*.509,1.065,.066,.100,.106,.085);
    const cuff=oval(person,piping,side*.482,1.16,.039,.133,.032,.148);
    cuff.rotation.z=side*.25;
  }
  oval(person,blueShade,0,1.275,-.025,.397,.466,.255);
  oval(person,blue,0,1.442,.019,.409,.423,.251);
  line(person,piping,[point(.044,1.19,.226),point(.033,1.43,.273),point(.004,1.69,.246)],.017);
  for(const side of [-1,1]) {
    line(person,piping,[point(side*.154,1.851,.117),point(side*.237,1.744,.214),
      point(side*.164,1.682,.257),point(side*.048,1.614,.263)],.017);
  }
  for(let i=0;i<3;i++) oval(person,'#fff0cf',.078,1.298+i*.114,.257,.021,.020,.013);
  box(person,blueShade,-.220,1.447,.258,.130,.111,.014);
  line(person,piping,[point(-.279,1.50,.268),point(-.217,1.50,.277),point(-.158,1.50,.268)],.011);
  drum(person,skin,0,1.893,0,.143,.21);

  const head=new THREE.Group();
  person.add(head);
  head.position.y=2.325;
  oval(head,shadow,0,.013,-.103,.487,.536,.368);
  oval(head,coral,.021,.194,-.143,.469,.435,.367);
  const jaw=ball.clone();
  const verts=jaw.attributes.position;
  for(let i=0;i<verts.count;i++) {
    const y=verts.getY(i);
    verts.setX(i,verts.getX(i)*(1-Math.max(0,-y-.2)*.23));
  }
  jaw.computeVertexNormals();
  shape(head,jaw,skin,0,-.018,.06,.413,.461,.362);
  const blinking=[];
  for(const side of [-1,1]) {
    const eye=new THREE.Group();
    eye.position.set(side*.172,.013,.386);
    eye.rotation.y=side*.16;
    eye.rotation.z=side*.105;
    head.add(eye);
    blinking.push(eye);
    oval(eye,'#63364f',0,.010,.002,.119,.106,.030);
    oval(eye,'#fff5ee',0,-.001,.028,.105,.092,.021);
    oval(eye,'#4c74b6',-side*.012,-.006,.048,.067,.091,.019);
    oval(eye,'#263958',-side*.012,.006,.063,.037,.071,.009);
    oval(eye,'#8ac4e5',-side*.012,-.059,.067,.037,.017,.006);
    oval(eye,'#fffcf3',-.026,.050,.073,.022,.024,.007);
    oval(eye,'#fff6ed',.023,-.033,.074,.009,.012,.005);
    line(eye,'#653951',[point(-side*.112,.031,.025),point(0,.105,.026),
      point(side*.095,.069,.033),point(side*.136,.087,.020)],.013);
    line(head,'#b46b80',[point(side*.091,.153,.407),point(side*.168,.179,.401),point(side*.242,.164,.367)],.010);
    oval(head,'#e393a0',side*.252,-.127,.355,.066,.026,.017);
    hairLock(head,side===1?pink:coral,[point(side*.277,.412,.043),point(side*.398,.152,.125),
      point(side*.396,-.071,.147),point(side*.337,-.305,.248)],.143,.092);
    hairLock(head,shadow,[point(side*.323,.235,-.113),point(side*.428,-.046,-.072),point(side*.354,-.331,.055)],.105,.128);
  }
  const bangs=[
    {c:coral,w:.126,p:[[-.33,.341,.253],[-.263,.368,.399],[-.281,.216,.431],[-.351,.114,.361]]},
    {c:pink,w:.143,p:[[-.213,.496,.216],[-.155,.369,.450],[-.102,.215,.472],[-.137,.144,.435]]},
    {c:highlight,w:.121,p:[[-.105,.521,.228],[-.020,.388,.457],[.042,.214,.472],[.015,.104,.451]]},
    {c:pink,w:.125,p:[[.025,.491,.242],[.113,.383,.418],[.207,.289,.392],[.264,.176,.364]]},
    {c:coral,w:.127,p:[[.142,.487,.203],[.24,.357,.337],[.333,.253,.333],[.353,.108,.31]]}
  ];
  for(const {c,w,p} of bangs) hairLock(head,c,p.map(v=>point(...v)),w,.104);
  line(head,'#f8acb4',[point(-.286,.329,.452),point(-.220,.359,.503),point(-.150,.377,.531)],.007);
  line(head,'#ffc0c7',[point(-.075,.423,.530),point(-.011,.392,.552),point(.039,.345,.557)],.008);
  oval(head,coral,.279,.454,-.209,.291,.254,.248);
  oval(head,pink,.368,.547,-.136,.206,.17,.195);
  hairLock(head,highlight,[point(.245,.670,-.170),point(.415,.646,-.015),
    point(.497,.544,-.043),point(.467,.410,-.112)],.081,.044);
  fabricRibbon(head,.467,.468,.022,-.39);
  oval(head,'#dd9e94',0,-.102,.427,.035,.033,.025);
  line(head,'#a35268',[point(-.054,-.185,.389),point(0,-.203,.409),point(.055,-.171,.393)],.009);
  head.userData.eyes=blinking;
  return head;
}

function enclosedWalls(parent) {
  const cedar='#885b60',paper='#f6dec0',rose='#c88a8c';
  // A closed ceiling follows the same perimeter as collision and the wall panels.
  const floorplan=new THREE.Shape(enclosure.map(([x,z])=>new THREE.Vector2(x,-z)));
  const lid=new THREE.ShapeGeometry(floorplan);
  lid.rotateX(-Math.PI/2);
  const ceiling=shape(parent,lid,'#b98672',0,ceilingHeight,0,1,1,1);
  ceiling.material=ceiling.material.clone();
  ceiling.material.side=THREE.DoubleSide;
  finish(ceiling,'wood');
  ceiling.castShadow=false;
  for(const x of [-5,-2.52,0,2.52,5]) {
    const rafter=box(parent,cedar,x,ceilingHeight-.15,-.43,.18,.23,9.70);
    rafter.castShadow=false;
  }
  for(const z of [-3.4,.1,3.45]) {
    box(parent,'#9d6c65',0,ceilingHeight-.25,z,12.6,.13,.17).castShadow=false;
  }
  for(const {a,b,door,window} of sideWalls) {
    const group=new THREE.Group();
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    group.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
    group.rotation.y=-Math.atan2(dz,dx);
    parent.add(group);
    const panel=(color,x,y,w,h,z=0,d=.18)=>{
      const mesh=box(group,color,x,y,z,w,h,d);
      mesh.castShadow=false;
      return mesh;
    };
    if(door) {
      for(const x of [-length/2,length/2]) panel(cedar,x,1.41,.15,2.82);
      panel(paper,0,(2.82+ceilingHeight)/2,length,ceilingHeight-2.82);
      panel(cedar,0,2.84,length+.11,.18);
      noren(group,{y:2.70,z:.13,width:length-.16,height:.50,color:'#8f506d',marks:['','桜','']});
    } else if(window) {
      const span=length*.72,center=0,base=1.22,top=3.38;
      panel(paper,0,base/2,length,base);
      panel(paper,0,(top+ceilingHeight)/2,length,ceilingHeight-top);
      const margin=(length-span)/2;
      for(const side of [-1,1]) panel(paper,side*(span+margin)/2,(base+top)/2,margin,top-base);
      const glass=new THREE.Mesh(cube,new THREE.MeshBasicMaterial({
        color:'#ffe6b1',transparent:true,opacity:.32,depthWrite:false
      }));
      glass.position.set(center,(base+top)/2,0);
      glass.scale.set(span,top-base,.028);
      group.add(glass);
      for(const y of [base,1.77,2.31,2.86,top]) panel(cedar,0,y,span+.12,.052,.13,.08);
      for(let i=0;i<=6;i++) panel(cedar,(i/6-.5)*span,(base+top)/2,.054,top-base,.13,.08);
      panel('#b68673',0,base-.042,span+.17,.089,.15,.32);
    } else panel(paper,0,ceilingHeight/2,length,ceilingHeight);
    if(!door) {
      panel(rose,0,.43,length,.76,.11,.055);
      panel(cedar,0,.88,length,.08,.14,.067);
      panel(cedar,0,.10,length,.14,.14,.065);
      for(let i=1;i<length/.47;i++) panel('#e8b3a4',i*.47-length/2,.46,.028,.54,.145,.029);
    }
    panel(cedar,0,ceilingHeight-.09,length,.19,.116,.25);
  }
}

function bakeryCameraWalls() {
  const panels=[
    ...sideWalls,
    ...wall.slice(1).map((p,i)=>({a:[wall[i].x,wall[i].z],b:[p.x,p.z]}))
  ];
  return panels.flatMap(({a,b,door})=>{
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.32));
    return Array.from({length:count+1},(_,i)=>({
      x:(a[0]+(b[0]-a[0])*i/count)*roomScale.x,
      z:(a[1]+(b[1]-a[1])*i/count)*roomScale.z,
      w:.23,d:.23,bottom:door?2.72:0,h:ceilingHeight
    }));
  });
}

function furnishings(room) {
  // A recessed bread hutch behind the mixing table.
  box(room,'#79444a',.03,1.84,-5.26,3.19,3.56,.19);
  for(const x of [-1.53,1.57]) box(room,wood,x,1.8,-4.96,.13,3.6,.69);
  for(const y of [.19,1.39,2.25,3.2,3.57]) {
    box(room,'#a56145',.03,y,-4.97,3.25,.14,.84);
    box(room,'#dd9963',.03,y+.03,-4.53,3.29,.05,.045);
  }
  for(const x of [-.71,.75]) {
    box(room,'#b67450',x,.79,-4.66,1.4,1.09,.1);
    box(room,'#96504a',x,.79,-4.59,1.18,.88,.06);
    box(room,'#c6865c',x,.79,-4.54,1.06,.76,.06);
    oval(room,'#f7c77e',x*.34,.86,-4.44,.066,.066,.07);
  }
  for(const y of [1.46,2.32]) for(let i=0;i<4;i++){
    const x=-1.04+i*.7;
    oval(room,i%2?'#d7803c':'#e6984c',x,y+.185,-4.82,.328,.227,.29);
    for(const d of [-.13,0,.13]){
      const slash=oval(room,'#ffd990',x+d,y+.32-Math.abs(d)*.34,-4.694,.028,.066,.119);
      slash.rotation.set(.56,0,-.23);
    }
  }
  // Sunflowers on the sill.
  const petal=new THREE.SphereGeometry(1,8,6);
  for(const [base,level] of [[-4.89,1.48],[-3.04,1.48]]){
    drum(room,'#5f9590',base,level+.16,-4.73,.175,.34);
    drum(room,'#accabe',base,level+.325,-4.73,.19,.052);
    for(let i=-1;i<=1;i++){
      const x=base+.25*i,y=level+(i===0?1.11:.76)+i*.06;
      line(room,'#577544',[point(base,level+.3,-4.73),point(x,y,-4.61)],.019);
      for(let j=0;j<13;j++) {
        const a=j*Math.PI*2/13;
        shape(room,petal,j%2?'#ffc331':'#ffdf59',x+.132*Math.sin(a),y+.132*Math.cos(a),-4.58,.041,.103,.031).rotation.z=-a;
      }
      oval(room,'#88462c',x,y,-4.54,.096,.096,.049);
      oval(room,'#829844',x+.075,y-.28,-4.6,.065,.136,.048).rotation.z=-.85;
    }
  }
  // Warm light through the lattice, with feathered edges on the boards.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const pen=canvas.getContext('2d');
  pen.filter='blur(5px)';
  pen.fillStyle='#ffde86';
  pen.transform(.82,0,-.24,.94,132,10);
  for(let x=0;x<6;x++) for(let y=0;y<4;y++) pen.fillRect(x*80+10,y*120+10,74,111);
  const light=new THREE.Mesh(new THREE.PlaneGeometry(6.5,4.7),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,opacity:.29,
      depthWrite:false,blending:THREE.AdditiveBlending}));
  light.rotation.x=-Math.PI/2;
  light.position.set(-3.64,.008,-1.21);
  room.add(light);
}

function makeRoom(scene) {
  const architecture=roomGroup(scene);
  curvedBakery(architecture);
  enclosedWalls(architecture);

  for(const x of [-5.77,-2.28,1.44,5.08]) {
    box(architecture,'#855961',x,1.99,-4.96,.14,3.69,.17);
  }
  box(architecture,'#946570',.13,3.63,-4.83,6.5,.17,.19);
  noren(architecture,{x:.03,y:3.51,z:-4.39,width:2.10,height:.50,color:'#8d5479',marks:['','桜','']});
  for(const [x,y,z] of [[-2.80,3.14,-2.19],[2.23,3.30,-2.58]]) {
    line(architecture,'#754b59',[point(x,y+.85,z),point(x,y+.33,z)],.028);
    oval(architecture,'#f6b993',x,y,z,.26,.33,.25);
    for(const offset of [-.18,-.09,0,.09,.18]) {
      const rib=.261*Math.sqrt(1-(offset/.33)**2);
      drum(architecture,'#d89183',x,y+offset,z,rib,.016,rib*.97);
    }
    drum(architecture,'#8b5967',x,y+.30,z,.135,.051);
    drum(architecture,'#8b5967',x,y-.31,z,.119,.051);
  }
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-3.94,2.53,-5.03);
  architecture.add(windowGroup);
  box(windowGroup,darkWood,0,0,0,3.15,2.29,.18);
  const glass=[];
  for (const side of [-1,1]) for (const row of [-1,1]) {
    glass.push(box(windowGroup,'#b2c3d6',side*.74,row*.51,.115,1.39,.92,.08));
  }
  box(windowGroup,wood,0,0,.20,.11,2.1,.10);
  box(windowGroup,wood,0,0,.2,3,.10,.10);
  for(const x of [-1.11,-.39,.39,1.11]) box(windowGroup,'#966b74',x,0,.193,.027,1.96,.024);
  for(const y of [-.53,.53]) box(windowGroup,'#966b74',0,y,.193,2.89,.027,.024);
  box(windowGroup,cream,0,-1.12,.23,3.35,.15,.53);
  const crack = new THREE.Group();
  windowGroup.add(crack);
  for(const [dx,dy] of [[-.62,.42],[.54,.34],[.33,-.37],[-.67,-.48]]) {
    line(crack,'#6e7392',[point(.65,.44,.17),point(.65+dx*.45,.44+dy*.8,.17),point(.65+dx,.44+dy,.17)],.019);
  }
  for(const x of [-5.63,-2.26]) {
    for(let i=0;i<5;i++) box(architecture,i%2?'#e68e9c':'#f4aeb2',x+(i-2)*.125,2.58,-4.76+i%2*.075,.145,2.37,.14);
    box(architecture,cream,x,2.18,-4.658,.68,.10,.16);
  }

  furnishings(architecture);
  for(let i=0;i<5;i++){
    const x=-1+i*.50;
    drum(architecture,['#edd6ab','#e9a4a7','#a7c6b7','#c5abc3','#dfab80'][i],x,3.82,-4.78,.155,.38);
    drum(architecture,cream,x,4.03,-4.78,.164,.074);
  }
  plant(architecture,-5.86,0,-3.5);

  drum(architecture,'#ad7281',0,.010,1.45,2.65,.017,1.39);
  drum(architecture,'#dc98a2',0,.022,1.45,2.50,.013,1.26);
  for(let i=0;i<34;i++) {
    const angle=i*Math.PI*2/34;
    const stitch=box(architecture,'#f4c5bf',Math.cos(angle)*2.32,.032,1.45+Math.sin(angle)*1.07,.11,.008,.036);
    stitch.rotation.y=-angle+.28;
    stitch.castShadow=false;
  }
  const workbench=roomGroup(scene,'bake');
  table(workbench,0,-.65,3.2,1.84,1.25,cream,'#a85f6d');
  const bowl = shape(workbench,bowlShape,'#8bb8ad',-.52,1.54,-.63,.43,.45,.43);
  finish(bowl,'ceramic');
  bowl.material = bowl.material.clone();
  bowl.material.side=THREE.DoubleSide;
  drum(workbench,'#f6daa8',-.52,1.47,-.63,.35,.04);
  box(workbench,'#c38d68',-.13,1.72,-.69,.07,.73,.08).rotation.z=-.62;
  cake(workbench,.96,1.33,-.69);
  for(let i=0;i<3;i++) oval(workbench,'#eab886',.21+i*.13,1.37,-.04,.067,.072,.066);

  const oven = new THREE.Group();
  oven.position.set(3.62+layout.oven.x,0,-3.91+layout.oven.z);
  scene.add(oven);
  box(oven,'#93a99e',0,1.12,0,2.4,2.24,1.5);
  box(oven,'#f4ddc4',0,2.29,0,2.52,.15,1.59);
  box(oven,'#67847e',0,1.10,.756,1.96,1.1,.12);
  const ovenGlass=box(oven,'#4a4357',0,1.09,.827,1.42,.62,.054);
  box(oven,'#eecfa5',0,1.57,.89,1.22,.1,.16);
  for(let i=0;i<3;i++) {
    drum(oven,'#f2ceaa',-.55+i*.55,1.95,.81,.105,.12).rotation.x=Math.PI/2;
  }
  box(oven,'#d79a9b',0,2.70,-.32,.42,.74,.47);
  box(oven,'#edb0ad',0,3.07,-.32,1.55,.24,.89);

  const counter=roomGroup(scene,'sell');
  table(counter,4.28,2.2,2.05,2.03,1.08,cream,wood);
  box(counter,'#bb7884',4.28,.60,2.98,1.94,.91,.23);
  box(counter,'#df9faa',4.28,.61,3.106,1.65,.61,.045);
  cake(counter,4.59,1.17,2.33,'#f3c9ac');
  for(let i=0;i<3;i++) {
    drum(counter,'#f7e0c8',3.68,1.161,1.71+i*.43,.19,.06);
    oval(counter,'#ab675e',3.68,1.23,1.71+i*.43,.13,.052,.136);
  }
  const caseGlass=new THREE.MeshStandardMaterial({
    color:'#d3f2f0',transparent:true,opacity:.15,depthWrite:false
  });
  for(const [x,y,z,w,h,d] of [
    [4.28,1.940,2.20,1.98,.027,1.94],
    [4.28,1.545,3.177,1.98,.78,.032],
    [3.29,1.545,2.20,.028,.78,1.94],
    [5.27,1.545,2.20,.028,.78,1.94]
  ]) {
    const pane=new THREE.Mesh(cube,caseGlass);
    pane.position.set(x,y,z);
    pane.scale.set(w,h,d);
    finish(pane,'glass');
    counter.add(pane);
  }
  for(const x of [3.29,5.27]) for(const z of [1.24,3.177]) {
    box(counter,'#936173',x,1.55,z,.050,.81,.050);
  }
  box(counter,'#a97681',4.28,1.95,3.177,2.03,.050,.050);
  box(counter,'#b47d88',4.28,1.95,1.24,2.03,.050,.050);
  line(counter,'#fff1e6',[point(3.62,1.49,3.20),point(3.78,1.68,3.20),point(3.94,1.86,3.20)],.009);
  const shopSign=roomGroup(scene,'sign');
  box(shopSign,'#af7473',-4.95,.67,3.28,.13,1.35,.17);
  box(shopSign,'#b47875',-4.95,.14,3.28,.70,.13,1.10);
  const sign = new THREE.Group();
  sign.position.set(-4.95,1.10,3.28);
  sign.rotation.z=-.24;
  shopSign.add(sign);
  box(sign,'#854d5c',0,0,0,1.16,.64,.20);
  const signFace=box(sign,'#dfb2a7',0,0,.115,1.02,.51,.07);
  drum(sign,'#b57a68',-.24,.01,.166,.085,.055).rotation.x=Math.PI/2;
  box(sign,'#9a6a65',.12,-.05,.168,.42,.048,.025);
  box(sign,'#9a6a65',.17,.09,.168,.53,.048,.025);

  architecture.traverse(mesh=>{
    if(mesh.geometry===cube) finish(mesh,mesh.material.color.getHexString()==='f6dec0'?'plaster':'wood');
    if(mesh.geometry===cylinder) finish(mesh,mesh.scale.x>2?'cloth':'ceramic');
  });
  for(const group of [workbench,counter,shopSign,oven]) group.traverse(mesh=>{
    if(!mesh.material?.isMeshStandardMaterial || mesh.userData.finish) return;
    if(group===oven) finish(mesh,mesh.geometry===cylinder || mesh.position.z===.89?'brass':'enamel');
    else if(mesh.geometry===cube) finish(mesh,'wood');
    else if(mesh.geometry===cylinder && mesh.scale.y<.1) finish(mesh,'ceramic');
  });
  for(const pane of [...glass,ovenGlass]) finish(pane,'glass');
  return repaired => {
    crack.visible=!repaired.includes('window');
    for(const pane of glass) pane.material.color.set(repaired.includes('window')?'#fff6bd':'#ffdc9e');
    ovenGlass.material.color.set(repaired.includes('oven')?'#ca7660':'#4a4357');
    sign.rotation.z=repaired.includes('sign') ? 0 : -.24;
    signFace.material.color.set(repaired.includes('sign')?'#fbd08b':'#dfb2a7');
  };
}

export async function createWorld(host) {
  const renderer=new THREE.WebGLRenderer({ antialias:true, alpha:false });
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor('#f2d9c2');
  host.append(renderer.domElement);
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog('#f4dcca',15,48);
  const meadow=box(scene,'#b6c293',0,-.50,0,115,.3,115);
  meadow.castShadow=false;
  for(let i=0;i<13;i++) {
    const direction=i*Math.PI*2/13;
    const height=3.6+(i%4)*1.15;
    const hill=oval(scene,i%2?'#9cad94':'#aab8a0',Math.cos(direction)*27,-.85,Math.sin(direction)*27,7.8,height,6.6);
    hill.castShadow=false;
  }
  scene.add(new THREE.HemisphereLight('#fff1ea','#ac799f',2.15));
  const sun=new THREE.DirectionalLight('#fff0d6',2.0);
  sun.position.set(-5,10,4);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:11,bottom:-11,near:1,far:28});
  sun.shadow.normalBias=.028;
  scene.add(sun);
  const camera=new THREE.PerspectiveCamera(58,1,.09,68);
  const bakery=new THREE.Group();
  scene.add(bakery);
  const repair=makeRoom(bakery);
  const windowLight=new THREE.PointLight('#ffca83',15,10,1.65);
  windowLight.position.set(-4.4,3.25,-4.4);
  bakery.add(windowLight);
  const cookieHead=makeCookie(bakery);
  const garden=new THREE.Group();
  bakery.add(garden);
  garden.scale.set(roomScale.x,1,roomScale.z);
  makeGardenBackdrop(garden);
  const village=new THREE.Group();
  scene.add(village);
  const updateVillage=makeVillage(village);
  village.visible=false;
  const cat=await makeOreoRig(scene).catch(error=>{
    console.warn('Using the lightweight cat model.',error);
    return makeCat(scene,{coat:'#fffcf2',bib:'#fff8e9',eyes:'#d6a750',size:1.18,spotted:true});
  });
  const sparkles=new THREE.Group();
  const sparkShape=new THREE.OctahedronGeometry(.095);
  for(let i=0;i<9;i++) shape(sparkles,sparkShape,i%2?'#fff1ba':'#eeb36b',0,0,0,1,1,1);
  scene.add(sparkles);
  const applyFinish=await surfaces(renderer).catch(error=>{
    console.warn('Using untextured surfaces',error);
    return ()=>false;
  });
  celShade(scene,cookieHead.parent,applyFinish);
  batchVillage(village);
  batchVillage(garden);
  const projected=new THREE.Vector3();
  const ray=new THREE.Raycaster();
  const floor=new THREE.Plane(point(0,1,0),0);
  const right=point(1,0,0);
  const cameraAim=point(0,0,0),desired=point(0,0,0),focus=point(0,0,0);
  const cameraRay=new THREE.Ray();
  const obstruction=point(0,0,0);
  let width=1,height=1,area='bakery',yaw=.57,pitch=.36,armClearance=null;
  const boxes=entries=>entries.map(({x,z,w,d,h,bottom=-.12})=>new THREE.Box3(
    point(x-w,bottom,z-d),point(x+w,h,z+d)
  ));
  const bakeryObstacles=boxes([
    ...furniture.map(item=>item.id==='cookie'?{...item,w:.62,d:.54}:item),
    ...bakeryCameraWalls()
  ]);
  const villageCameraBoxes=boxes(villageObstacles);

  function view() {
    camera.aspect=width/height;
    camera.fov=area==='bakery'?(camera.aspect<.8?81:67):(camera.aspect<.8?72:56);
    camera.updateProjectionMatrix();
  }

  function follow(actor) {
    const x=Math.sin(yaw),z=Math.cos(yaw);
    const floor=actor.y-(actor.lift || 0);
    const arm=area==='village'?4.65:5.70;
    right.set(z,0,-x);
    focus.set(actor.x,floor+.92,actor.z);
    cameraAim.set(actor.x-x*1.16,floor+.99,actor.z-z*1.16);
    desired.set(focus.x+x*arm*Math.cos(pitch),focus.y+arm*Math.sin(pitch),focus.z+z*arm*Math.cos(pitch));

    cameraRay.origin.copy(focus);
    cameraRay.direction.copy(desired).sub(focus).normalize();
    let clear=arm;
    if(area==='bakery' && cameraRay.direction.y>0) {
      clear=Math.min(clear,(ceilingHeight-.22-focus.y)/cameraRay.direction.y);
    }
    for(const box of area==='village'?villageCameraBoxes:bakeryObstacles) {
      if(box.containsPoint(focus) || !cameraRay.intersectBox(box,obstruction)) continue;
      const hit=obstruction.distanceTo(focus);
      if(hit<clear) clear=Math.max(.75,hit-.25);
    }
    armClearance=armClearance===null || clear<armClearance ? clear : THREE.MathUtils.lerp(armClearance,clear,.18);
    camera.position.copy(focus).addScaledVector(cameraRay.direction,armClearance);
    camera.lookAt(cameraAim);
    camera.updateMatrixWorld();
  }

  function resize() {
    width=host.clientWidth || 1;
    height=host.clientHeight || 1;
    view();
    renderer.setSize(width,height);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    ready:repair,
    right,
    reveal(progress) {
      yaw=.57-.5*(1-progress)**3;
      pitch=.36-.19*(1-progress)**3;
      armClearance=null;
    },
    bearing(actor,station) { return Math.atan2(station.x-actor.x,actor.z-station.z)+yaw; },
    look(dx,dy) {
      yaw-=dx*.008;
      pitch=THREE.MathUtils.clamp(pitch+dy*.005,.13,.82);
      right.set(Math.cos(yaw),0,-Math.sin(yaw));
    },
    setArea(next,actor) {
      area=next;
      yaw=next==='bakery'?.78:-1.39;
      pitch=next==='bakery'?.36:.40;
      armClearance=null;
      bakery.visible=next==='bakery';
      village.visible=!bakery.visible;
      const sky=bakery.visible?'#f4dcca':'#ebdfd5';
      renderer.setClearColor(sky);
      scene.fog.color.set(sky);
      const extent=bakery.visible?12:16;
      Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
      sun.shadow.camera.updateProjectionMatrix();
      cat.root.traverse(mesh=>{ if(mesh.isSkinnedMesh && mesh.material!==outlines) mesh.castShadow=bakery.visible; });
      renderer.shadowMap.autoUpdate=bakery.visible;
      renderer.shadowMap.needsUpdate=true;
      view();
      follow(actor);
    },
    groundAt(clientX,clientY) {
      const rect=host.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(
        2*(clientX-rect.left)/width-1,1-2*(clientY-rect.top)/height
      ),camera);
      return ray.ray.intersectPlane(floor,point(0,0,0));
    },
    project(x,y,z) {
      projected.set(x,y,z).project(camera);
      if(projected.z< -1 || projected.z>1) return [-999,-999];
      return [((projected.x+1)/2)*width, ((1-projected.y)/2)*height];
    },
    render(actor,time,reduced,magic) {
      follow(actor);
      cat.pose(actor,time,actor.moving,reduced);
      if(area==='village') updateVillage(time,reduced);
      cookieHead.rotation.z=reduced ? 0 : .035*Math.sin(time*1.4);
      const blink=reduced?0:Math.max(0,1-Math.abs(time%5.7-4.65)/.12);
      for(const eye of cookieHead.userData.eyes) eye.scale.y=1-.93*blink;
      sparkles.visible=magic;
      sparkles.position.set(actor.x,1.25,actor.z);
      for(const [i,spark] of sparkles.children.entries()) {
        const angle=i*2.399+(reduced ? 0 : time*2);
        spark.position.set(Math.cos(angle)*.78,.30+Math.sin(angle*2+i)*.30,Math.sin(angle)*.78);
        spark.rotation.y=angle;
      }
      renderer.render(scene,camera);
    }
  };
}
