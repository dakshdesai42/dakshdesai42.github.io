import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { calm } from './dom';

/* Split-flap text, like a departures board */
const DRUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
// What each cell should end up saying, in case it is flipped again mid-flip
const flipping = new WeakMap<HTMLElement, string>();
const flips = new WeakMap<HTMLElement, object>();
export const flap = (node: HTMLElement, delay = 0) => {
  const text = flipping.get(node) ?? node.textContent ?? '';
  if (calm || !text) return;
  flipping.set(node, text);
  const state = { shown: 0 };
  flips.set(node, state);
  const paint = () => {
    if (flips.get(node) !== state) return; // a newer flip took over
    const done = Math.floor(state.shown);
    node.textContent = [...text].map((c, i) =>
      (i < done || c === ' ' ? c : DRUM[Math.floor(Math.random() * DRUM.length)])).join('');
  };
  gsap.to(state, { shown: text.length, delay, duration: 0.25 + text.length * 0.025, ease: 'none', onUpdate: paint, onComplete: () => { if (flips.get(node) === state) { node.textContent = text; flipping.delete(node); } } });
};

/* The name: letters rise in, then thin out under the pointer (one variable font) */
const initName = async () => {
  const h1 = document.querySelector<HTMLElement>('h1')!;
  await document.fonts.ready;
  const letters = [...h1.textContent!].map((c) => {
    const span = document.createElement('span');
    span.textContent = c === ' ' ? '\u00a0' : c;
    return span;
  });
  const plain = document.createElement('span');
  plain.className = 'sr-only';
  plain.textContent = h1.textContent;
  const show = document.createElement('span');
  show.className = 'letters';
  show.ariaHidden = 'true';
  show.append(...letters);
  h1.replaceChildren(plain, show);

  // Lock each letter's width so the line doesn't shift as weights change
  const size = parseFloat(getComputedStyle(h1).fontSize);
  const widths = letters.map((l) => l.getBoundingClientRect().width / size);
  letters.forEach((l, i) => { l.style.width = `${widths[i]}em`; });

  gsap.from(letters, { yPercent: 60, opacity: 0, duration: 0.7, stagger: 0.035, ease: 'back.out(1.8)', clearProps: 'transform,opacity' });
  if (!matchMedia('(hover: hover)').matches) return;
  document.addEventListener('pointermove', (e) => {
    const box = h1.getBoundingClientRect();
    if (box.bottom < 0) return;
    letters.forEach((l) => {
      const r = l.getBoundingClientRect();
      const near = Math.max(0, 1 - Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (box.height * 1.7));
      l.style.fontVariationSettings = `"wght" ${Math.round(800 - 620 * near)}`;
    });
  }, { passive: true });
};

export const initMotion = () => {
  if (calm) return;
  gsap.registerPlugin(ScrollTrigger);
  initName();

  document.querySelectorAll<HTMLElement>('.line').forEach((line) => {
    // The bullet rolls in along the sign and uncovers the name
    gsap.timeline({ scrollTrigger: { trigger: line, start: 'top 82%', once: true } })
      .from(line.querySelector('.sign .bullet'), { x: () => -innerWidth * 0.3, rotation: -540, duration: 1, ease: 'power3.out' })
      .fromTo(line.querySelector('.sign h2'), { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -5% -20% 0)', duration: 0.8, ease: 'power2.inOut' }, 0.2)
      .from(line.querySelector('.sign p'), { opacity: 0, y: 14, duration: 0.5 }, 0.6);

    // The track is laid as you scroll, with a train at its head
    const stops = line.querySelector<HTMLElement>('.stops')!;
    const items = [...stops.children] as HTMLElement[];
    stops.classList.add('laying');
    ScrollTrigger.create({
      trigger: stops, start: 'top 72%', end: 'bottom 60%', scrub: 0.5,
      animation: gsap.fromTo(stops, { '--fill': 0 }, {
        '--fill': 1, ease: 'none',
        onUpdate() {
          const y = Number(gsap.getProperty(stops, '--fill')) * stops.offsetHeight;
          items.forEach((item) => item.classList.toggle('reached', item.offsetTop + item.offsetHeight / 2 <= y));
        }
      })
    });
  });

  gsap.utils.toArray<HTMLElement>('.demo, .board, figure').forEach((box) => {
    gsap.from(box, { y: 48, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: box, start: 'top 88%', once: true } });
  });

  const board = document.getElementById('board')!;
  ScrollTrigger.create({
    trigger: board, start: 'top 80%', once: true,
    onEnter: () => board.querySelectorAll<HTMLElement>('td').forEach((cell, i) => flap(cell, Math.floor(i / 4) * 0.05))
  });

  // Late-loading fonts and the 3D map change heights above these triggers
  document.fonts.ready.then(() => ScrollTrigger.refresh());
};
