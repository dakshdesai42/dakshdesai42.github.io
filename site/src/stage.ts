import gsap from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { calm } from './dom';
import { INK } from './palette';

/* One canvas draws every toy. It lies on the page like a big sheet: 1 unit is
   1 CSS pixel at z = 0, and the camera follows the scroll position, so a toy
   sits exactly in its box and shows more of its top or underside as it passes. */

export interface Toy {
  /** Size the toy was designed at. It is scaled to fit its box. Leave out to work in pixels. */
  size?: [width: number, height: number];
  group: THREE.Group;
  layout?(width: number, height: number): void;
  /** Advance the toy; return true while it still has something to animate. */
  update?(dt: number): boolean;
  /** Called the first time the toy scrolls into view. */
  enter?(): void;
}

interface Placed { toy: Toy; box: HTMLElement; top: number; height: number; holder: THREE.Group; seen: boolean }

const DISTANCE = 1900;
const PAD = 160; // extra canvas above and below the screen, so fast scrolling never shows an edge

export class Stage {
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 200, 4000);
  private sun = new THREE.DirectionalLight('#fff6ea', 2.1);
  private wall: THREE.Mesh;
  private placed: Placed[] = [];
  private width = 0;
  private height = 0;
  private scroll = -1;
  private awake = 0;
  private last = 0;
  private sharpness = Math.min(devicePixelRatio, 2);
  private slow = 0;
  private ray = new THREE.Raycaster();

  constructor(sheet: HTMLElement) {
    const { renderer, scene, sun } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearAlpha(0);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    scene.add(new THREE.HemisphereLight('#ffffff', '#ffd9ec', 0.9), sun, sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 1.2;

    // The page itself is the wall the toys cast their shadows on
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: INK, opacity: 0.17, depthWrite: false }));
    this.wall.receiveShadow = true;
    this.wall.renderOrder = -1;
    scene.add(this.wall);

    sheet.append(renderer.domElement);
    new ResizeObserver(() => this.measure()).observe(document.body);
    renderer.setAnimationLoop((now) => this.frame(now));
    if (matchMedia('(hover: hover)').matches && !calm) {
      addEventListener('pointermove', (e) => {
        const x = e.clientX / innerWidth - 0.5;
        this.placed.forEach(({ toy, holder }) => {
          if (toy.size) gsap.to(holder.rotation, { y: x * 0.22, duration: 1, ease: 'power2.out', overwrite: true });
        });
        this.wake(1.1);
      }, { passive: true });
    }
  }

  add(box: HTMLElement, toy: Toy) {
    const holder = new THREE.Group();
    holder.add(toy.group);
    this.scene.add(holder);
    this.placed.push({ toy, box, top: 0, height: 0, holder, seen: false });
    box.classList.add('live');
    this.measure();
  }

  /** Keep drawing for a while, e.g. while a tween runs. */
  wake(seconds: number) {
    this.awake = Math.max(this.awake, seconds);
  }

  /** What is under the pointer? */
  hit(e: PointerEvent, targets: THREE.Object3D[]) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const at = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    this.ray.setFromCamera(at, this.camera);
    return this.ray.intersectObjects(targets, true)[0];
  }

  private measure() {
    const width = document.documentElement.clientWidth;
    // Phones resize the window as their toolbars slide away; only grow for that
    const height = width === this.width ? Math.max(this.height, innerHeight) : innerHeight;
    if (width !== this.width || height !== this.height) {
      [this.width, this.height] = [width, height];
      const tall = height + PAD * 2;
      this.renderer.setPixelRatio(this.sharpness);
      this.renderer.setSize(width, tall);
      this.camera.aspect = width / tall;
      this.camera.fov = 2 * Math.atan(tall / 2 / DISTANCE) * 180 / Math.PI;
      this.camera.updateProjectionMatrix();
      const reach = Math.max(width, tall) * 0.62;
      Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 3200 });
      this.sun.shadow.camera.updateProjectionMatrix();
      this.wall.scale.set(width * 1.4, tall * 1.4, 1);
    }
    this.placed.forEach((p) => {
      const r = p.box.getBoundingClientRect();
      p.top = r.top + scrollY;
      p.height = r.height;
      p.holder.position.set(r.left + r.width / 2 - width / 2, -(p.top + r.height / 2), p.toy.size ? 60 : 0);
      if (p.toy.size) p.holder.scale.setScalar(Math.min(r.width / p.toy.size[0], r.height / p.toy.size[1]));
      p.toy.layout?.(r.width, r.height);
    });
    this.wake(0.1);
  }

  private frame(now: number) {
    const gap = now - this.last;
    const dt = Math.min(0.04, gap / 1000);
    this.last = now;
    let draw = this.awake > 0 || scrollY !== this.scroll;
    this.awake -= dt;
    this.placed.forEach((p) => {
      const visible = p.top < scrollY + this.height + PAD && p.top + p.height > scrollY - PAD;
      p.holder.visible = visible;
      if (!visible) return;
      if (!p.seen && p.top + p.height * 0.35 < scrollY + this.height) {
        p.seen = true;
        p.toy.enter?.();
        if (p.toy.size && !calm) {
          gsap.from(p.toy.group.scale, { x: 0.5, y: 0.5, z: 0.5, duration: 1, ease: 'back.out(1.7)' });
          this.wake(1.1);
        }
      }
      if (p.toy.update?.(dt)) draw = true;
    });
    if (!draw) { this.slow = 0; return; }
    // A device that can't keep up gets a softer picture instead of a jerky one
    this.slow = gap > 28 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 45 && this.sharpness > 1) {
      this.sharpness = Math.max(1, this.sharpness - 0.5);
      this.renderer.setPixelRatio(this.sharpness);
      this.slow = 0;
    }
    this.scroll = scrollY;
    const middle = -(scrollY + this.height / 2);
    this.camera.position.set(0, middle, DISTANCE);
    this.wall.position.set(0, middle, -80);
    this.sun.position.set(-420, middle + 900, 1150);
    this.sun.target.position.set(0, middle, 0);
    // Moving the canvas and drawing for the same scroll position keeps the two in step
    this.renderer.domElement.style.transform = `translateY(${scrollY - PAD}px)`;
    this.renderer.render(this.scene, this.camera);
  }
}

/* ---------- Building blocks ---------- */

export const plastic = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.32, ...extra });

export const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export const block = (w: number, h: number, d: number, radius: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(radius, w / 2, h / 2, d / 2)), material, x, y, z);
