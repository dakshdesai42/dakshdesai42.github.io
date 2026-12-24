import gsap from 'gsap';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { $, calm } from '../dom';
import { INK, RED, WHITE, YELLOW } from '../palette';
import type { Solver } from '../router';
import { block, mesh, plastic, type Stage } from '../stage';

/* Pathfinder: a tray of hills. Dijkstra, in Pathfinder's own C++, finds the
   cheapest way for the ball to reach the flag. */

export const LEVELS = 6;
export const CLIMB = 3;
const TILE = 44;
const RISE = 17;
const FOOT = 34; // how far tiles reach down into the tray
const TALL = LEVELS * RISE + FOOT;

export const makeHills = (cols: number, rows: number, random = Math.random) => {
  const bumps = Array.from({ length: Math.round(cols / 2.6) }, () => ({ x: random() * cols, y: random() * rows, r: 1.3 + random() * 1.5, h: 3 + random() * 4 }));
  const heights = Array.from({ length: cols * rows }, (_, i) => {
    const [x, y] = [i % cols, Math.floor(i / cols)];
    return bumps.reduce((sum, b) => sum + b.h * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r)), 0);
  });
  const peak = Math.max(...heights);
  return heights.map((h) => Math.round((h / peak) ** 1.15 * LEVELS));
};

export const hillEdges = (hills: number[], cols: number) => {
  const edges: number[] = [];
  const cost = (a: number, b: number) => 1 + CLIMB * Math.abs(hills[a] - hills[b]);
  hills.forEach((_, n) => {
    if ((n + 1) % cols) edges.push(n, n + 1, cost(n, n + 1));
    if (n + cols < hills.length) edges.push(n, n + cols, cost(n, n + cols));
  });
  return Int32Array.from(edges);
};

export const initHills = (stage: Stage, solve: Solver) => {
  const box = $('hills');
  const narrow = innerWidth < 760;
  const [cols, rows] = narrow ? [9, 9] : [19, 9];
  const count = cols * rows;
  const group = new THREE.Group();
  group.rotation.set(0.86, narrow ? -0.3 : -0.12, 0, 'XYZ');
  const at = (n: number) => [(n % cols - (cols - 1) / 2) * TILE, (Math.floor(n / cols) - (rows - 1) / 2) * TILE] as const;

  const tray = block(cols * TILE + 40, 60, rows * TILE + 40, 22, plastic(RED), 0, -34);
  const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(TILE - 2, TALL, TILE - 2, 4, 8), plastic(WHITE, { roughness: 0.4 }), count);
  tiles.castShadow = tiles.receiveShadow = true;
  tiles.frustumCulled = false;
  const ball = mesh(new THREE.SphereGeometry(16, 32, 24), plastic(RED, { roughness: 0.2 }));
  const flag = new THREE.Group();
  flag.add(mesh(new THREE.CapsuleGeometry(3, 62, 6, 12), plastic(INK), 0, 34), block(38, 25, 5, 4, plastic(RED), 20, 54));
  group.add(tray, tiles, ball, flag);

  const low = new THREE.Color('#2b5bff');
  const middle = new THREE.Color('#38c6ff');
  const high = new THREE.Color('#ffffff');
  const lit = new THREE.Color(YELLOW);
  const seen = new THREE.Color('#ff9fd0');
  let hills: number[] = [];
  let edges = new Int32Array();
  let here = 0;
  let busy: gsap.core.Timeline | null = null;
  const paint = Array.from({ length: count }, () => new THREE.Color());
  const lift: Record<number, number> = {};
  const flatten = () => { for (let n = 0; n < count; n++) lift[n] = 0; };
  flatten();
  const ground = (n: number) => {
    const t = hills[n] / LEVELS * 2;
    return t < 1 ? low.clone().lerp(middle, t) : middle.clone().lerp(high, t - 1);
  };
  const top = (n: number) => hills[n] * RISE;

  const matrix = new THREE.Matrix4();
  const draw = () => {
    for (let n = 0; n < count; n++) {
      const [x, z] = at(n);
      // Stand each tile on the tray and stretch it up to its height
      const tall = top(n) + lift[n] + FOOT;
      tiles.setMatrixAt(n, matrix.makeScale(1, tall / TALL, 1).setPosition(x, tall / 2 - FOOT, z));
      tiles.setColorAt(n, paint[n]);
    }
    tiles.instanceMatrix.needsUpdate = true;
    tiles.instanceColor!.needsUpdate = true;
  };
  const stand = (thing: THREE.Object3D, n: number, up = 0) => { const [x, z] = at(n); thing.position.set(x, top(n) + up, z); };

  const go = (goal: number, animate: boolean) => {
    if (goal === here) return;
    busy?.kill();
    flatten();
    const began = performance.now();
    const { dist, parent } = solve(count, edges, here, goal);
    const took = performance.now() - began;
    const path = [goal];
    while (path[0] !== here) path.unshift(parent[path[0]]);
    const checked = [...hills.keys()].filter((n) => dist[n] >= 0 && dist[n] <= dist[goal]).sort((a, b) => dist[a] - dist[b]);
    $('hills-out').textContent = `Cheapest route: ${path.length - 1} steps, cost ${dist[goal]}. The C++ checked ${checked.length} of ${count} tiles in ${took < 0.1 ? 'under 0.1' : took.toFixed(1)} ms.`;

    stand(flag, goal);
    paint.forEach((c, n) => c.copy(ground(n)));
    here = goal;
    if (!animate) {
      path.forEach((n) => paint[n].copy(lit));
      stand(ball, goal, 16);
      draw();
      return stage.wake(0.1);
    }

    const spread = Math.min(1.1, checked.length * 0.012);
    const tl = gsap.timeline({ onUpdate: draw });
    busy = tl;
    gsap.fromTo(flag.scale, { y: 0.2 }, { y: 1, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
    // The search spreads out in the order tiles were reached
    checked.forEach((n, i) => {
      const t = (i / checked.length) * spread;
      tl.to(paint[n], { r: seen.r, g: seen.g, b: seen.b, duration: 0.12 }, t);
      tl.to(lift, { [n]: 9, duration: 0.12, yoyo: true, repeat: 1 }, t);
      tl.to(paint[n], { ...ground(n), duration: 0.5 }, spread + 0.25);
    });
    path.forEach((n, i) => { tl.to(paint[n], { r: lit.r, g: lit.g, b: lit.b, duration: 0.15 }, spread + 0.3 + i * 0.03); });
    path.slice(1).forEach((n, i) => {
      const [x, z] = at(n);
      const t = spread + 0.55 + i * 0.13;
      const y = top(n) + 16;
      const from = top(path[i]) + 16;
      tl.to(ball.position, { x, z, duration: 0.13, ease: 'none' }, t);
      tl.to(ball.position, { keyframes: [{ y: Math.max(y, from) + 9, duration: 0.065, ease: 'power1.out' }, { y, duration: 0.065, ease: 'power1.in' }] }, t);
    });
    stage.wake(tl.duration() + 0.3);
  };

  const farthest = () => [...hills.keys()].reduce((best, n) => {
    const d = (m: number) => Math.hypot(m % cols - here % cols, Math.floor(m / cols) - Math.floor(here / cols));
    return d(n) > d(best) ? n : best;
  }, 0);
  const reset = (animate: boolean, random?: () => number) => {
    hills = makeHills(cols, rows, random);
    edges = hillEdges(hills, cols);
    here = (rows - 2) * cols + 1;
    stand(ball, here, 16);
    paint.forEach((c, n) => c.copy(ground(n)));
    draw();
    go(cols * 2 - 2, animate);
  };

  box.addEventListener('pointerup', (e) => {
    const id = stage.hit(e, [tiles])?.instanceId;
    if (id !== undefined) go(id, !calm);
  });
  $('hills-new').addEventListener('click', () => reset(!calm));
  $('hills-far').addEventListener('click', () => go(farthest(), !calm));

  let seed = 11;
  reset(false, () => (seed = (seed * 48271) % 2147483647) / 2147483647);
  stage.add(box, {
    size: narrow ? [570, 560] : [cols * TILE + 210, 450], group,
    enter: () => { here = (rows - 2) * cols + 1; stand(ball, here, 16); go(cols * 2 - 2, !calm); }
  });
};
