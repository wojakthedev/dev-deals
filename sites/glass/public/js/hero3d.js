// DevDeals · Glass edition: iridescent 3D mark with floating pastel tokens.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeMarkGeometry } from './mark3d.js';

const canvas = document.getElementById('hero3d');
const stage = canvas && canvas.closest('[data-stage]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

if (canvas && stage && webglOK()) {
  try { start(); } catch (err) { console.warn('[devdeals] 3D hero disabled:', err); }
}

function smooth(geo) {
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const g = mergeVertices(geo, 1e-4);
  g.computeVertexNormals();
  return g;
}

// Flat, exact normals on the front/back faces; smooth normals only on the bevel and walls.
// Averaging the two made the long cap triangles shade in streaks around the holes.
function smoothMark(geo) {
  const pos = geo.attributes.position;
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: pos.count, materialIndex: 1 }];
  const parts = groups.map(g => {
    let part = new THREE.BufferGeometry();
    part.setAttribute('position', new THREE.BufferAttribute(pos.array.slice(g.start * 3, (g.start + g.count) * 3), 3));
    if (g.materialIndex === 0) {
      part.computeVertexNormals();
      const n = part.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, n.getZ(i) >= 0 ? 1 : -1);
    } else {
      part = mergeVertices(part, 1e-4);
      part.computeVertexNormals();
      part = part.toNonIndexed();
    }
    return part;
  });
  return mergeGeometries(parts);
}

// Soft pastel studio: gradient dome plus a few coloured softboxes, so chrome reads as holographic.
function pastelEnv(pmrem) {
  const env = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#cbb2ff') },
        mid: { value: new THREE.Color('#fff4ec') },
        bot: { value: new THREE.Color('#ffae86') }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.85, h)) : mix(mid, bot, smoothstep(0.0, 0.85, -h)); gl_FragColor = vec4(c, 1.0); }'
    })
  );
  env.add(dome);
  const box = (hex, power, pos, size) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  box('#ffffff', 3.2, [0, 6.5, 4], [9, 3]);
  box('#6fbcff', 2.4, [-7.5, 0.5, 2], [3, 9]);
  box('#ff8fc0', 2.2, [7.5, -0.5, 1.5], [3, 9]);
  box('#b98cff', 2.0, [0, -1.5, -7.5], [12, 4]);
  box('#8ff0c4', 1.6, [4.5, 4.5, -5], [4, 4]);
  box('#ffd27a', 1.8, [-4.5, -5, 3], [5, 2.5]);
  const tex = pmrem.fromScene(env, 0.025).texture;
  env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return tex;
}

// Brand gradient (peach, lilac, sky) baked into vertex colours.
function paint(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const stops = [new THREE.Color('#ff9466'), new THREE.Color('#b98aff'), new THREE.Color('#4fa8ff')];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x || 1);
    const y = (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1);
    const t = Math.min(1, Math.max(0, x * 0.7 + (1 - y) * 0.3));
    if (t < 0.5) c.copy(stops[0]).lerp(stops[1], t / 0.5); else c.copy(stops[1]).lerp(stops[2], (t - 0.5) / 0.5);
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pastelEnv(pmrem);
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 4, 6);
  scene.add(key);
  const warm = new THREE.PointLight(0xff9a62, 18, 22, 2);
  warm.position.set(-4.5, 1.8, 3);
  scene.add(warm);
  const cool = new THREE.PointLight(0x5fb2ff, 18, 22, 2);
  cool.position.set(4.5, -2.2, 3);
  scene.add(cool);
  const violet = new THREE.PointLight(0xb084ff, 14, 22, 2);
  violet.position.set(0.5, 3.2, -2.5);
  scene.add(violet);

  const world = new THREE.Group();
  scene.add(world);

  // The mark: pearly, iridescent, clear-coated.
  const markMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    iridescence: 0.55,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [200, 640],
    sheen: 0.5,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#ffffff')
  });
  const markGeo = paint(smoothMark(makeMarkGeometry(THREE, { depth: 0.52, bevel: 0.05, segments: 12 })));
  const mark = new THREE.Mesh(markGeo, markMat);
  mark.scale.setScalar(1.22);
  const pivot = new THREE.Group();
  pivot.add(mark);
  world.add(pivot);

  // Floating tokens around the mark.
  const satin = (c, extra = {}) => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(c), roughness: 0.32, metalness: 0.05,
    clearcoat: 0.9, clearcoatRoughness: 0.18,
    sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff'), ...extra
  });
  const bubble = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32,
    iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [200, 1000],
    clearcoat: 1, depthWrite: false
  });
  const coin = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#ffd98a'), metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });

  const coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 64);
  const tokens = [
    { geo: new THREE.SphereGeometry(0.5, 64, 48), mat: bubble, pos: [-2.55, 1.25, -0.8], amp: 0.16, speed: 0.7 },
    { geo: new THREE.TorusGeometry(0.34, 0.13, 32, 96), mat: satin('#FFB38A'), pos: [2.45, 1.6, -0.3], amp: 0.12, speed: 0.9, rot: [0.4, 0.6] },
    { geo: new THREE.CapsuleGeometry(0.19, 0.5, 12, 32), mat: satin('#7CC6FF'), pos: [2.3, -1.35, 0.4], amp: 0.14, speed: 0.8, rot: [0.5, 0.3], tilt: 0.9 },
    { geo: new THREE.SphereGeometry(0.21, 48, 32), mat: satin('#C9A8FF'), pos: [-2.05, -1.55, 0.7], amp: 0.1, speed: 1.1 },
    { geo: new THREE.SphereGeometry(0.66, 64, 48), mat: bubble, pos: [1.75, 0.15, -1.9], amp: 0.12, speed: 0.55 },
    { geo: new THREE.TorusGeometry(0.2, 0.08, 24, 64), mat: satin('#9FEBC8'), pos: [-1.2, 2.05, -1.1], amp: 0.1, speed: 1.0, rot: [0.7, 0.2] },
    { geo: coinGeo, mat: coin, pos: [-2.7, -0.25, 0.2], amp: 0.13, speed: 0.75, rot: [0.2, 1.1], tilt: 1.2 },
    { geo: coinGeo, mat: coin, pos: [0.9, -2.0, 0.6], amp: 0.1, speed: 0.95, rot: [0.3, 0.9], tilt: 0.6, scale: 0.75 },
    { geo: new THREE.SphereGeometry(0.12, 32, 24), mat: satin('#FFE59A'), pos: [1.25, 1.95, 0.5], amp: 0.08, speed: 1.3 }
  ].map((t, i) => {
    const m = new THREE.Mesh(t.geo, t.mat);
    m.position.set(...t.pos);
    if (t.tilt) m.rotation.x = t.tilt;
    if (t.scale) m.scale.setScalar(t.scale);
    if (t.mat === bubble) m.renderOrder = 2;
    world.add(m);
    return { mesh: m, base: t.pos, amp: t.amp, speed: t.speed, phase: i * 1.7, rot: t.rot || [0.15, 0.25] };
  });

  // Interaction
  let tx = 0, ty = 0, mx = 0, my = 0, spinTarget = 0, spin = 0, pulse = 0;
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
  window.addEventListener('dd:grab', () => { spinTarget += Math.PI * 2; pulse = 1; if (!running) render(performance.now()); });

  let last = performance.now(), t = 0;
  function render(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    const k = Math.min(1, dt * 3);
    mx += (tx - mx) * k;
    my += (ty - my) * k;
    spin += (spinTarget - spin) * Math.min(1, dt * 3.2);
    pulse = Math.max(0, pulse - dt * 1.6);

    pivot.rotation.y = Math.sin(t * 0.42) * 0.36 + mx * 0.42 + spin;
    pivot.rotation.x = Math.sin(t * 0.3) * 0.1 + my * 0.28;
    pivot.position.y = Math.sin(t * 0.85) * 0.08;
    const s = 1 + Math.sin(pulse * Math.PI) * 0.08;
    pivot.scale.setScalar(s);

    for (const tk of tokens) {
      tk.mesh.position.y = tk.base[1] + Math.sin(t * tk.speed + tk.phase) * tk.amp;
      tk.mesh.rotation.x += dt * tk.rot[0];
      tk.mesh.rotation.y += dt * tk.rot[1];
    }
    world.rotation.y = mx * 0.14;
    world.rotation.x = my * 0.07;
    renderer.render(scene, camera);
  }

  let running = false, raf = 0, inView = true;
  const loop = now => { render(now); raf = requestAnimationFrame(loop); };
  const play = () => { if (running || reduce || !inView || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const pause = () => { running = false; cancelAnimationFrame(raf); };

  function resize() {
    // The canvas bleeds past the stage (see .hero-stage canvas) so floating pieces are never
    // clipped by a box. Widen the FOV by the same ratio so the scene keeps its size and place.
    const w = stage.clientWidth, h = stage.clientHeight;
    const cw = canvas.clientWidth || w, ch = canvas.clientHeight || h;
    if (!w || !h) return;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    camera.fov = (2 * Math.atan(Math.tan((15 * Math.PI) / 180) * (ch / h)) * 180) / Math.PI;
    camera.position.z = w / h < 0.95 ? 11.2 : 9;
    camera.updateProjectionMatrix();
    if (!running) render(performance.now());
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  new IntersectionObserver(([en]) => { inView = en.isIntersecting; inView ? play() : pause(); }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));

  render(performance.now());
  document.documentElement.classList.add('has3d');
  play();
}
