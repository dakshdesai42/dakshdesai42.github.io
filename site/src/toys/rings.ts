import gsap from 'gsap';
import * as THREE from 'three';
import { $, calm, el } from '../dom';
import { BLUE, INK, PINK, RED, WHITE, YELLOW } from '../palette';
import { settleUp } from '../settle';
import { block, mesh, plastic, type Stage, type Toy } from '../stage';

/* SpendWise: a ring stacker. Every ring is $10 somebody paid. */

const PEOPLE = ['Ana', 'Ben', 'Chloe', 'Dev'];
const START = [110, 20, 50, 0];
const RING = 25;
const TOP = 350;
const money = (dollars: number) => `$${dollars.toFixed(dollars % 1 ? 2 : 0)}`;

export const initRings = (stage: Stage | null) => {
  let paid = [...START];
  const pegs: THREE.Mesh[][] = PEOPLE.map(() => []);
  const group = new THREE.Group();
  const scene = new THREE.Group();
  group.add(scene);
  group.rotation.x = 0.32;
  scene.position.y = -175;

  const ringShape = new THREE.TorusGeometry(42, 14, 20, 48).rotateX(Math.PI / 2);
  const skins = [RED, YELLOW, BLUE, PINK].map((c) => plastic(c, { roughness: 0.25 }));
  const pegX = (peg: number) => (peg - 1.5) * 142;
  scene.add(block(590, 44, 170, 20, plastic(WHITE), 0, -22));
  PEOPLE.forEach((_, i) => scene.add(mesh(new THREE.CapsuleGeometry(11, 300, 8, 20), plastic(INK), pegX(i), 160)));

  const newRing = (peg: number) => {
    const ring = mesh(ringShape, skins[peg], pegX(peg), TOP + 60);
    ring.scale.setScalar(0.001);
    scene.add(ring);
    return ring;
  };

  // Match the pegs to the amounts, moving spare rings across before making new ones
  const arrange = (animate: boolean) => {
    const need = paid.map((dollars) => Math.ceil(dollars / 10 - 1e-6));
    const spare = pegs.flatMap((peg, i) => peg.splice(need[i]).reverse());
    let turn = 0;
    paid.forEach((dollars, i) => {
      while (pegs[i].length < need[i]) {
        const ring = spare.shift() ?? newRing(i);
        const level = pegs[i].push(ring) - 1;
        const y = 14 + level * RING;
        if (!animate) { ring.position.set(pegX(i), y, 0); ring.scale.setScalar(1); continue; }
        const delay = turn++ * 0.09;
        gsap.timeline({ delay })
          .to(ring.scale, { x: 1, y: 1, z: 1, duration: 0.2 }, 0)
          .to(ring.position, { y: TOP + 20, duration: 0.28, ease: 'power2.in' }, 0)
          .to(ring.position, { x: pegX(i), duration: 0.32, ease: 'power1.inOut' })
          .to(ring.position, { y, duration: 0.6, ease: 'bounce.out' });
        stage?.wake(delay + 1.8);
      }
      // Anything under $10 is a thinner ring on top
      pegs[i].forEach((ring, level) => {
        const part = level === need[i] - 1 ? dollars / 10 - level : 1;
        const thin = { y: part, duration: animate ? 0.3 : 0, delay: animate ? 1.2 + turn * 0.09 : 0, overwrite: false };
        gsap.to(ring.scale, thin);
      });
    });
    spare.forEach((ring) => {
      gsap.to(ring.scale, { x: 0.001, y: 0.001, z: 0.001, duration: animate ? 0.3 : 0, onComplete: () => { ring.removeFromParent(); } });
    });
    stage?.wake(turn * 0.09 + 2);
  };

  const cells = PEOPLE.map((name, i) => {
    const amount = el('b');
    const add = el('button', { type: 'button', className: 'add', ariaLabel: `${name} pays $10 more` }, '+$10');
    add.addEventListener('click', () => { paid[i] = Math.min(120, paid[i] + 10); refresh(); arrange(!calm); });
    $('people').append(el('div', {}, el('span', {}, name), amount, add));
    return { amount, add };
  });

  const refresh = (message = 'Press settle up to even things out.') => {
    cells.forEach(({ amount, add }, i) => {
      amount.textContent = money(paid[i]);
      add.disabled = paid[i] > 110;
    });
    $('settle-out').textContent = message;
  };

  $('settle').addEventListener('click', () => {
    const cents = paid.map((d) => Math.round(d * 100));
    const payments = settleUp(cents);
    payments.forEach((p) => { cents[p.from] += p.cents; cents[p.to] -= p.cents; });
    paid = cents.map((c) => c / 100);
    refresh(payments.length
      ? `${payments.map((p) => `${PEOPLE[p.from]} pays ${PEOPLE[p.to]} ${money(p.cents / 100)}`).join(', ')}. Everyone has now paid ${money(Math.max(...paid))}.`
      : 'Everyone is already even. Add a ring or two first.');
    arrange(!calm);
  });
  $('settle-reset').addEventListener('click', () => { paid = [...START]; refresh(); arrange(!calm); });

  refresh();
  arrange(false);
  stage?.add($('rings'), { size: [600, 500], group } satisfies Toy);
};
