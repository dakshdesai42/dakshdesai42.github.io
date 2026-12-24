import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { LAYOUTS, LINE_COLORS, STATIONS, corner, hops, isStop, type Bend, type LineId } from './data';
import type { MapView } from './map2d';
import type { Route } from './router';

/* An architectural model of the transit map. Map (x, y) becomes ground (x, z),
   and every line floats on pillars above it. */

const DECK = 30;
const LIFT: Record<string, number> = {
  spendwise: 84, openclaw: 62, arena: 44, search: 58, pathfinder: 74, site: 74,
  wasm: 58, three: 58, gsap: 48, about: 12, contact: 12 // purple arches over orange
};

const material = (color: string | number, glow = 0.18) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.42, emissive: color, emissiveIntensity: glow });

/* ---------- A small model for each project ---------- */

const mesh = (geometry: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

const rod = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
  const m = mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 10), mat);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
};

const landmarks: Record<string, (color: THREE.Material, ink: THREE.Material, white: THREE.Material) => THREE.Object3D[]> = {
  // Stacks of coins
  spendwise: (color, _ink, white) => [[-12, 3], [2, 6], [14, 4]].flatMap(([x, count], s) =>
    Array.from({ length: count }, (_, i) =>
      mesh(new THREE.CylinderGeometry(7.4, 7.4, 4, 24), i % 2 ? white : color, x, 2 + i * 4.6, s === 1 ? -5 : 5))),
  // A friendly robot
  openclaw: (color, ink, white) => [
    mesh(new RoundedBoxGeometry(30, 23, 22, 4, 6), color, 0, 14, 0),
    mesh(new RoundedBoxGeometry(23, 11, 4, 3, 2), white, 0, 15, 10),
    mesh(new THREE.SphereGeometry(2.6, 16, 12), ink, -5.5, 15, 12.4),
    mesh(new THREE.SphereGeometry(2.6, 16, 12), ink, 5.5, 15, 12.4),
    mesh(new THREE.CylinderGeometry(1.1, 1.1, 10, 8), ink, 0, 30, 0),
    mesh(new THREE.SphereGeometry(3.4, 16, 12), color, 0, 36, 0)
  ],
  // A winners' podium
  arena: (color, ink, white) => [
    mesh(new RoundedBoxGeometry(13, 24, 16, 3, 1.5), color, 0, 12, 0),
    mesh(new RoundedBoxGeometry(13, 16, 16, 3, 1.5), white, -13.5, 8, 0),
    mesh(new RoundedBoxGeometry(13, 10, 16, 3, 1.5), white, 13.5, 5, 0),
    mesh(new THREE.SphereGeometry(5.5, 24, 16), ink, 0, 30, 0)
  ],
  // A magnifying glass
  search: (color, ink, white) => {
    const glass = new THREE.Group();
    const lens = mesh(new THREE.CylinderGeometry(11, 11, 1.6, 32), white, 0, 27, 0);
    lens.rotation.x = Math.PI / 2;
    glass.add(mesh(new THREE.TorusGeometry(12, 3, 14, 36), color, 0, 27, 0), lens, mesh(new THREE.CylinderGeometry(2.8, 3.4, 18, 14), ink, 0, 5, 0));
    glass.rotation.z = -0.32;
    return [glass];
  },
  // A little weighted graph
  pathfinder: (color, ink, white) => {
    const p = [[-13, 7, 5], [0, 27, -4], [14, 12, 4], [2, 6, 11]].map((v) => new THREE.Vector3(...(v as [number, number, number])));
    return [
      rod(p[0], p[1], 2, color), rod(p[1], p[2], 2, color), rod(p[0], p[3], 1.2, ink), rod(p[3], p[2], 1.2, ink),
      ...p.map((v, i) => mesh(new THREE.SphereGeometry(i === 3 ? 4.4 : 6, 24, 16), i === 3 ? white : color, v.x, v.y, v.z))
    ];
  },
  // A browser window
  site: (color, ink, white) => {
    const frame = new THREE.Group();
    frame.add(
      mesh(new RoundedBoxGeometry(38, 28, 5, 3, 2), white, 0, 18, 0),
      mesh(new RoundedBoxGeometry(38, 8, 6, 3, 2), color, 0, 29, 0),
      mesh(new RoundedBoxGeometry(18, 3.4, 2, 2, 1), ink, -6, 20, 2.6),
      mesh(new RoundedBoxGeometry(26, 3.4, 2, 2, 1), color, -2, 13, 2.6)
    );
    return [frame];
  }
};

/* ---------- Tracks ---------- */

// Sample a hop as 3D points, easing the height from one station to the next
const trackPoints = (points: Bend[], bend: number, h1: number, h2: number) => {
  const flat: Bend[] = [points[0]];
  const lineTo = (b: Bend) => {
    const a = flat[flat.length - 1];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
    for (let i = 1; i <= n; i++) flat.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  };
  for (let i = 1; i < points.length - 1; i++) {
    const c = points[i];
    const [a, b] = corner(points[i - 1], c, points[i + 1], bend);
    lineTo(a);
    for (let t = 0.2; t < 1.01; t += 0.2) {
      const u = 1 - t;
      flat.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
  }
  lineTo(points[points.length - 1]);
  return flat.map(([x, y], i) => new THREE.Vector3(x, THREE.MathUtils.lerp(h1, h2, THREE.MathUtils.smoothstep(i / (flat.length - 1), 0, 1)), y));
};

// Distance lookup along a polyline, so trains keep an even speed
class Track {
  private marks: number[] = [0];
  constructor(private points: THREE.Vector3[]) {
    for (let i = 1; i < points.length; i++) this.marks.push(this.marks[i - 1] + points[i].distanceTo(points[i - 1]));
  }
  get length() { return this.marks[this.marks.length - 1]; }
  at(distance: number, out: THREE.Vector3) {
    const d = THREE.MathUtils.clamp(distance, 0, this.length);
    let lo = 0;
    let hi = this.marks.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.marks[mid] <= d) lo = mid; else hi = mid;
    }
    return out.copy(this.points[lo]).lerp(this.points[hi], (d - this.marks[lo]) / (this.marks[hi] - this.marks[lo] || 1));
  }
}

class Train {
  readonly group = new THREE.Group();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  constructor(body: THREE.Material, trim: THREE.Material, private size: number, cars = 3) {
    for (let i = 0; i < cars; i++) {
      const car = new THREE.Group();
      car.add(
        mesh(new RoundedBoxGeometry(11 * size, 11 * size, 22 * size, 3, 3 * size), body, 0, 9 * size, 0),
        mesh(new THREE.BoxGeometry(11.4 * size, 3.6 * size, 17 * size), trim, 0, 10.5 * size, 0)
      );
      this.group.add(car);
    }
  }
  get span() { return this.group.children.length * 25 * this.size; }
  place(track: Track, head: number) {
    this.group.children.forEach((car, i) => {
      const d = head - (i + 0.5) * 25 * this.size;
      track.at(d, car.position);
      track.at(d - 4, this.a);
      track.at(d + 4, this.b);
      car.lookAt(this.b.sub(this.a).add(car.position));
    });
  }
}

/* ---------- The scene ---------- */

export const createMap3d = (
  host: HTMLElement, kind: 'landscape' | 'portrait', animate: boolean, onPick: (station: string) => void
): MapView => {
  const layout = LAYOUTS[kind];
  const portrait = kind === 'portrait';
  const k = portrait ? 0.62 : 1; // everything is smaller on the narrow map
  const heightOf = (station: string) => (LIFT[station] ?? DECK) * (portrait ? 0.7 : 1);
  const [bx, by, bw, bh] = layout.box;

  // Throws where WebGL is missing; the caller falls back to the flat map
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const overlay = document.createElement('div');
  overlay.className = 'labels';
  host.replaceChildren(renderer.domElement, overlay);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 50, 9000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe4ea, 1.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.95);
  const centre = new THREE.Vector3(bx + bw / 2, 20, by + bh / 2);
  sun.position.set(centre.x - 260, 700, centre.z - 240);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(portrait ? 1024 : 2048);
  sun.shadow.radius = 5;
  const reach = Math.max(bw, bh) * 0.62;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 1800 });
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.13 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(centre.x, 0, centre.z);
  ground.receiveShadow = true;
  scene.add(ground);

  const ink = material('#16181b', 0);
  const white = material('#ffffff', 0.25);
  const steel = material('#c9cfd6', 0.1);

  // Everything that fades when a trip is highlighted
  const faders = new Map<string, THREE.MeshStandardMaterial[]>();
  const fade = (key: string, mats: THREE.MeshStandardMaterial[], pale: boolean) => {
    mats.forEach((m) => {
      const base: THREE.Color = (m.userData.base ??= m.color.clone());
      const to = pale ? base.clone().lerp(new THREE.Color('#eef0f1'), 0.8) : base;
      gsap.to(m.color, { r: to.r, g: to.g, b: to.b, duration: 0.4, overwrite: true });
      gsap.to(m.emissive, { r: to.r, g: to.g, b: to.b, duration: 0.4, overwrite: true });
    });
    labels.get(key)?.el.classList.toggle('dim', pale);
  };

  /* Lines */
  const pieces = new Map<string, { points: THREE.Vector3[]; tube: THREE.Mesh; order: number }>();
  const ambient: { train: Train; track: Track; phase: number }[] = [];
  const footings: THREE.Vector3[] = [];
  (Object.keys(layout.lines) as LineId[]).forEach((line, l) => {
    const whole: THREE.Vector3[] = [];
    const radius = line === 'W' ? 1.8 * k : portrait ? 3.9 : 5.6;
    hops(layout, line).forEach(({ from, to, points }, order) => {
      const samples = trackPoints(points, layout.bend, heightOf(from), heightOf(to));
      const mat = material(LINE_COLORS[line], line === 'W' ? 0 : 0.22);
      const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(samples, false, 'centripetal'), samples.length * 2, radius, 12), mat);
      scene.add(tube);
      const key = `${from}|${to}|${line}`;
      pieces.set(key, { points: samples, tube, order });
      faders.set(key, [mat]);
      samples.forEach((p, i) => {
        whole.push(p);
        if (line === 'W' || i % 11 !== 5) return;
        footings.push(p);
      });
    });
    if (line === 'W') return;
    const train = new Train(ink, white, portrait ? 0.6 : 0.85);
    scene.add(train.group);
    ambient.push({ train, track: new Track(whole), phase: l * 0.37 });
  });

  const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7 * k, 1.7 * k, 1, 8), steel, footings.length);
  footings.forEach((p, i) => {
    pillars.setMatrixAt(i, new THREE.Matrix4().makeScale(1, p.y, 1).setPosition(p.x, p.y / 2, p.z));
  });
  pillars.castShadow = true;
  scene.add(pillars);

  /* Stations and labels */
  const labels = new Map<string, { el: HTMLElement; at: THREE.Vector3; hit: HTMLElement; spot: THREE.Vector3; anchor: number }>();
  const lids = new Map<string, THREE.MeshStandardMaterial>();
  const stands = new Map<string, THREE.Group>();
  const places = new Map<string, Bend[]>();
  Object.values(layout.lines).forEach((points) => points.filter(isStop).forEach(([id, x, y]) => {
    places.set(id, [...(places.get(id) ?? []), [x, y]]);
  }));

  // A pill-shaped slab lying flat
  const slab = (w: number, d: number, r: number, height: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    const [x, y] = [w / 2 + r, d / 2 + r];
    s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0)
      .lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2)
      .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI)
      .lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const geometry = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 14 });
    geometry.rotateX(-Math.PI / 2);
    return mesh(geometry, mat);
  };

  places.forEach((spots, id) => {
    const { name, line } = STATIONS[id];
    const xs = spots.map((s) => s[0]);
    const ys = spots.map((s) => s[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const spot = new THREE.Vector3((x0 + x1) / 2, heightOf(id), (y0 + y1) / 2);
    const stand = new THREE.Group();
    stand.position.copy(spot);

    if (line) {
      const color = material(LINE_COLORS[line], 0.2);
      const [inkCopy, whiteCopy] = [ink.clone(), white.clone()];
      const base = mesh(new THREE.CylinderGeometry(30 * k, 30 * k, 9 * k, 40), color, 0, 0, 0);
      const rim = mesh(new THREE.CylinderGeometry(26 * k, 26 * k, 2 * k, 40), whiteCopy, 0, 5 * k, 0);
      const post = mesh(new THREE.CylinderGeometry(5 * k, 7 * k, spot.y, 16), steel, 0, -spot.y / 2, 0);
      const model = new THREE.Group();
      model.add(...landmarks[id](color, inkCopy, whiteCopy));
      model.scale.setScalar(k * 1.5);
      model.position.y = 6 * k;
      model.name = 'model';
      stand.add(base, rim, post, model);
      faders.set(id, [color, inkCopy, whiteCopy]);
    } else {
      const lid = white.clone();
      const r = layout.dot;
      const under = slab(x1 - x0, y1 - y0, r + 2.5 * k, 9 * k, ink);
      const top = slab(x1 - x0, y1 - y0, r - 1.5 * k, 11.5 * k, lid);
      under.position.y = top.position.y = -1;
      stand.add(under, top);
      lids.set(id, lid);
      faders.set(id, []);
    }
    scene.add(stand);
    stands.set(id, stand);

    const [lx, ly, anchor = 'middle', rows = [name]] = layout.labels[id];
    const el = document.createElement('span');
    el.className = line ? 'label name' : 'label';
    el.style.textAlign = { start: 'left', middle: 'center', end: 'right' }[anchor];
    rows.forEach((row, i) => { if (i) el.append(document.createElement('br')); el.append(row); });
    const hit = document.createElement('span');
    hit.className = 'hit';
    [el, hit].forEach((n) => n.addEventListener('click', () => { if (!dragged) onPick(id); }));
    overlay.append(hit, el);
    const mid = ly - 5 + (rows.length - 1) * (portrait ? 7 : 9);
    // Labels nearer the viewer than their station sit lower, clear of the model
    const low = line && portrait;
    labels.set(id, { el, hit, spot, at: new THREE.Vector3(lx, low ? 0 : spot.y, low ? mid + 4 : mid), anchor: { start: 0, middle: -50, end: -100 }[anchor] });
  });

  /* Trip train and arrival ring */
  const express = new Train(ink, material('#ffc53d', 0.6), portrait ? 0.85 : 1.15, 3);
  express.group.visible = false;
  const ringMat = new THREE.MeshBasicMaterial({ color: '#111111', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(26 * k, 30 * k, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  scene.add(express.group, ring);

  /* ---------- Camera ---------- */

  const rest = { azimuth: portrait ? 0 : -0.1, tilt: portrait ? 0.42 : 0.72 };
  const view = { ...rest, distance: 2000, sway: 0, nod: 0 };
  let [width, height, scale] = [1, 1, 1];
  const v = new THREE.Vector3();
  const offset = { x: 0, y: 0 };

  const aim = (azimuth: number, tilt: number) => {
    // Step back as the map turns, so its far corners stay in frame
    const distance = view.distance * (1 + 0.75 * Math.abs(azimuth - rest.azimuth));
    camera.position.set(
      centre.x + distance * Math.sin(tilt) * Math.sin(azimuth),
      centre.y + distance * Math.cos(tilt),
      centre.z + distance * Math.sin(tilt) * Math.cos(azimuth)
    );
    camera.lookAt(centre);
    camera.updateMatrixWorld();
  };
  const toScreen = (p: THREE.Vector3) => {
    v.copy(p).project(camera);
    return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height];
  };

  // Pull the camera back until every station and label fits, then centre them
  const fit = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    offset.x = offset.y = 0;
    const pad = portrait ? 10 : 16;
    const safe = Math.min(width - 2 * pad, 1330);
    for (let pass = 0; pass < 14; pass++) {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      aim(rest.azimuth, rest.tilt);
      const a = toScreen(new THREE.Vector3(centre.x - 50, 20, centre.z))[0];
      scale = (toScreen(new THREE.Vector3(centre.x + 50, 20, centre.z))[0] - a) / 100;
      overlay.style.setProperty('--size', `${THREE.MathUtils.clamp(16.5 * scale * (portrait ? 0.82 : 1), 10.5, 17)}px`);
      let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
      labels.forEach(({ el, at, anchor, spot }, id) => {
        const [x, y] = toScreen(at);
        const left = x + anchor / 100 * el.offsetWidth;
        const [sx, sy] = toScreen(spot);
        const top = STATIONS[id].line ? 66 * k * scale : 12;
        l = Math.min(l, left, sx - 14); r = Math.max(r, left + el.offsetWidth, sx + 14);
        t = Math.min(t, y - el.offsetHeight / 2, sy - top); b = Math.max(b, y + el.offsetHeight / 2, sy + 14);
      });
      offset.x = (l + r) / 2 - width / 2;
      offset.y = (t + b) / 2 - height / 2;
      view.distance *= Math.max((r - l) / safe, (b - t) / (height - 2 * pad));
    }
    camera.setViewOffset(width, height, offset.x, offset.y, width, height);
  };

  let dragged = false;
  let drag: { x: number; y: number; azimuth: number; tilt: number } | null = null;
  const events = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
    host.addEventListener(type, fn, { signal: events.signal });
  const turn = portrait ? 0.3 : 0.6;
  on('pointerdown', (e) => {
    gsap.killTweensOf(view);
    drag = { x: e.clientX, y: e.clientY, azimuth: view.azimuth, tilt: view.tilt };
    dragged = false;
  });
  on('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'mouse') return;
      const r = host.getBoundingClientRect();
      gsap.to(view, { sway: ((e.clientX - r.left) / r.width - 0.5) * 0.09, nod: ((e.clientY - r.top) / r.height - 0.5) * -0.05, duration: 0.9, overwrite: 'auto' });
      return;
    }
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!dragged && Math.hypot(dx, dy) > 6) {
      dragged = true;
      host.setPointerCapture(e.pointerId);
      host.classList.add('dragging');
    }
    if (!dragged) return;
    view.azimuth = THREE.MathUtils.clamp(drag.azimuth - dx * 0.004, -turn, turn);
    if (e.pointerType === 'mouse') view.tilt = THREE.MathUtils.clamp(drag.tilt - dy * 0.003, 0.15, 1.05);
  });
  const drop = () => {
    drag = null;
    host.classList.remove('dragging');
    gsap.to(view, { ...rest, delay: dragged ? 1.2 : 0, duration: 1.4, ease: 'power3.inOut' });
  };
  on('pointerup', drop);
  on('pointercancel', drop);

  /* ---------- Loop: runs only while the map is on screen ---------- */

  let clock = 0;
  let last = 0;
  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    ambient.forEach(({ train, track, phase }) => {
      if (!train.group.visible) return;
      // Glide out and back, easing into each end
      const swing = (1 - Math.cos((clock * (portrait ? 60 : 105) / track.length + phase) * Math.PI)) / 2;
      train.place(track, train.span + swing * (track.length - train.span));
    });
    stands.forEach((stand, id) => {
      const model = stand.getObjectByName('model');
      if (model) model.rotation.y = Math.sin(clock * 0.7 + id.length) * 0.35;
    });
    aim(view.azimuth + view.sway, view.tilt + view.nod);
    labels.forEach(({ el, hit, at, spot, anchor }) => {
      const [x, y] = toScreen(at);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${anchor}%, -50%)`;
      const [hx, hy] = toScreen(spot);
      hit.style.transform = `translate(${hx.toFixed(1)}px, ${hy.toFixed(1)}px) translate(-50%, -50%)`;
    });
    renderer.render(scene, camera);
  };
  let onScreen = true;
  const sync = () => renderer.setAnimationLoop(onScreen && !document.hidden ? draw : null);
  const seen = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); });
  seen.observe(host);
  document.addEventListener('visibilitychange', sync, { signal: events.signal });
  const resized = new ResizeObserver(fit);
  resized.observe(host);
  document.fonts.ready.then(fit);
  fit();
  sync();

  /* ---------- Opening: tracks grow out from "You are here" ---------- */

  if (animate) {
    gsap.from(view, { tilt: rest.tilt + 0.42, azimuth: rest.azimuth - 0.5, duration: 2.4, ease: 'power3.out' });
    pieces.forEach(({ tube, order }) => {
      const total = tube.geometry.index!.count;
      const grown = { n: 0 };
      tube.geometry.setDrawRange(0, 0);
      gsap.to(grown, { n: 1, delay: 0.15 + order * 0.13, duration: 0.3, ease: 'none', onUpdate: () => tube.geometry.setDrawRange(0, Math.ceil(grown.n * total / 72) * 72) });
    });
    stands.forEach((stand, id) => {
      gsap.from(stand.scale, { x: 0.001, y: 0.001, z: 0.001, delay: 0.2 + (stand.position.x - bx) / bw * 1.1, duration: 0.7, ease: STATIONS[id].line ? 'back.out(2.2)' : 'back.out(1.6)' });
    });
    gsap.from(overlay, { opacity: 0, delay: 0.7, duration: 0.6 });
    ambient.forEach(({ train }) => gsap.from(train.group.scale, { x: 0.001, y: 0.001, z: 0.001, delay: 1.6, duration: 0.01 }));
  }

  let trip: gsap.core.Timeline | null = null;

  return {
    showTrip(route: Route) {
      trip?.kill();
      ambient.forEach(({ train }) => { train.group.visible = false; });
      express.group.visible = false;
      ringMat.opacity = 0;
      lids.forEach((lid) => { gsap.killTweensOf(lid.color); lid.color.set('#ffffff'); lid.emissive.set('#ffffff'); });
      faders.forEach((mats, key) => fade(key, mats, false));

      const lit = new Set<string>();
      const ride: THREE.Vector3[] = [];
      route.path.forEach(([station, line], i) => {
        lit.add(station);
        const [previous, previousLine] = route.path[i - 1] ?? [];
        if (previousLine !== line) return;
        const key = `${previous}|${station}|${line}`;
        const back = `${station}|${previous}|${line}`;
        lit.add(pieces.has(key) ? key : back);
        ride.push(...(pieces.get(key)?.points ?? [...pieces.get(back)!.points].reverse()));
      });

      const tl = gsap.timeline();
      trip = tl;
      // 1. Show the search spreading out, in the order the C++ settled each stop
      route.steps.forEach(({ station }, i) => {
        const lid = lids.get(station);
        if (lid) tl.call(() => { lid.color.set('#16181b'); lid.emissive.set('#16181b'); }, [], i * 0.045);
      });
      // 2. Fade everything that isn't on the route
      tl.call(() => {
        lids.forEach((lid) => { lid.color.set('#ffffff'); lid.emissive.set('#ffffff'); });
        faders.forEach((mats, key) => fade(key, mats, !lit.has(key)));
      }, [], route.steps.length * 0.045 + 0.2);
      // 3. Run the express
      const track = new Track(ride);
      const head = { d: 0 };
      tl.call(() => { express.group.visible = true; });
      tl.to(head, {
        d: track.length, duration: THREE.MathUtils.clamp(track.length / (portrait ? 260 : 480), 0.9, 3.4), ease: 'power2.inOut',
        onStart: () => express.place(track, 0), onUpdate: () => express.place(track, head.d)
      });
      // 4. Celebrate the arrival
      const end = stands.get(route.path[route.path.length - 1][0])!;
      tl.call(() => { ring.position.copy(end.position); ring.position.y += 2; });
      tl.fromTo(ring.scale, { x: 0.6, y: 0.6 }, { x: 2.4, y: 2.4, duration: 0.9, ease: 'power2.out' }, '<');
      tl.fromTo(ringMat, { opacity: 0.55 }, { opacity: 0, duration: 0.9 }, '<');
      const model = end.getObjectByName('model');
      if (model) tl.fromTo(model.position, { y: 6 * k }, { y: 24 * k, duration: 0.25, yoyo: true, repeat: 3, ease: 'power2.out' }, '<');
    },
    destroy() {
      trip?.kill();
      renderer.setAnimationLoop(null);
      events.abort();
      seen.disconnect();
      resized.disconnect();
      gsap.killTweensOf(view);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) { o.geometry.dispose(); ([] as THREE.Material[]).concat(o.material).forEach((m) => m.dispose()); }
      });
      renderer.dispose();
      host.replaceChildren();
    }
  };
};
