// Builds the DevDeals "percent tag" mark as a THREE.Shape (y-up, centered, ~2.3 units wide)
// using the same geometry as brand/devdeals-mark.svg.
export function makeMarkShape(THREE) {
  const S = 1 / 23;
  const X = x => (x - 29.75) * S;
  const Y = y => (32 - y) * S;
  const deg = d => (d * Math.PI) / 180;

  const outer = new THREE.Shape();
  outer.moveTo(X(21), Y(9));
  outer.lineTo(X(33), Y(9));
  outer.absarc(X(33), Y(32), 23 * S, Math.PI / 2, -Math.PI / 2, true);
  outer.lineTo(X(21), Y(55));
  outer.absarc(X(21), Y(52.5), 2.5 * S, -Math.PI / 2, deg(-143.8), true);
  outer.lineTo(X(3.9825), Y(33.4763));
  outer.absarc(X(6), Y(32), 2.5 * S, deg(216.2), deg(143.8), true);
  outer.lineTo(X(18.9825), Y(10.0237));
  outer.absarc(X(21), Y(11.5), 2.5 * S, deg(143.8), Math.PI / 2, true);

  const hole = new THREE.Path();
  hole.absarc(X(19), Y(32), 4.4 * S, 0, Math.PI * 2, false);

  const dot = new THREE.Path();
  dot.absarc(X(45), Y(40), 3.6 * S, 0, Math.PI * 2, false);

  // slash capsule from P1 (30.5,43) to P2 (41.5,21), radius 2.6
  const p1 = [X(30.5), Y(43)], p2 = [X(41.5), Y(21)], r = 2.6 * S;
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
  const shape = clean(outer, THREE.Shape, 24);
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
