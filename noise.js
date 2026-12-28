const hash = (x, y) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const px = x - ix, pz = z - iz;
  const a = px * px * (3 - 2 * px), b = pz * pz * (3 - 2 * pz);
  const p = hash(ix, iz) * (1 - a) + hash(ix + 1, iz) * a;
  const q = hash(ix, iz + 1) * (1 - a) + hash(ix + 1, iz + 1) * a;
  return p * (1 - b) + q * b;
}
