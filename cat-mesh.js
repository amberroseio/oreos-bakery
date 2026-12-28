import * as THREE from './vendor/three.module.min.js';

export const headPivot = [0, .866, -.473];
export const joints = [-1, 1].flatMap(sign => [false, true].map(hind => ({
  x: sign * (hind ? .160 : .149), z: hind ? .397 : -.329, y: hind ? .557 : .531,
  kneeY: hind ? -.237 : -.225, kneeZ: hind ? -.107 : .008,
  pawY: hind ? -.270 : -.265, pawZ: hind ? .081 : -.017, hind
})));

const parts = [];
function ellipsoid(bone, x, y, z, sx, sy, sz, slope = 0) {
  parts.push({ bone, x, y, z, sx, sy, sz, slope });
}

ellipsoid(0, 0, .58, -.14, .222, .226, .427, -.052);
ellipsoid(0, 0, .593, .174, .199, .178, .372, .061);
ellipsoid(0, 0, .576, .409, .217, .199, .247, .03);
ellipsoid(0, 0, .620, -.315, .187, .257, .242, -.29);
ellipsoid(1, 0, .755, -.449, .189, .198, .171, -.14);
ellipsoid(1, 0, .884, -.512, .253, .217, .212, -.022);
ellipsoid(1, 0, .800, -.581, .230, .134, .139);
ellipsoid(1, -.085, .783, -.625, .125, .084, .089);
ellipsoid(1, .085, .783, -.625, .125, .084, .089);
ellipsoid(1, 0, .742, -.644, .145, .066, .083);
ellipsoid(0, 0, .615, .606, .096, .102, .095);

for (const [i, j] of joints.entries()) {
  const index = 2 + i * 3;
  const kneeY = j.y + j.kneeY, kneeZ = j.z + j.kneeZ;
  const pawY = kneeY + j.pawY, pawZ = kneeZ + j.pawZ;
  ellipsoid(index, j.x, j.y - .063, j.z - (j.hind ? .052 : .009), j.hind ? .102 : .078,
    j.hind ? .158 : .138, j.hind ? .124 : .089, j.hind ? .20 : -.04);
  ellipsoid(index, j.x, kneeY + .046, kneeZ, .056, .112, .071, j.hind ? .22 : 0);
  ellipsoid(index + 1, j.x, kneeY - .094, kneeZ + j.pawZ * .42, .045, .132, .053, j.pawZ * 3.5);
  ellipsoid(index + 1, j.x, pawY + .047, pawZ, .040, .089, .05, -.02);
  ellipsoid(index + 2, j.x, pawY - .006, pawZ - .047, .064, .049, .079, .09);
}

function partDistance({ x, y, z, sx, sy, sz, slope }, px, py, pz) {
  const dz = pz - z;
  return (Math.hypot((px - x) / sx, (py - y - dz * slope) / sy, dz / sz) - 1) * Math.min(sx, sy, sz);
}

function field(x, y, z) {
  let total = 1;
  for (const part of parts) {
    const d = partDistance(part, x, y, z);
    const blend = Math.max(.064 - Math.abs(d - total), 0) / .064;
    total = Math.min(total, d) - blend * blend * .016;
  }
  return total;
}

const corners = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
const edges = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
let template;

function createSurface() {
  const origin = [-.384, -.074, -.865], size = [30, 47, 63], step = .027;
  const [nx, ny, nz] = size;
  const index = (x, y, z) => (z * ny + y) * nx + x;
  const fieldValues = new Float32Array(nx * ny * nz);
  const cells = new Int32Array(nx * ny * nz).fill(-1);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    fieldValues[index(x, y, z)] = field(origin[0] + x * step, origin[1] + y * step, origin[2] + z * step);
  }
  const positions = [], uv = [], triangles = [], skin = [], weights = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const samples = corners.map(([dx, dy, dz]) => fieldValues[index(x + dx, y + dy, z + dz)]);
    if (samples.every(d => d >= 0) || samples.every(d => d < 0)) continue;
    let hits = 0, px = 0, py = 0, pz = 0;
    for (const [a, b] of edges) {
      const first = samples[a], second = samples[b];
      if ((first < 0) === (second < 0)) continue;
      const t = first / (first - second), aa = corners[a], bb = corners[b];
      px += aa[0] + (bb[0] - aa[0]) * t;
      py += aa[1] + (bb[1] - aa[1]) * t;
      pz += aa[2] + (bb[2] - aa[2]) * t;
      hits++;
    }
    const vx = origin[0] + (x + px / hits) * step;
    const vy = origin[1] + (y + py / hits) * step;
    const vz = origin[2] + (z + pz / hits) * step;
    cells[index(x, y, z)] = positions.length / 3;
    positions.push(vx, vy, vz);
    uv.push(Math.atan2(vx, vy - .53) / (Math.PI * 2) + .5, (vz + .88) * .68 + vy * .20);
    const influences = new Float32Array(14).fill(Infinity);
    for (const part of parts) influences[part.bone] = Math.min(influences[part.bone], partDistance(part, vx, vy, vz));
    const list = Array.from(influences, (d, bone) => ({ d, bone })).sort((a, b) => a.d - b.d).slice(0, 4);
    const reference = list[0].d;
    const ratios = list.map(({ d }) => Math.exp((reference - d) * 40));
    const total = ratios.reduce((sum, value) => sum + value, 0);
    skin.push(...list.map(({ bone }) => bone));
    weights.push(...ratios.map(value => value / total));
  }
  const cell = (x, y, z) => cells[index(x, y, z)];
  function quad(a, b, c, d, reverse) {
    if (Math.min(a, b, c, d) < 0) return;
    if (reverse) triangles.push(a, d, c, a, c, b);
    else triangles.push(a, b, c, a, c, d);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const inside = fieldValues[index(x,y,z)] < 0;
    const a = cell(x,y,z);
    if (inside !== (fieldValues[index(x + 1,y,z)] < 0)) quad(a, cell(x,y-1,z), cell(x,y-1,z-1), cell(x,y,z-1), !inside);
    if (inside !== (fieldValues[index(x,y + 1,z)] < 0)) quad(a, cell(x,y,z-1), cell(x-1,y,z-1), cell(x-1,y,z), !inside);
    if (inside !== (fieldValues[index(x,y,z + 1)] < 0)) quad(a, cell(x-1,y,z), cell(x-1,y-1,z), cell(x,y-1,z), !inside);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

export function catSurface() {
  template ??= createSurface();
  return template.clone();
}
