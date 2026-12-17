// Builds the DevDeals mark as a THREE.Shape (y-up, centered): a soft 12-lobe deal badge
// with a % cut out, using the same geometry as brand/devdeals-mark.svg.
export function makeMarkShape(THREE) {
  const S = 1 / 25;
  const X = x => (x - 32) * S;
  const Y = y => (32 - y) * S;

  const outer = new THREE.Shape();
  const STEPS = 360;
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * Math.PI * 2;
    const r = 26.2 + 1.5 * Math.cos(12 * t);
    const x = X(32 + r * Math.sin(t)), y = Y(32 - r * Math.cos(t));
    if (i === 0) outer.moveTo(x, y); else outer.lineTo(x, y);
  }

  const circle = (cx, cy, rr) => { const p = new THREE.Path(); p.absarc(X(cx), Y(cy), rr * S, 0, Math.PI * 2, false); return p; };
  const hole = circle(23.5, 23.5, 4.8);
  const dot = circle(40.5, 40.5, 4.8);

  // slash capsule from P1 (23,41) to P2 (41,23), radius 2.7
  const p1 = [X(23), Y(41)], p2 = [X(41), Y(23)], r = 2.7 * S;
  const ux = p2[0] - p1[0], uy = p2[1] - p1[1];
  const len = Math.hypot(ux, uy);
  const nx = -uy / len, ny = ux / len;
  const a = Math.atan2(ny, nx);
  const slash = new THREE.Path();
  slash.moveTo(p1[0] + r * nx, p1[1] + r * ny);
  slash.lineTo(p2[0] + r * nx, p2[1] + r * ny);
  slash.absarc(p2[0], p2[1], r, a, a - Math.PI, true);
  slash.lineTo(p1[0] - r * nx, p1[1] - r * ny);
  slash.absarc(p1[0], p1[1], r, a - Math.PI, a - 2 * Math.PI, true);

  // Bake each outline to points and drop near-duplicate points (incl. the closing one):
  // a float-off closing point makes the bevel throw a thin spike at the seam.
  const clean = (path, Ctor, segs) => {
    const pts = path.getPoints(segs);
    const out = [];
    for (const p of pts) { const q = out[out.length - 1]; if (!q || q.distanceTo(p) > 1e-5) out.push(p); }
    while (out.length > 2 && out[0].distanceTo(out[out.length - 1]) < 1e-3) out.pop();
    return new Ctor(out);
  };
  const shape = clean(outer, THREE.Shape, 1);
  shape.holes.push(clean(hole, THREE.Path, 96), clean(slash, THREE.Path, 32), clean(dot, THREE.Path, 96));
  return shape;
}

export function makeMarkGeometry(THREE, { depth = 0.42, bevel = 0.07, segments = 10 } = {}) {
  const geo = new THREE.ExtrudeGeometry(makeMarkShape(THREE), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: segments,
    curveSegments: 48
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}
