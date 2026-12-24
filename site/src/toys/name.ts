import gsap from 'gsap';
import { Chain, Circle, Edge, Vec2, World, type Body } from 'planck';
import * as THREE from 'three';
import { calm } from '../dom';
import { BLUE, GREEN, INK, RED, WHITE, YELLOW } from '../palette';
import { mesh, plastic, type Stage, type Toy } from '../stage';
import outlines from './letters.json';

/* My name as big solid letters, with a bucket of balls poured over it. */

type Outline = number[][];
const M = 50; // pixels per metre in the physics world
const DEPTH = 0.24;
const BEVEL = 0.026;

const trace = <T extends THREE.Path>(path: T, outline: Outline) => {
  outline.forEach((p, i) => {
    const [a, b, c, d, e, f] = p.map((v) => v / 1000);
    if (!i) path.moveTo(a, b);
    else if (p.length === 2) path.lineTo(a, b);
    else path.bezierCurveTo(a, b, c, d, e, f);
  });
  return path;
};

export const createName = (stage: Stage, box: HTMLElement): Toy => {
  const group = new THREE.Group();
  const red = plastic(RED, { roughness: 0.25 });
  const shelf = mesh(new THREE.BoxGeometry(1, 26, 170), plastic(WHITE));
  shelf.castShadow = false;
  group.add(shelf);

  const letters = ['Daksh', 'Desai'].flatMap((word, row) => {
    let x = 0;
    return [...word].map((c) => {
      const glyph = outlines[c as keyof typeof outlines];
      const shapes = glyph.solid.map((o) => trace(new THREE.Shape(), o));
      shapes[0].holes.push(...glyph.holes.map((o) => trace(new THREE.Path(), o)));
      const geometry = new THREE.ExtrudeGeometry(shapes, {
        depth: DEPTH - 2 * BEVEL, bevelSize: BEVEL, bevelThickness: BEVEL, bevelOffset: -BEVEL / 3, bevelSegments: 6, curveSegments: 14
      });
      geometry.translate(-glyph.width / 2000, 0, -DEPTH / 2 + BEVEL);
      const letter = { mesh: mesh(geometry, red), row, x: x + glyph.width / 2000, half: glyph.width / 2000, loops: shapes.map((s) => s.getPoints(4)) };
      x += glyph.width / 1000;
      group.add(letter.mesh);
      return letter;
    });
  });

  const MAX = innerWidth < 760 ? 60 : 130;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), plastic(WHITE, { roughness: 0.2 }), MAX);
  balls.castShadow = balls.receiveShadow = true;
  balls.frustumCulled = false;
  const colors = [YELLOW, BLUE, WHITE, YELLOW, GREEN, INK, BLUE].map((c) => new THREE.Color(c));
  for (let i = 0; i < MAX; i++) balls.setColorAt(i, colors[i % colors.length]);
  balls.count = 0;
  group.add(balls);

  let world: World;
  let bodies: { body: Body; r: number }[] = [];
  let finger: Body;
  let [width, height, size, left, due, still] = [0, 0, 0, 0, 0, 0];
  const place = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const forward = new THREE.Vector3(0, 0, 1);

  const drop = () => {
    const r = size * gsap.utils.random(0.04, 0.085);
    const body = world.createBody({
      type: 'dynamic', linearDamping: 0.5,
      position: new Vec2((left + Math.random() * size * 2.9) / M, (height / 2 + 60 + Math.random() * 160) / M),
      linearVelocity: new Vec2(gsap.utils.random(-1.5, 1.5), -4)
    });
    body.createFixture({ shape: new Circle(r / M), density: 1, friction: 0.25, restitution: 0.42 });
    bodies.push({ body, r });
  };

  const step = (dt: number) => {
    if (bodies.length < MAX && (due -= dt) < 0) { drop(); due = calm ? 0.01 : 0.022; }
    world.step(1 / 60, 6, 2);
  };

  const show = () => {
    balls.count = bodies.length;
    bodies.forEach(({ body, r }, i) => {
      const p = body.getPosition();
      spin.setFromAxisAngle(forward, body.getAngle());
      // Spread the balls a little in depth so the pile doesn't look flat
      place.compose(new THREE.Vector3(p.x * M, p.y * M, ((i * 37) % 60) - 20), spin, new THREE.Vector3(r, r, r));
      balls.setMatrixAt(i, place);
    });
    balls.instanceMatrix.needsUpdate = true;
  };

  const push = (e: PointerEvent, strength: number) => {
    const r = box.getBoundingClientRect();
    const at = new Vec2((e.clientX - r.left - r.width / 2) / M, -(e.clientY - r.top - r.height / 2) / M);
    finger.setTransform(at, 0);
    if (!strength) return;
    bodies.forEach(({ body }) => {
      const away = Vec2.sub(body.getPosition(), at);
      const force = Math.max(0, 1 - away.length() / (size * 1.1 / M)) * strength;
      if (!force) return;
      away.normalize();
      body.setAwake(true);
      body.setLinearVelocity(Vec2.add(body.getLinearVelocity(), new Vec2(away.x * force, Math.abs(away.y) * force + force * 0.8)));
    });
  };

  box.addEventListener('pointermove', (e) => { if (world && e.pointerType === 'mouse') { push(e, 0); still = 0; } });
  box.addEventListener('pointerleave', () => finger?.setTransform(new Vec2(0, 999), 0));
  box.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a')) return;
    push(e, 9);
    still = 0;
    const letter = letters.find((l) => l.mesh === stage.hit(e, [l.mesh])?.object);
    if (letter && !calm) {
      gsap.timeline()
        .to(letter.mesh.scale, { y: size * 0.78, x: size * 1.1, duration: 0.09, ease: 'power2.out' })
        .to(letter.mesh.scale, { y: size, x: size, duration: 0.9, ease: 'elastic.out(1.1, 0.35)' });
      stage.wake(1.1);
    }
  });

  let slack = 0;
  return {
    group,
    layout(w, h) {
      if (w === width && h === height) return;
      [width, height] = [w, h];
      const margin = Math.max(16, Math.min(64, w * 0.05), (w - 1240) / 2);
      const wide = w > 760;
      size = Math.min((wide ? 0.67 : 1) * (w - margin * 2) / 2.87, (h - 70) / 1.62);
      left = -w / 2 + margin;
      const floor = -h / 2 + 26;
      shelf.scale.x = w * 1.3;
      shelf.position.y = floor - 13;

      world = new World({ gravity: new Vec2(0, -22), allowSleep: true, continuousPhysics: false }); // balls fall slowly enough not to need it
      const ground = world.createBody();
      const [l, r, f] = [-w / 2 / M, w / 2 / M, floor / M];
      ground.createFixture({ shape: new Edge(new Vec2(l, f), new Vec2(r, f)), friction: 0.5, restitution: 0.3 });
      ground.createFixture({ shape: new Edge(new Vec2(l, f), new Vec2(l, 60)) });
      ground.createFixture({ shape: new Edge(new Vec2(r, f), new Vec2(r, 60)) });
      letters.forEach((letter) => {
        const x = left + letter.x * size;
        const y = floor + (letter.row ? 0.012 : 0.79) * size;
        letter.mesh.position.set(x, y, 0);
        letter.mesh.scale.setScalar(size);
        letter.loops.forEach((loop) => {
          const points = loop.map((p) => new Vec2((x + (p.x - letter.half) * size) / M, (y + p.y * size) / M));
          const clean = points.filter((p, i) => Vec2.distance(p, points[(i + 1) % points.length]) > 0.02);
          ground.createFixture({ shape: new Chain(clean, true), friction: 0.2, restitution: 0.35 });
        });
      });
      finger = world.createBody({ type: 'kinematic', position: new Vec2(0, 999) });
      finger.createFixture({ shape: new Circle(size * 0.12 / M) });
      bodies = [];
      still = 0;
      if (calm) for (let i = 0; i < 480; i++) step(1 / 60);
      show();
    },
    enter() {
      if (calm) return;
      letters.forEach(({ mesh: m, row }, i) => {
        gsap.from(m.position, { y: m.position.y + height, duration: 0.75, delay: (row ? 0 : 0.3) + (i % 5) * 0.06, ease: 'bounce.out' });
      });
      due = 0.9;
    },
    update(dt) {
      if (still > 1) return false;
      slack = Math.min(slack + dt, 0.05);
      while (slack >= 1 / 60) { step(1 / 60); slack -= 1 / 60; }
      show();
      still = bodies.length === MAX && bodies.every(({ body }) => !body.isAwake() || body.getLinearVelocity().length() < 0.06) ? still + dt : 0;
      return true;
    }
  };
};
