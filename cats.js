import * as THREE from './vendor/three.module.min.js';
import { catSurface, headPivot, joints } from './cat-mesh.js?v=cat';
import { noise } from './noise.js';
import { sampleStep } from './cat-motion.js';

const sphere = new THREE.SphereGeometry(1, 28, 20);
const materials = new Map();
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

export function shape(group, geometry, color, x, y, z, sx, sy, sz) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .91 }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function furTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#828282';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4100; i++) {
    const x = noise(i, 2) * 256, y = noise(i, 5) * 256;
    ctx.strokeStyle = i % 2 ? '#c6c6c65e' : '#45454563';
    ctx.lineWidth = .46 + noise(i, 8) * .56;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 1.2, y + 2.2, x + .4, y + 3 + noise(i, 7) * 9);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const bumpMap = furTexture();
const coatMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .81, bumpMap, bumpScale: .025 });
const fineFuzz = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .40 });
const eyeBlack = new THREE.MeshStandardMaterial({ color: '#292125', roughness: .28 });
const darkPupil = new THREE.MeshStandardMaterial({ color: '#08090d', roughness: .135 });
const brightGlint = new THREE.MeshBasicMaterial({ color: '#eeeeed' });

function paint(geometry, coloring) {
  const positions = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    coloring(color, x, y, z);
    color.multiplyScalar(.94 + noise(x * 34 + y * 11, z * 36 - y * 14) * .11);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function shell(parent, geometry, coloring) {
  const mesh = new THREE.Mesh(paint(geometry, coloring), coatMaterial);
  parent.add(mesh);
  return mesh;
}

function ball(parent, x, y, z, sx, sy, sz, coloring, deformation) {
  const geometry = sphere.clone();
  const poses = geometry.attributes.position;
  for (let i = 0; i < poses.count; i++) {
    let px = x + poses.getX(i) * sx;
    let py = y + poses.getY(i) * sy;
    let pz = z + poses.getZ(i) * sz;
    if (deformation) [px, py, pz] = deformation(px, py, pz);
    poses.setXYZ(i, px, py, pz);
  }
  return shell(parent, geometry, coloring);
}

function earGeometry(side) {
  const outline = new THREE.Shape();
  outline.moveTo(-.112, 0);
  outline.quadraticCurveTo(-.104,.099,-.047,.184);
  outline.quadraticCurveTo(-.016,.245,.025,.251);
  outline.quadraticCurveTo(.050,.244,.076,.175);
  outline.quadraticCurveTo(.110,.090,.121,.004);
  outline.closePath();
  const mesh = new THREE.ExtrudeGeometry(outline, { depth: .016, bevelThickness: .035, bevelSize: .021, bevelSegments: 3, steps: 1, curveSegments: 12 });
  if (side < 0) mesh.rotateY(Math.PI);
  return mesh;
}

function glossy(group, x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  group.add(mesh);
  return mesh;
}

function catEye(head, side, color, kitten) {
  const eye = new THREE.Group();
  eye.position.set(side * .149, .038, -.194);
  eye.rotation.y = -side * .35;
  eye.rotation.z = side * .20;
  const size = kitten ? 1.20 : 1;
  eye.scale.setScalar(size);
  head.add(eye);
  glossy(eye, 0, 0, .001, .073, .058, .028, eyeBlack);
  const irisColor = new THREE.Color(color);
  const iris = shell(eye, sphere.clone().scale(.053, .049, .021).translate(0, 0, -.017), (tint, x, y, z) => {
    const angle = Math.atan2(y, x), radius = Math.hypot(x, y);
    const filament = .86 + .25 * Math.sin(angle * 31 + radius * 145) + .12 * Math.cos(angle * 54);
    tint.copy(irisColor).multiplyScalar(filament * (radius > .039 ? .73 : 1.16));
  });
  iris.material = iris.material.clone();
  iris.material.bumpMap = null;
  iris.material.roughness = .29;
  glossy(eye, 0, -.001, -.044, kitten ? .025 : .013, .040, .0065, darkPupil);
  glossy(eye,-.019,.023,-.048,.013,.012,.005,brightGlint);
  glossy(eye,.020,-.016,-.046,.006,.005,.003,brightGlint);
  return eye;
}

function makeSantaHat(head, color) {
  const hat = new THREE.Group();
  hat.position.set(.015, .260, .056);
  hat.rotation.z = -.23;
  head.add(hat);
  const cap = new THREE.LatheGeometry([
    new THREE.Vector2(.246, .035), new THREE.Vector2(.258, .076), new THREE.Vector2(.24, .142),
    new THREE.Vector2(.184, .233), new THREE.Vector2(.127, .328), new THREE.Vector2(.069, .412), new THREE.Vector2(.003, .479)
  ], 36);
  const vertices = cap.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const h = vertices.getY(i);
    vertices.setXYZ(i, vertices.getX(i) + h ** 2 * 1.18, h - h ** 3 * .87, vertices.getZ(i) * .79 + h ** 2 * .5);
  }
  shell(hat, cap, (tint, x, y, z) => tint.set('#a5223e').multiplyScalar(.84 + .22 * Math.sin(z * 26 + x * 8)));
  const cuff = new THREE.TorusGeometry(.217, .050, 14, 40).rotateX(Math.PI / 2).scale(1.11, 1, .86).translate(0, .054, 0);
  shell(hat, cuff, tint => tint.copy(color));
  ball(hat, .291, .366, .111, .080, .077, .079, tint => tint.copy(color));
}

function whiskers(head, color) {
  const vertices = [], colors = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = side * (.052 + i % 3 * .017), y = -.099 - Math.floor(i / 3) * .022;
      const root = vector(x, y, -.241 + Math.abs(x) * .12);
      const tip = vector(side * (.27 + noise(i, 3) * .12), y + (i - 4) * .010, -.25 + noise(i, 1) * .085);
      const middle = root.clone().lerp(tip, .55);
      middle.y += .022;
      const line = new THREE.QuadraticBezierCurve3(root, middle, tip).getPoints(6);
      for (let j = 1; j < line.length; j++) {
        vertices.push(...line[j - 1].toArray(), ...line[j].toArray());
        for (const light of [1 - j * .075, 1 - j * .096]) colors.push(color.r * light, color.g * light, color.b * light);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  head.add(new THREE.LineSegments(geo, fineFuzz));
}

function pawSolver() {
  const target=new THREE.Vector3(),axis=new THREE.Vector3(),bend=new THREE.Vector3();
  const elbow=new THREE.Vector3(),segment=new THREE.Vector3(),xAxis=new THREE.Vector3(1,0,0);
  const inverse=new THREE.Quaternion(),level=new THREE.Quaternion();
  return (leg,spine,body,travel,lift,flex)=>{
    const {hip,knee,paw,rest,upper,lower,upperLength,lowerLength,hind}=leg;
    target.copy(rest);
    target.y+=lift-body.position.y/body.scale.y;
    target.z+=travel;
    inverse.copy(spine.quaternion).invert();
    target.sub(spine.position).applyQuaternion(inverse).sub(hip.position);
    const distance=THREE.MathUtils.clamp(target.length(),.12,upperLength+lowerLength-.001);
    axis.copy(target).normalize();
    bend.set(0,0,hind?-1:1).addScaledVector(axis,-axis.z*(hind?-1:1)).normalize();
    const projection=(upperLength**2-lowerLength**2+distance**2)/(2*distance);
    const height=Math.sqrt(Math.max(0,upperLength**2-projection**2));
    elbow.copy(axis).multiplyScalar(projection).addScaledVector(bend,height);
    segment.copy(elbow).normalize();
    hip.quaternion.setFromUnitVectors(upper,segment);
    inverse.copy(hip.quaternion).invert();
    segment.copy(axis).multiplyScalar(distance).sub(elbow).applyQuaternion(inverse).normalize();
    knee.quaternion.setFromUnitVectors(lower,segment);
    level.setFromAxisAngle(xAxis,flex);
    paw.quaternion.copy(spine.quaternion).multiply(hip.quaternion).multiply(knee.quaternion).invert().multiply(level);
  };
}

export function makeCat(scene, { coat, bib, stripe, size = 1, tuxedo = false, santa = false, eyes = '#b9a66b', spotted = false }) {
  const root = new THREE.Group(), body = new THREE.Group();
  const main = new THREE.Color(coat), light = new THREE.Color(bib);
  const markings = new THREE.Color(stripe || coat);
  const kitten = size < .9 || spotted;
  const ink = new THREE.Color('#2d2533');
  const spots = [[.17, .69, .16, .084], [-.14, .73, .33, .070], [.11, .73, .42, .068], [-.17, .64, -.05, .057]];
  root.add(body);
  if(spotted) body.scale.y=.89;
  root.scale.setScalar(size * 1.12);
  scene.add(root);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.54, 29).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#192233', opacity: .23, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  shadow.scale.set(.59, 1, 1.48);
  shadow.position.y = .023;
  root.add(shadow);

  const tailBase = new THREE.Group();
  tailBase.position.set(0, .63, .64);
  body.add(tailBase);
  const tailCurve = new THREE.CatmullRomCurve3([
    vector(0, 0, 0), vector(0,.15,.18), vector(.044,.37,.36),
    vector(.13,.60,.35), vector(.24,.70,.23), vector(.33,.67,.13)
  ]);
  const tail = new THREE.TubeGeometry(tailCurve, 29, spotted?.088:.060, 12);
  const tailPoints = tail.attributes.position;
  for (let i = 0; i < tailPoints.count; i++) {
    const t = Math.floor(i / 13) / 29;
    const center = tailCurve.getPointAt(t);
    const scale = 1.12 - t * .40 - Math.max(0, t - .89) * 3.6;
    const p = vector(tailPoints.getX(i), tailPoints.getY(i), tailPoints.getZ(i)).lerp(center, 1 - scale);
    tailPoints.setXYZ(i, p.x, p.y, p.z);
  }
  shell(tailBase, tail, (color, x, y, z) => color.copy(main).lerp(markings,
    stripe ? THREE.MathUtils.smoothstep(Math.sin(y * 37 + z * 14), -.06, .79) * .95 : 0));

  const mesh = new THREE.SkinnedMesh(paint(catSurface(), (color, x, y, z) => {
    const cheek = Math.abs(x);
    const face = THREE.MathUtils.smoothstep(-z, .47, .66);
    const stripeWave = Math.sin(z * 32 + cheek * 15 - y * 11 + Math.sin(y * 14 + z * 4) * .88);
    color.copy(main).lerp(markings, stripe ? THREE.MathUtils.smoothstep(stripeWave, -.02, .79) * .89 : 0);
    if (tuxedo) {
      const feet = 1 - THREE.MathUtils.smoothstep(y + noise(x * 98, z * 73) * .032, .087, .168);
      const chest = THREE.MathUtils.smoothstep(-z - cheek * .69 - Math.max(0, y - .76) * .49, .393, .48);
      const bibEdge = chest * THREE.MathUtils.smoothstep(y, .37, .49) * (1 - THREE.MathUtils.smoothstep(-z, .64, .724));
      const muzzle = face * (1 - THREE.MathUtils.smoothstep(y + cheek * .24, .787, .851));
      const blaze = face * (1 - THREE.MathUtils.smoothstep(cheek + Math.max(0, y - .86) * .37, .028, .057));
      color.lerp(light, Math.max(feet, bibEdge, muzzle, blaze));
    } else {
      const belly = (1 - THREE.MathUtils.smoothstep(y, .40, .56)) * (1 - THREE.MathUtils.smoothstep(cheek, .135, .21));
      const chin = face * (1 - THREE.MathUtils.smoothstep(y + cheek * .27, .766, .808));
      color.lerp(light, Math.max(belly * .60, chin * .91));
    }
    if (spotted) {
      for (const [px, py, pz, radius] of spots) {
        const distance = Math.hypot(x - px, y - py, (z - pz) * .86);
        color.lerp(ink, 1 - THREE.MathUtils.smoothstep(distance, radius * .78, radius));
      }
    }
  }), coatMaterial);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  body.add(mesh);
  const spine = new THREE.Bone();
  const head = new THREE.Bone();
  head.position.set(...headPivot);
  spine.add(head);
  mesh.add(spine);
  const skeleton = [spine, head];
  const legs = joints.map(j => {
    const hip = new THREE.Bone(), knee = new THREE.Bone(), paw = new THREE.Bone();
    hip.position.set(j.x, j.y, j.z);
    knee.position.set(0, j.kneeY, j.kneeZ);
    paw.position.set(0, j.pawY, j.pawZ);
    spine.add(hip);
    hip.add(knee);
    knee.add(paw);
    skeleton.push(hip, knee, paw);
    return {
      hip,knee,paw,hind:j.hind,
      rest:hip.position.clone().add(knee.position).add(paw.position),
      upper:knee.position.clone().normalize(),lower:paw.position.clone().normalize(),
      upperLength:knee.position.length(),lowerLength:paw.position.length(),
      offset:(j.x>0?.5:0)+(j.hind?0:.25)
    };
  });
  mesh.bind(new THREE.Skeleton(skeleton));
  if(spotted) head.scale.set(1.15,1.23,1.04);
  else if (kitten) head.scale.setScalar(1.10);
  const eyesToBlink=[];

  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * .167, .165, .018);
    ear.rotation.z = -side * .28;
    ear.rotation.x = -.27;
    ear.rotation.y = side * .15;
    head.add(ear);
    const tip = (color, y) => {
      if (spotted && side === -1) color.lerp(ink, THREE.MathUtils.smoothstep(y,.166,.224));
    };
    shell(ear, earGeometry(side), (color, x, y) => {
      color.copy(main).lerp(markings, stripe ? .33 : 0);
      tip(color, y);
    });
    const inner = earGeometry(side).scale(.60, .77, .30).translate(0, .036, -.038);
    shell(ear, inner, (color, x, y, z) => {
      color.set(spotted?'#dd9398':tuxedo?'#7f6166':'#a17b70');
      color.lerp(light, Math.max(0, (.14 - y) * 1.6));
      tip(color, y);
    });
    eyesToBlink.push(catEye(head, side, eyes, kitten));
  }
  const nose = ball(head,0,-.062,-.278,.030,.018,.012,
    color=>color.set(spotted?'#d58187':'#795654'),(x,y,z)=>[x*(1+(y+.064)*10),y,z]);
  nose.material=nose.material.clone();
  nose.material.roughness=.44;
  if(spotted) {
    for(const side of [-1,1]) {
      const tuft=new THREE.Shape();
      tuft.moveTo(side*.175,-.085);
      tuft.quadraticCurveTo(side*.224,-.104,side*.258,-.144);
      tuft.quadraticCurveTo(side*.232,-.147,side*.216,-.140);
      tuft.quadraticCurveTo(side*.240,-.162,side*.236,-.181);
      tuft.quadraticCurveTo(side*.193,-.166,side*.170,-.142);
      const fluff=new THREE.ExtrudeGeometry(tuft,{
        depth:.043,bevelEnabled:true,bevelSize:.015,bevelThickness:.014,bevelSegments:2
      });
      shape(head,fluff,'#fff3e2',0,0,-.152,1,1,1);
      const smile=new THREE.QuadraticBezierCurve3(vector(0,-.079,-.280),vector(side*.025,-.119,-.282),vector(side*.066,-.104,-.276));
      const curve=new THREE.TubeGeometry(smile,10,.0045,5);
      shape(head,curve,'#87535f',0,0,0,1,1,1);
    }
  }
  whiskers(head, new THREE.Color(tuxedo ? '#dedde0' : '#ded0bc'));
  if (santa) makeSantaHat(head, light);

  const solvePaw=pawSolver();
  const spinePivot=vector(0,.60,.06);
  let walkBlend=0,previousTime=0;

  return {
    root,
    pose(actor,time,moving,reduced) {
      root.position.set(actor.x,actor.y,actor.z);
      shadow.position.y=.023-(actor.lift || 0)/root.scale.y;
      root.rotation.y=actor.facing;
      const dt=Math.min(.10,Math.max(0,time-previousTime));
      previousTime=time;
      const blink=reduced?0:Math.max(0,1-Math.abs(time%5.4-4.92)/.115);
      for(const eye of eyesToBlink) eye.scale.y=(kitten?1.20:1)*(1-.91*blink);

      const hop=actor.hop;
      const stride=.85;
      const cycle=(actor.steps || 0)/stride;
      walkBlend=THREE.MathUtils.lerp(walkBlend,moving && !hop?1:0,1-Math.exp(-dt*17));
      const beat=cycle*Math.PI*2;
      const gather=hop?.gather || 0,flight=hop?.flight || 0,land=hop?.land || 0;
      const balance=reduced?.55:1;
      body.position.y=-.062*walkBlend+.010*Math.cos(beat*2)*walkBlend
        +(-.117*gather+.018*flight-.070*land)*balance;
      spine.rotation.set(((-.05*gather+(.11-.23*(hop?.air || 0))*flight-.10*land)+
        .011*Math.sin(beat*2)*walkBlend)*balance,0,.026*Math.sin(beat)*walkBlend*balance);
      spine.position.copy(spinePivot).applyQuaternion(spine.quaternion).negate().add(spinePivot);
      for(const leg of legs) {
        const step=sampleStep(cycle,leg.offset,stride,root.scale.x,leg.hind);
        const travel=hop?((leg.hind?.065:-.095)*flight-(leg.hind?.018:.048)*land):step.travel*walkBlend;
        const lift=hop?flight*(leg.hind?.17:.112):step.lift*walkBlend*balance;
        const flex=hop?flight*(leg.hind?-.38:.35):step.flex*walkBlend;
        solvePaw(leg,spine,body,travel,lift,flex);
      }
      tailBase.rotation.y=.25+Math.sin(time*1.45+beat*.22)*(.12+.15*walkBlend)*balance;
      tailBase.rotation.z=(.11*Math.sin(time*1.55)+.13*Math.sin(beat-.62)*walkBlend)*balance;
      tailBase.rotation.x=(.05+.13*walkBlend+.28*flight+.10*land)*balance;
      head.rotation.x=actor.sniff?.35:(Math.sin(time*1.68)*.021-.053*gather+.09*flight+.075*land)*balance;
      head.rotation.y=(.055*Math.sin(time*1.04)*(1-walkBlend)+.025*Math.sin(beat)*walkBlend)*balance;
    }
  };
}
