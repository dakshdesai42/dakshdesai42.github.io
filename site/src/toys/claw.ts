import gsap from 'gsap';
import { Circle, Edge, Vec2, World, type Body } from 'planck';
import * as THREE from 'three';
import { $, calm } from '../dom';
import { BLUE, GREEN, INK, PINK, RED, VIOLET, WHITE, YELLOW } from '../palette';
import { block, mesh, plastic, type Stage } from '../stage';

/* OpenClaw Studio: a claw machine. Each capsule holds one of the app's three
   agent templates (names and permissions from apps/api/src/templates.ts). */

const TEMPLATES = [
  { name: 'Inbox Summarizer', does: 'summarizes your email threads and drafts replies', may: 'read emails, draft replies and send notifications', color: PINK },
  { name: 'Research Agent', does: 'gathers and summarizes what the web says about a topic', may: 'search the web and send notifications', color: YELLOW },
  { name: 'Daily Planner', does: 'plans your day and manages calendar events', may: 'read your calendar and send notifications. Changing the calendar stays locked until you allow it', color: GREEN }
];
const M = 50;
const R = 35;
const [FLOOR, SIDE, CHUTE, RAIL] = [-196, 192, -92, 196];
const HOME = -142;
const WALL = 150; // between the pile and the prize chute
const HANG = 62; // from the trolley down to the middle of a held capsule

export const initClaw = (stage: Stage) => {
  const group = new THREE.Group();
  group.rotation.set(0.1, -0.2, 0);
  const claws = plastic(RED, { roughness: 0.25 });
  const [frame, white, ink, blue] = [VIOLET, WHITE, INK, BLUE].map((c) => plastic(c));

  // Cabinet
  group.add(
    block(440, 74, 200, 20, frame, 0, FLOOR - 37), block(440, 58, 200, 20, frame, 0, RAIL + 52),
    block(410, 420, 12, 6, plastic('#cbbcff', { roughness: 0.6 }), 0, 10, -92),
    block(180, 34, 14, 10, white, 80, FLOOR - 36, 100), block(84, 44, 14, 10, ink, HOME, FLOOR - 38, 98),
    block(9, WALL, 150, 4, blue, CHUTE, FLOOR + WALL / 2)
  );
  [-1, 1].forEach((x) => [-1, 1].forEach((z) => group.add(block(20, 440, 20, 8, frame, x * 206, 10, z * 84))));

  // Claw
  const trolley = new THREE.Group();
  const cable = mesh(new THREE.CylinderGeometry(3, 3, 1, 12), ink);
  const hand = new THREE.Group();
  trolley.add(block(58, 22, 58, 9, ink), cable, hand);
  hand.add(mesh(new THREE.CapsuleGeometry(13, 10, 8, 20), claws, 0, -18));
  const fingers = [0.3, 2.394, 4.488].map((turn) => {
    const arm = new THREE.Group();
    const finger = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([[0, 0], [30, -10], [42, -38], [30, -66], [10, -76]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    finger.add(mesh(new THREE.TubeGeometry(curve, 24, 5.5, 12), claws), mesh(new THREE.SphereGeometry(5.5, 12, 10), claws, 10, -76));
    arm.rotation.y = turn;
    arm.position.y = -18;
    arm.add(finger);
    hand.add(arm);
    return finger;
  });
  group.add(trolley);
  const claw = { x: 60, drop: 0, open: 0.42 };
  const pose = () => {
    trolley.position.set(claw.x, RAIL, 0);
    hand.position.y = -claw.drop;
    cable.scale.y = claw.drop + 20;
    cable.position.y = -(claw.drop + 20) / 2;
    fingers.forEach((f) => { f.rotation.z = claw.open; });
  };
  pose();

  // Capsules
  const world = new World({ gravity: new Vec2(0, -16), allowSleep: true });
  const ground = world.createBody();
  const wall = (x1: number, y1: number, x2: number, y2: number) =>
    ground.createFixture({ shape: new Edge(new Vec2(x1 / M, y1 / M), new Vec2(x2 / M, y2 / M)), friction: 0.5, restitution: 0.2 });
  wall(-SIDE, FLOOR, SIDE, FLOOR);
  wall(-SIDE, FLOOR, -SIDE, 900);
  wall(SIDE, FLOOR, SIDE, 900);
  wall(CHUTE - 4, FLOOR, CHUTE - 4, FLOOR + WALL);
  wall(CHUTE + 4, FLOOR, CHUTE + 4, FLOOR + WALL);
  wall(CHUTE - 4, FLOOR + WALL, CHUTE + 4, FLOOR + WALL);

  const dome = new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const band = new THREE.TorusGeometry(R, 3.4, 12, 40).rotateX(Math.PI / 2);
  const capsules = Array.from({ length: 9 }, (_, i) => {
    const template = TEMPLATES[i % 3];
    const shell = new THREE.Group();
    const lower = mesh(dome, white);
    lower.rotation.x = Math.PI;
    shell.add(mesh(dome, plastic(template.color, { roughness: 0.2 })), lower, mesh(band, ink));
    group.add(shell);
    const body = world.createBody({ type: 'dynamic', angularDamping: 1.5, position: new Vec2((-40 + (i % 3) * 82 + i * 3) / M, (FLOOR + 50 + Math.floor(i / 3) * 78) / M), angle: i * 1.3 });
    body.createFixture({ shape: new Circle(R / M), density: 1, friction: 0.08, restitution: 0.2 });
    return { template, shell, body };
  });
  type Capsule = (typeof capsules)[number];
  for (let i = 0; i < 400; i++) world.step(1 / 60);

  let held: Capsule | null = null;
  let landing: Capsule | null = null;
  let playing = false;
  const spots = (c: Capsule) => ({ x: c.body.getPosition().x * M, y: c.body.getPosition().y * M });
  const hold = (body: Body) => {
    body.setTransform(new Vec2(claw.x / M, (RAIL - claw.drop - HANG) / M), body.getAngle());
    body.setLinearVelocity(new Vec2(0, 0));
  };
  const show = () => capsules.forEach(({ shell, body }) => {
    const p = body.getPosition();
    shell.position.set(p.x * M, p.y * M, 0);
    shell.rotation.z = body.getAngle();
  });
  show();

  const say = (text: string) => { $('claw-out').textContent = text; };
  const slider = $<HTMLInputElement>('claw-x');
  const button = $<HTMLButtonElement>('claw-go');

  const grab = () => {
    if (playing) return;
    playing = true;
    button.disabled = true;
    const under = capsules.filter((c) => spots(c).x > CHUTE && Math.abs(spots(c).x - claw.x) < R * 1.05).sort((a, b) => spots(b).y - spots(a).y)[0];
    const depth = RAIL - HANG - (under ? spots(under).y : FLOOR + R);
    say('Going down…');
    const tl = gsap.timeline({ onUpdate: pose });
    if (calm) tl.timeScale(4);
    tl.to(claw, { open: 0.62, duration: 0.25 })
      .to(claw, { drop: depth, duration: 1, ease: 'power1.inOut' })
      .to(claw, { open: under ? 0.06 : -0.12, duration: 0.3 })
      .call(() => {
        if (!under) return;
        held = under;
        held.body.setType('kinematic');
      })
      .to(claw, { drop: 0, duration: 1, ease: 'power1.inOut' })
      .to(claw, { x: under ? HOME : claw.x, duration: under ? 0.9 : 0, ease: 'power2.inOut' })
      .to(claw, { open: 0.62, duration: 0.2 })
      .call(() => {
        if (!held) { say('Nothing there. Move the claw over a capsule and try again.'); return finish(); }
        const prize = held;
        held = null;
        hold(prize.body); // on a slow frame the claw can be ahead of the physics
        prize.body.setType('dynamic');
        prize.body.setAwake(true);
        const { name, does, may } = prize.template;
        say(`You got the ${name}. It ${does}. It may ${may}.`);
        landing = prize;
      });
  };
  // Once the prize is down the chute, pop it and drop a fresh capsule in at the top
  const pop = (prize: Capsule, then?: () => void) => {
    gsap.to(prize.shell.scale, { x: 0.001, y: 0.001, z: 0.001, delay: 0.4, duration: 0.3, ease: 'back.in(2)', onComplete: () => {
      prize.body.setTransform(new Vec2(gsap.utils.random(-30, 140) / M, 330 / M), 0);
      prize.body.setLinearVelocity(new Vec2(0, 0));
      prize.body.setAwake(true);
      prize.shell.scale.setScalar(1);
      then?.();
    } });
  };
  const land = () => {
    pop(landing!, finish);
    // Anything else that found its way into the chute goes back on the pile too
    capsules.filter((c) => c !== landing && spots(c).x < CHUTE).forEach((c) => pop(c));
    landing = null;
  };
  const finish = () => {
    gsap.to(claw, { x: Number(slider.value), open: 0.42, duration: 0.6, ease: 'power2.inOut', onUpdate: pose, onComplete: () => { playing = false; button.disabled = false; } });
    stage.wake(1);
  };
  const move = (x: number) => {
    if (playing) return;
    const to = gsap.utils.clamp(CHUTE + 34, SIDE - 30, x);
    slider.value = String(to);
    gsap.to(claw, { x: to, duration: calm ? 0 : 0.25, onUpdate: pose, overwrite: true });
    stage.wake(0.4);
  };
  slider.min = String(CHUTE + 34);
  slider.max = String(SIDE - 30);
  slider.value = String(claw.x);
  slider.addEventListener('input', () => move(Number(slider.value)));
  button.addEventListener('click', grab);
  const box = $('claw');
  const aim = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    move((e.clientX - r.left - r.width / 2) / Math.min(r.width / 500, r.height / 580));
  };
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); });
  box.addEventListener('pointerdown', aim);
  box.addEventListener('click', (e) => { if ((e as PointerEvent).pointerType === 'mouse') grab(); });

  let slack = 0;
  stage.add(box, {
    size: [500, 580], group,
    update(dt) {
      const moving = playing || capsules.some(({ body }) => body.isAwake());
      if (!moving) return false;
      slack = Math.min(slack + dt, 0.05);
      while (slack >= 1 / 60) {
        if (held) hold(held.body);
        world.step(1 / 60);
        slack -= 1 / 60;
      }
      if (held) hold(held.body);
      // Dropped, and no longer moving
      if (landing && spots(landing).y < RAIL - HANG - 20 && landing.body.getLinearVelocity().length() < 0.3) land();
      show();
      return true;
    }
  });
};
