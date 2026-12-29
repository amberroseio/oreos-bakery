import * as THREE from './vendor/three.module.min.js';

// Tile in the Lila & Tiger generator, repeats/metre, relief, roughness, metalness.
const finishes={
  wood:[2,.69,.46,.51,0], stone:[3,.63,.54,.83,0], plaster:[4,.62,.12,.89,0],
  ceramic:[5,1.6,.18,.24,0], bark:[6,1,.74,.88,0], cloth:[7,2.8,.54,.91,0],
  enamel:[12,1.2,.25,.31,.22], brass:[9,2,.16,.31,.72], glass:[10,.6,.09,.15,0],
  meadow:[11,.72,.38,.9,0], slate:[3,1.35,.36,.56,0], water:[10,.82,.48,.17,0]
};

export function finish(mesh,kind) {
  mesh.userData.finish=kind;
  return mesh;
}

// Preserve the printed artwork on the first UV set. Run the second set along the longest edge.
function unwrap(mesh,scale) {
  const g=mesh.geometry=mesh.geometry.clone();
  const {position:p,normal:n,uv}=g.attributes;
  const coords=new Float32Array(p.count*2);
  const size=mesh.scale.toArray();
  const along=size.indexOf(Math.max(...size));
  for(let i=0;i<p.count;i++){
    let u,v;
    if(g.type==='TubeGeometry'){
      u=uv.getY(i)*g.parameters.radius*6.28;
      v=uv.getX(i)*g.parameters.path.getLength();
    } else if(g.type==='CylinderGeometry' || g.type==='PlaneGeometry' || g.type==='IcosahedronGeometry'){
      u=uv.getX(i)*size[0]*(g.type==='PlaneGeometry'?1:3);
      v=uv.getY(i)*Math.max(size[1],size[2]);
    } else {
      const a=[p.getX(i)*size[0],p.getY(i)*size[1],p.getZ(i)*size[2]];
      const normal=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))];
      const axis=normal.indexOf(Math.max(...normal));
      const grain=axis===along?(axis+1)%3:along;
      u=a[3-axis-grain];
      v=a[grain];
    }
    coords[i*2]=u*scale+mesh.position.x*.38;
    coords[i*2+1]=v*scale+mesh.position.z*.73;
  }
  g.setAttribute('uv1',new THREE.BufferAttribute(coords,2));
}

export async function surfaces(renderer) {
  const loader=new THREE.ImageLoader();
  const maps=await Promise.all(['n','c'].map(key=>loader.loadAsync(new URL('./textures/matter_'+key+'.jpg',import.meta.url).href)));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const tiles=new Map(),materials=new Map();
  function tile(index) {
    if(!tiles.has(index)) tiles.set(index,maps.map(image=>{
      ctx.drawImage(image,(index%4)*256,Math.floor(index/4)*256,256,256,0,0,256,256);
      const texture=new THREE.DataTexture(new Uint8Array(ctx.getImageData(0,0,256,256).data.buffer),256,256);
      texture.channel=1;
      texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
      texture.generateMipmaps=true;
      texture.magFilter=THREE.LinearFilter;
      texture.minFilter=THREE.LinearMipmapLinearFilter;
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate=true;
      return texture;
    }));
    return tiles.get(index);
  }
  return mesh=>{
    const kind=mesh.userData.finish;
    if(!kind) return false;
    const [index,scale,bump,roughness,metalness]=finishes[kind];
    const key=kind+mesh.material.uuid;
    if(!materials.has(key)){
      const [normalMap,roughnessMap]=tile(index);
      const mat=mesh.material.clone();
      mat.name=kind;
      Object.assign(mat,{normalMap,roughnessMap,roughness,metalness});
      mat.normalScale.setScalar(bump);
      // The atlas holds tone in red, roughness variation in green, both centred at half.
      const strength={plaster:.58,wood:1.28,glass:.19,meadow:.92}[kind]??1.55;
      mat.onBeforeCompile=shader=>{
        shader.uniforms.grainStrength={value:strength};
        shader.fragmentShader='uniform float grainStrength;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          vec2 grain = texture2D(roughnessMap, vRoughnessMapUv).rg - 0.5;
          diffuseColor.rgb *= 1.0 + grain.r * grainStrength;
          float roughnessFactor = clamp(roughness + grain.g * 0.48, 0.09, 1.0);
        `);
      };
      materials.set(key,mat);
    }
    mesh.material=materials.get(key);
    unwrap(mesh,scale);
    return true;
  };
}
