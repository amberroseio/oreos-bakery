import * as THREE from './vendor/three.module.min.js';

function clothTexture(color,label,part) {
  const canvas=document.createElement('canvas');
  canvas.width=192;
  canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color;
  ctx.fillRect(0,0,192,256);
  ctx.strokeStyle='#fff1d64a';
  ctx.lineWidth=2;
  ctx.strokeRect(8,8,176,236);
  ctx.fillStyle='#fff1d6';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  if(label) {
    ctx.font='700 96px "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif';
    ctx.fillText(label,96,125);
  } else {
    for(let i=0;i<5;i++) {
      const angle=i*Math.PI*2/5;
      ctx.beginPath();
      ctx.ellipse(96+Math.sin(angle)*25,125-Math.cos(angle)*25,19,24,angle,0,Math.PI*2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(96,125,13,0,Math.PI*2);
    ctx.fill();
  }
  ctx.strokeStyle='#ffefcf73';
  for(let i=0;i<3;i++) {
    ctx.beginPath();
    ctx.moveTo(14,204+i*6);
    ctx.quadraticCurveTo(94+part*6,197+i*6,178,204+i*6);
    ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function noren(parent,{x=0,y,z,width,height,color,marks}) {
  const group=new THREE.Group();
  group.position.set(x,y,z);
  parent.add(group);
  const rail=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,width,16),
    new THREE.MeshStandardMaterial({color:'#614454',roughness:.87}));
  rail.rotation.z=Math.PI/2;
  rail.position.y=.025;
  group.add(rail);
  const panelWidth=width/marks.length;
  for(const [index,mark] of marks.entries()) {
    const fabric=new THREE.PlaneGeometry(panelWidth*.94,height,12,8);
    const positions=fabric.attributes.position;
    for(let i=0;i<positions.count;i++) {
      const px=positions.getX(i),py=positions.getY(i);
      positions.setZ(i,Math.sin((px/panelWidth)*Math.PI*3)*.034*(.55-py/height));
    }
    fabric.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({
      color:'#fff3e9',map:clothTexture(color,mark,index),side:THREE.DoubleSide,roughness:1
    });
    const panel=new THREE.Mesh(fabric,material);
    panel.position.set((index+.5)*panelWidth-width/2,-height/2,0.021);
    panel.userData.finish='cloth';
    panel.receiveShadow=true;
    group.add(panel);
  }
  return group;
}
