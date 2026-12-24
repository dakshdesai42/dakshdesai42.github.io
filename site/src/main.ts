import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './styles.css';
import { $, calm } from './dom';
import type { Stage } from './stage';
import { loadPathfinder } from './router';
import { initDrawers } from './toys/drawers';
import { initRings } from './toys/rings';

const root = document.documentElement;

/* The page changes colour as each section reaches the middle of the screen */
gsap.registerPlugin(ScrollTrigger);
const rooms = [...document.querySelectorAll<HTMLElement>('[data-room]')];
const colors = rooms.map((room) => getComputedStyle(room).backgroundColor);
root.classList.add('melt');
document.body.style.backgroundColor = colors[0];
rooms.slice(1).forEach((room, i) => {
  const paint = (backgroundColor: string) => gsap.to(document.body, { backgroundColor, duration: calm ? 0 : 0.45, overwrite: true });
  ScrollTrigger.create({ trigger: room, start: 'top 55%', onEnter: () => paint(colors[i + 1]), onLeaveBack: () => paint(colors[i]) });
});

$('copy').addEventListener('click', async () => {
  const button = $('copy');
  try {
    await navigator.clipboard.writeText('ddesai35@asu.edu');
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Couldn’t copy, select it instead';
  }
  setTimeout(() => { button.textContent = 'Copy address'; }, 2500);
});

const start = async () => {
  await Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.ready]);
  let stage: Stage | null = null;
  try {
    const [{ Stage }, { createName }, { initHills }, { initClaw }, { initTower }, solve] = await Promise.all([
      import('./stage'), import('./toys/name'), import('./toys/hills'), import('./toys/claw'), import('./toys/tower'), loadPathfinder()
    ]);
    stage = new Stage($('sheet'));
    root.classList.add('has-toys');
    stage.add($('name-box'), createName(stage, $('name-box')));
    initHills(stage, solve);
    initClaw(stage);
    initTower(stage);
  } catch (reason) {
    // Usually no WebGL: the page keeps its pictures of the toys
    console.warn('Showing pictures instead of 3D toys:', reason);
    root.classList.remove('has-toys');
    stage = null;
  }
  root.classList.add('ready');
  initRings(stage);
  initDrawers(stage);
  ScrollTrigger.refresh(); // the controls that just appeared moved everything down
};
start();
