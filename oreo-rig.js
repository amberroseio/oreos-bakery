import * as THREE from './vendor/three.module.min.js';
import { readModel } from './model-file.js';

const stride={Walk:.78125,Trot:1.4737,Run:2.7273};
const url=name=>new URL('./models/'+name,import.meta.url);
async function read(name) {
  const reply=await fetch(url(name));
  if(!reply.ok) throw new Error(name+' could not load');
  return readModel(await reply.arrayBuffer());
}

function geometryFor(part) {
  const geometry=new THREE.BufferGeometry();
  const position=new Float32Array(part.corners*3);
  const scale=part.scale/32767;
  for(let i=0;i<part.corners;i++) for(let axis=0;axis<3;axis++) {
    position[i*3+axis]=part.position[i*4+axis]*scale;
  }
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(part.normal,4),3,0,true));
  geometry.setAttribute('uv',new THREE.BufferAttribute(part.uv,2,true));
  geometry.setAttribute('skinIndex',new THREE.BufferAttribute(part.bones,4));
  geometry.setAttribute('skinWeight',new THREE.BufferAttribute(part.weights,4,true));
  geometry.setIndex(new THREE.BufferAttribute(part.index,1));
  return geometry;
}

function contactShadow() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const pen=canvas.getContext('2d');
  const shade=pen.createRadialGradient(32,32,2,32,32,31);
  shade.addColorStop(0,'#3d274465');
  shade.addColorStop(.55,'#3d274438');
  shade.addColorStop(1,'#3d274400');
  pen.fillStyle=shade;
  pen.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.8,1.62).rotateX(-Math.PI/2),material);
  return mesh;
}

export async function makeOreoRig(scene) {
  const [model,motion,map]=await Promise.all([
    read('oreo.bin'),read('cat_moves.bin'),new THREE.TextureLoader().loadAsync(url('oreo.jpg').href)
  ]);
  map.colorSpace=THREE.SRGBColorSpace;
  map.flipY=false;
  map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({color:'#fff4ed',map,roughness:.88,side:THREE.DoubleSide});
  const mesh=new THREE.SkinnedMesh(geometryFor(model.parts[0]),material);
  mesh.userData.noOutline=true;
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  const root=new THREE.Group();
  const scale=1.33;
  root.scale.setScalar(scale);
  const shadow=contactShadow();
  root.add(mesh,shadow);
  scene.add(root);
  const bones=model.bones.map(bone=>Object.assign(new THREE.Bone(),{name:bone.name}));
  const rest=new THREE.Vector3();
  for(const [i,bone] of model.bones.entries()) {
    bones[i].position.fromArray(bone.at);
    if(bone.up>=0) bones[i].position.sub(rest.fromArray(model.bones[bone.up].at));
    (bone.up<0?mesh:bones[bone.up]).add(bones[i]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));

  const clips=Object.fromEntries(motion.clips.map(clip=>[clip.name,clip]));
  const channels=motion.count*4+motion.movers.length*3;
  const turn=new THREE.Quaternion(),nextTurn=new THREE.Quaternion();
  const position=new THREE.Vector3();
  let last=null,lastSteps=0,phase=0,pace=0,idle=0,active='Stand',lastFacing=0;

  function poseClip(name,progress,blend,once=false) {
    const clip=clips[name];
    const t=once?THREE.MathUtils.clamp(progress,0,.9999):progress-Math.floor(progress);
    const frame=t*(clip.frames-1);
    const left=Math.floor(frame),mix=frame-left;
    let a=clip.first+left*channels,b=a+channels;
    for(const bone of bones) {
      turn.fromArray(motion.keys,a).normalize();
      nextTurn.fromArray(motion.keys,b).normalize();
      bone.quaternion.slerp(turn.slerp(nextTurn,mix),blend);
      a+=4;
      b+=4;
    }
    for(const index of motion.movers) {
      position.set(
        THREE.MathUtils.lerp(motion.keys[a],motion.keys[b],mix),
        THREE.MathUtils.lerp(motion.keys[a+1],motion.keys[b+1],mix),
        THREE.MathUtils.lerp(motion.keys[a+2],motion.keys[b+2],mix)
      ).divideScalar(16384);
      bones[index].position.lerp(position,blend);
      a+=3;
      b+=3;
    }
  }
  return {
    root,
    pose(actor,time,moving,reduced) {
      root.position.set(actor.x,actor.y,actor.z);
      root.rotation.y=actor.facing;
      shadow.position.y=.027-(actor.lift || 0)/scale;
      const dt=last===null?0:Math.min(.10,Math.max(0,time-last));
      const traveled=Math.max(0,actor.steps-lastSteps);
      lastSteps=actor.steps;
      last=time;
      pace=THREE.MathUtils.lerp(pace,dt>0?traveled/dt:0,1-Math.exp(-dt*6));
      idle=moving||actor.hop?0:idle+dt;
      const gait=pace>4.08?'Run':pace>3.05?'Trot':'Walk';
      if(moving) phase+=traveled/(stride[gait]*scale);
      else phase+=dt*.9;
      const hop=actor.hop;
      let name='Stand',frame=time/clips.Stand.seconds,once=false;
      if(hop) {
        if(hop.air>0 && hop.air<1) { name='Jump'; frame=hop.air; once=true; }
        else if(hop.air>=1) { name='Land'; frame=(hop.progress-.78)/.22; once=true; }
        else { name=hop.gather>.21?'Crouch':'Stand'; frame=0; }
      } else if(moving) { name=gait; frame=phase; }
      else if(idle>4 && !reduced) { name='Sit'; frame=time/clips.Sit.seconds; }
      const smoothing=name==='Jump'||name==='Land'?32:name==='Crouch'?15:17;
      const blend=dt===0?1:1-Math.exp(-dt*(active===name?smoothing*1.45:smoothing));
      poseClip(name,frame,blend,once);
      if(!reduced) {
        const turnRate=dt>0?Math.atan2(Math.sin(actor.facing-lastFacing),Math.cos(actor.facing-lastFacing))/dt:0;
        bones[3].rotateY(THREE.MathUtils.clamp(turnRate*.046,-.27,.27)*blend);
      }
      active=name;
      lastFacing=actor.facing;
    }
  };
}
