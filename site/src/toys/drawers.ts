import gsap from 'gsap';
import * as THREE from 'three';
import { $, calm, el } from '../dom';
import { INK, RED, WHITE, YELLOW } from '../palette';
import { makeIndex, readPage } from '../search';
import { block, mesh, plastic, type Stage } from '../stage';

/* Mini Search Engine: a filing cabinet with one drawer per section of this
   page. The better a section matches, the further its drawer slides out. */

const [W, H, REACH] = [236, 104, 170];

const label = (text: string) => {
  const canvas = el('canvas', { width: 472, height: 120 });
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = INK;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  let size = 60;
  do pen.font = `${--size}px "Bagel Fat One"`; while (pen.measureText(text).width > 430);
  pen.fillText(text, 236, 62);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(200, 51), new THREE.MeshBasicMaterial({ map, transparent: true }));
};

export const initDrawers = (stage: Stage | null) => {
  const docs = readPage();
  const search = makeIndex(docs);
  const group = new THREE.Group();
  group.rotation.set(0.24, 0.5, 0);
  const drawers: THREE.Group[] = [];

  if (stage) {
    const rows = Math.ceil(docs.length / 2);
    const [red, white, yellow, ink] = [RED, WHITE, YELLOW, INK].map((c) => plastic(c));
    const tall = rows * (H + 10) + 26;
    group.add(block(2 * (W + 10) + 26, tall, 200, 22, red, 0, 0, -100));
    [-1, 1].forEach((side) => group.add(mesh(new THREE.CylinderGeometry(20, 14, 40, 24), ink, side * 190, -tall / 2 - 14, -60)));
    docs.forEach((doc, i) => {
      const drawer = new THREE.Group();
      drawer.position.set((i % 2 - 0.5) * (W + 10), ((rows - 1) / 2 - Math.floor(i / 2)) * (H + 10), 0);
      const name = label(doc.title);
      name.position.set(0, 17, 17);
      drawer.add(
        block(W, H, 24, 11, white, 0, 0, 4),
        block(W - 24, H - 26, REACH, 6, yellow, 0, -4, -REACH / 2 - 4),
        mesh(new THREE.SphereGeometry(11, 24, 18), red, 0, -26, 22), name
      );
      drawer.userData.href = doc.href;
      drawers.push(drawer);
      group.add(drawer);
    });
    const box = $('drawers');
    const over = (e: PointerEvent) => {
      const hit = stage.hit(e, drawers)?.object.parent;
      return hit && drawers.includes(hit as THREE.Group) ? hit : undefined;
    };
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') box.style.cursor = over(e) ? 'pointer' : ''; });
    box.addEventListener('click', (e) => {
      const href = over(e as PointerEvent)?.userData.href;
      if (href) document.querySelector(href)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    });
  }

  const input = $<HTMLInputElement>('q');
  const show = () => {
    const query = input.value.trim();
    const hits = search(query);
    drawers.forEach((drawer, i) => {
      const score = hits.find((h) => h.doc === i)?.score ?? 0;
      const z = score ? 24 + (score / hits[0].score) * (REACH - 54) : 0;
      gsap.to(drawer.position, { z, duration: calm ? 0 : 0.7, ease: z ? 'back.out(1.8)' : 'power2.out', overwrite: true });
    });
    stage?.wake(0.9);
    $('hits').replaceChildren(...hits.slice(0, 3).map(({ doc, words }) =>
      el('li', {}, el('a', { href: docs[doc].href }, docs[doc].title), ` matched ${words.join(', ')}`)));
    if (!hits.length) $('hits').append(el('li', {}, query ? `Nothing here mentions “${query}”. Try a language or a project.` : 'Type a word to search.'));
  };
  input.addEventListener('input', show);
  document.querySelectorAll<HTMLButtonElement>('.tries button').forEach((button) => {
    button.addEventListener('click', () => { input.value = button.textContent!; show(); });
  });
  show();
  stage?.add($('drawers'), { size: [660, 560], group });
};
