// DevDeals · Orbit edition: a chrome DevDeals core with every deal shelf as a planet.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeMarkGeometry } from './mark3d.js';

const canvas = document.getElementById('orbit3d');
const hero = canvas && canvas.closest('[data-stage]');
const labelsEl = hero && hero.querySelector('[data-labels]');
const linesEl = hero && hero.querySelector('[data-lines]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVGNS = 'http://www.w3.org/2000/svg';

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

if (canvas && hero && window.DD && webglOK()) {
  try { start(); } catch (err) { console.warn('[devdeals] orbit disabled:', err); hero.classList.add('no3d'); }
} else if (hero) hero.classList.add('no3d');

function smooth(geo) {
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const g = mergeVertices(geo, 1e-4);
  g.computeVertexNormals();
  return g;
}

// Dark studio with neon softboxes, so chrome picks up lime and violet edges.
function neonEnv(pmrem) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#06060a', side: THREE.BackSide })));
  const box = (color, power, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  box('#ffffff', 3.2, 10, 3, [0, 9, 4]);
  box('#e9e4ff', 1.6, 9, 5, [0, 1, 10]);
  box('#ffffff', 2.2, 3, 3, [-5, 5, 7]);
  box('#8b6cff', 4, 4, 10, [-9, 1, 2]);
  box('#c7f75a', 3.4, 4, 8, [9, -2, 3]);
  box('#ff6fb5', 2.5, 6, 3, [0, -6, -8]);
  box('#4da3ff', 2.5, 3, 6, [3, 3, -9]);
  const tex = pmrem.fromScene(env, 0.035).texture;
  env.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function start() {
  const DD = window.DD;
  const COLORS = (window.ORBIT && window.ORBIT.colors) || {};
  const counts = DD.counts();
  const cats = DD.cats.filter(c => counts[c.id]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = neonEnv(pmrem);
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 300);
  scene.add(new THREE.AmbientLight('#8b86b0', 0.35));
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(4, 8, 6);
  scene.add(key);
  const coreLight = new THREE.PointLight('#c7f75a', 6, 9, 1.6);
  scene.add(coreLight);

  const world = new THREE.Group();
  scene.add(world);
  const system = new THREE.Group();
  system.rotation.set(0.1, 0, -0.14);
  world.add(system);

  const glow = glowTexture();

  /* core */
  const coreGeo = smooth(makeMarkGeometry(THREE, { depth: 0.5, bevel: 0.09, segments: 12 }));
  const core = new THREE.Mesh(coreGeo, new THREE.MeshPhysicalMaterial({
    color: '#f3f0ff', metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08,
    iridescence: 0.9, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 700]
  }));
  core.scale.setScalar(1.05);
  world.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#8b6cff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(7.5);
  halo.position.z = -0.6;
  world.add(halo);

  /* planets */
  const planets = cats.map((c, i) => {
    const color = new THREE.Color(COLORS[c.id] || '#ffffff');
    const r = 2.25 + i * 0.44;
    const size = 0.13 + Math.sqrt(counts[c.id]) * 0.045;
    const pivot = new THREE.Group();
    system.add(pivot);

    const ringPts = new THREE.EllipseCurve(0, 0, r, r).getPoints(160).map(p => new THREE.Vector3(p.x, 0, p.y));
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.09 }));
    system.add(ring);

    const body = new THREE.Mesh(new THREE.SphereGeometry(size, 48, 32), new THREE.MeshPhysicalMaterial({
      color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.2,
      emissive: color, emissiveIntensity: 0.28, sheen: 1, sheenColor: new THREE.Color('#ffffff')
    }));
    body.position.x = r;
    body.userData.cat = c.id;
    pivot.add(body);

    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    aura.scale.setScalar(size * 7);
    body.add(aura);

    if (c.id === 'startup') {
      const band = new THREE.Mesh(new THREE.RingGeometry(size * 1.5, size * 2.2, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
      band.rotation.x = -Math.PI / 2.4;
      body.add(band);
    }
    const moons = [];
    for (let m = 0; m < Math.min(3, Math.ceil(counts[c.id] / 5)); m++) {
      const holder = new THREE.Group();
      holder.rotation.set(Math.random() * 1.2, Math.random() * 6, 0);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.03 + Math.random() * 0.02, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      moon.position.x = size * (1.9 + m * 0.6);
      holder.add(moon);
      body.add(holder);
      moons.push({ holder, speed: 0.8 + Math.random() * 1.2 });
    }

    pivot.rotation.y = i * 2.399 + 0.6;
    return { cat: c, pivot, body, ring, size, r, speed: 0.16 / Math.sqrt(r), moons, color };
  });

  /* stars */
  {
    const n = innerWidth < 700 ? 900 : 1800;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 60);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfcaff', size: 0.16, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false }));
    scene.add(stars);
  }

  /* HTML labels + connector lines */
  const labels = planets.map(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'olabel';
    b.dataset.cat = p.cat.id;
    b.setAttribute('data-jump', '');
    b.style.setProperty('--c', '#' + p.color.getHexString());
    b.innerHTML = `${DD.esc(p.cat.label)}<small>${counts[p.cat.id]} deals →</small>`;
    labelsEl.appendChild(b);
    const line = document.createElementNS(SVGNS, 'line');
    const dot = document.createElementNS(SVGNS, 'circle');
    linesEl.append(line, dot);
    return { el: b, line, dot, w: 0, h: 0 };
  });

  /* layout */
  let W = 1, H = 1, offX = 0, offY = 0, wide = true, dist = 15;
  function layout() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(1, rect.width); H = Math.max(1, rect.height);
    offX = canvas.offsetLeft; offY = canvas.offsetTop;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    wide = matchMedia('(min-width: 1181px)').matches;
    const outer = 2.25 + (planets.length - 1) * 0.44 + 0.5;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (wide) {
      // fit the system (plus room for its labels) into the space right of the headline
      const copy = hero.querySelector('.hero-copy');
      const copyRight = copy ? copy.getBoundingClientRect().right - rect.left : W * 0.42;
      const avail = Math.max(260, W - copyRight - 24);
      const R = outer, LABEL = 80;
      dist = THREE.MathUtils.clamp((R * W) / (tan * camera.aspect * Math.max(160, avail - 2 * LABEL)), 13, 40);
      const ppu = W / (2 * tan * dist * camera.aspect);
      world.position.x = (W - 16 - LABEL - R * ppu - W / 2) / ppu;
    } else {
      dist = Math.max(11, (outer + 0.9) / (tan * camera.aspect));
      world.position.x = 0;
    }
    camera.position.set(0, dist * 0.3, dist);
    camera.lookAt(0, wide ? -0.3 : 0, 0);
    camera.updateProjectionMatrix();
    labels.forEach(l => { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; });
  }

  /* interaction */
  let dragging = false, moved = 0, lastX = 0, lastY = 0;
  let rotY = 0, rotX = 0, tRotY = 0, tRotX = 0;
  let hover = null, selected = 'all';
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const bodies = planets.map(p => p.body);

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(bodies, false)[0];
    return hit ? hit.object.userData.cat : null;
  }
  canvas.addEventListener('pointerdown', e => {
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
    canvas.classList.add('is-drag');
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      tRotY += dx * 0.006;
      tRotX = THREE.MathUtils.clamp(tRotX + dy * 0.003, -0.35, 0.45);
      lastX = e.clientX; lastY = e.clientY;
      kick();
    } else if (e.pointerType === 'mouse') {
      const c = pick(e);
      if (c !== hover) { hover = c; canvas.style.cursor = c ? 'pointer' : ''; kick(); }
    }
  });
  const end = e => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('is-drag');
    if (moved < 6) {
      const c = pick(e);
      if (c) document.dispatchEvent(new CustomEvent('orbit:pick', { detail: c }));
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', () => { dragging = false; canvas.classList.remove('is-drag'); });
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; canvas.style.cursor = ''; kick(); } });
  labels.forEach((l, i) => {
    l.el.addEventListener('mouseenter', () => { hover = planets[i].cat.id; kick(); });
    l.el.addEventListener('mouseleave', () => { hover = null; kick(); });
  });
  document.addEventListener('orbit:cat', e => { selected = e.detail; kick(); });

  /* projection of labels */
  const v = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const tan = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  function placeLabels() {
    const center = new THREE.Vector3();
    world.getWorldPosition(center);
    const cDist = center.distanceTo(camera.position);
    center.project(camera);
    const cx = (center.x * 0.5 + 0.5) * W;
    planets.forEach((p, i) => {
      const l = labels[i];
      p.body.getWorldPosition(v);
      const dCam = v.distanceTo(camera.position);
      vc.copy(v).project(camera);
      const sx = (vc.x * 0.5 + 0.5) * W + offX;
      const sy = (-vc.y * 0.5 + 0.5) * H + offY;
      const pr = p.size * H / (2 * tan() * dCam);
      const side = sx - offX >= cx ? 1 : -1;
      let lx = side > 0 ? sx + pr + 26 : sx - pr - 26 - l.w;
      let ly = sy - pr - 18 - l.h * 0.5;
      lx = Math.max(offX + 6, Math.min(offX + W - l.w - 6, lx));
      ly = Math.max(offY + 4, Math.min(offY + H - l.h - 4, ly));
      l.el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
      const ax = side > 0 ? lx : lx + l.w;
      const ay = ly + l.h * 0.5;
      const ang = Math.atan2(ay - sy, ax - sx);
      l.line.setAttribute('x1', (sx + Math.cos(ang) * (pr + 5)).toFixed(1));
      l.line.setAttribute('y1', (sy + Math.sin(ang) * (pr + 5)).toFixed(1));
      l.line.setAttribute('x2', ax.toFixed(1));
      l.line.setAttribute('y2', ay.toFixed(1));
      l.dot.setAttribute('cx', sx.toFixed(1));
      l.dot.setAttribute('cy', sy.toFixed(1));
      l.dot.setAttribute('r', (pr + 5).toFixed(1));
      const behind = dCam > cDist + 0.4;
      const active = hover === p.cat.id || selected === p.cat.id;
      l.el.classList.toggle('is-back', behind && !active);
      l.el.classList.toggle('is-hot', active);
      l.line.style.opacity = behind && !active ? '.35' : '1';
      l.dot.style.opacity = active ? '1' : '0';
    });
  }

  /* loop */
  const clock = new THREE.Clock();
  let running = true, raf = 0, t = 0;
  function frame() {
    raf = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduce) t += dt;
    planets.forEach(p => {
      if (!reduce) p.pivot.rotation.y += p.speed * dt;
      p.body.rotation.y += dt * 0.6;
      p.moons.forEach(m => { m.holder.rotation.y += m.speed * dt; });
      const active = hover === p.cat.id || selected === p.cat.id;
      const s = THREE.MathUtils.lerp(p.body.scale.x, active ? 1.45 : 1, 0.15);
      p.body.scale.setScalar(s);
      p.body.material.emissiveIntensity = THREE.MathUtils.lerp(p.body.material.emissiveIntensity, active ? 0.8 : 0.28, 0.15);
      p.ring.material.opacity = THREE.MathUtils.lerp(p.ring.material.opacity, active ? 0.5 : 0.09, 0.15);
    });
    if (!dragging && !reduce) tRotY += dt * 0.03;
    rotY += (tRotY - rotY) * 0.08;
    rotX += (tRotX - rotX) * 0.08;
    world.rotation.set(rotX, rotY, 0);
    core.rotation.y = Math.sin(t * 0.45) * 0.55 - rotY;
    core.rotation.x = Math.sin(t * 0.3) * 0.08;
    core.position.y = Math.sin(t * 0.8) * 0.08;
    stars.rotation.y = t * 0.004;
    renderer.render(scene, camera);
    placeLabels();
    const settling = Math.abs(tRotY - rotY) > 1e-4 || Math.abs(tRotX - rotX) > 1e-4;
    if (running && (!reduce || dragging || settling)) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && running) { clock.getDelta(); raf = requestAnimationFrame(frame); } }

  new IntersectionObserver(en => {
    running = en[0].isIntersecting && !document.hidden;
    if (running) kick();
  }, { threshold: 0.01 }).observe(canvas);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) kick(); });
  new ResizeObserver(() => { layout(); kick(); }).observe(canvas);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); kick(); });

  layout();
  hero.classList.add('has3d');
  kick();
}
