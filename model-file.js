// The models in assets/ come as one line of JSON and then numbers. art/light.mjs writes them.
export function readModel(buffer) {
  const size = new DataView(buffer).getUint32(0, true), start = 4 + size;
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const take = (Kind, at, count) => new Kind(buffer, start + at, count);
  head.parts = head.parts.map(p => ({
    ...p,
    position: take(Int16Array, p.pos, p.corners * 4),
    color: take(Uint8Array, p.col, p.corners * 4),
    normal: p.nor === undefined ? null : take(Int8Array, p.nor, p.corners * 4),
    uv: p.uv === undefined ? null : take(Uint16Array, p.uv, p.corners * 2),
    bones: p.bones === undefined ? null : take(Uint8Array, p.bones, p.corners * 4),
    weights: p.weights === undefined ? null : take(Uint8Array, p.weights, p.corners * 4),
    index: take(p.wide ? Uint32Array : Uint16Array, p.idx, p.count)
  }));
  if (head.motion) head.keys = take(Int16Array, head.motion.at, head.motion.count);
  return head;
}
