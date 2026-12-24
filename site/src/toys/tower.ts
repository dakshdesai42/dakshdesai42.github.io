import gsap from 'gsap';
import * as THREE from 'three';
import { $, calm } from '../dom';
import { WHITE } from '../palette';
import { block, plastic, type Stage } from '../stage';

/* Accountability Arena: a streak you stack. Scoring is the app's own default:
   10 points per check-in, plus 5 for every day already in the streak. */

export const pointsFor = (day: number) => 10 + 5 * (day - 1);
const [H, D] = [46, 170];
const START = 230;
const SWING = 215;
const color = (day: number) => new THREE.Color().setHSL(((48 - day * 13) % 360 + 360) % 360 / 360, 1, 0.56);

interface Slab { mesh: THREE.Mesh; x: number; w: number }

export const initTower = (stage: Stage) => {
  const group = new THREE.Group();
  group.rotation.set(0.38, -0.5, 0);
  const pile = new THREE.Group();
  group.add(pile);
  pile.add(block(330, 60, 230, 24, plastic(WHITE), 0, -30));

  let slabs: Slab[] = [];
  let slider: Slab | null = null;
  let scraps: { mesh: THREE.Mesh; vx: number; vy: number; spin: number }[] = [];
  let [day, points, clock, best] = [0, 0, 0, 0];

  const slab = (x: number, w: number, n: number): Slab => {
    const m = block(w, H - 2, D, 10, plastic(color(n), { roughness: 0.25 }), x, n * H - H / 2);
    pile.add(m);
    return { mesh: m, x, w };
  };
  const settle = () => {
    const y = -165 - Math.max(0, day - 4) * H;
    gsap.to(pile.position, { y, duration: calm ? 0 : 0.4, ease: 'power2.out', overwrite: true });
    stage.wake(0.5);
  };
  const out = (text: string) => { $('tower-out').textContent = text; };
  const button = $<HTMLButtonElement>('checkin');

  const next = () => {
    const under = slabs[slabs.length - 1];
    clock = 0;
    slider = slab(-SWING, under?.w ?? START, day + 1);
  };
  const start = () => {
    slabs.forEach((s) => s.mesh.removeFromParent());
    slabs = [];
    [day, points] = [0, 0];
    button.textContent = 'Check in';
    out('Check in when the block lines up with the one below.');
    settle();
    next();
  };
  const fall = (m: THREE.Mesh, side: number) => scraps.push({ mesh: m, vx: side * 90, vy: 60, spin: -side * 2.4 });

  const checkIn = () => {
    if (!slider) return start();
    const top = slabs[slabs.length - 1] ?? { x: 0, w: START };
    const { mesh: m, x, w } = slider;
    const off = x - top.x;
    const overlap = w - Math.abs(off);
    if (overlap <= 4) {
      fall(m, Math.sign(off));
      slider = null;
      best = Math.max(best, day);
      button.textContent = 'Start a new streak';
      return out(day
        ? `You missed. Your streak ended at ${day} ${day === 1 ? 'day' : 'days'} with ${points} points. Best so far: ${best}.`
        : 'You missed the first day. Try again.');
    }
    day++;
    points += pointsFor(day);
    if (Math.abs(off) < 9) {
      // Close enough: line it up and keep the full width
      m.position.x = top.x;
      slabs.push({ mesh: m, x: top.x, w });
      gsap.fromTo(m.scale, { x: 1.12, z: 1.12 }, { x: 1, z: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    } else {
      m.removeFromParent();
      const middle = top.x + off / 2;
      slabs.push(slab(middle, overlap, day));
      const cut = Math.abs(off);
      const side = Math.sign(off);
      const scrap = slab(middle + side * (overlap / 2 + cut / 2), cut, day);
      fall(scrap.mesh, side);
    }
    out(`Day ${day}: +${pointsFor(day)} points, ${points} in total.${day === 7 ? ' Seven days earns the Week Warrior badge.' : ''}`);
    settle();
    next();
  };

  // A few days already stacked, until someone starts their own streak
  [[0, 230], [8, 214], [2, 200], [-6, 184], [0, 172]].forEach(([x, w], i) => slabs.push(slab(x, w, i + 1)));
  pile.position.y = -165;
  button.addEventListener('click', checkIn);
  $('tower').addEventListener('pointerdown', () => { if (slider) checkIn(); });

  stage.add($('tower'), {
    size: [560, 560], group,
    update(dt) {
      if (slider) {
        clock += dt * (1.5 + Math.min(day, 14) * 0.1);
        slider.x = -Math.cos(clock) * SWING;
        slider.mesh.position.x = slider.x;
      }
      scraps = scraps.filter((s) => {
        s.vy -= 1100 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.rotation.z += s.spin * dt;
        if (s.vy > -1300) return true;
        s.mesh.removeFromParent();
        return false;
      });
      return Boolean(slider || scraps.length);
    }
  });
};
