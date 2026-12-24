import { LAYOUTS, STATIONS, corner, hops, isStop, type Bend, type LineId } from './data';
import type { Route } from './router';

export interface MapView {
  showTrip(route: Route): void;
  destroy(): void;
}

const svgEl = (tag: string, attrs: Record<string, string | number>, parent?: Element) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
  parent?.append(node);
  return node;
};

const pathData = (points: Bend[], radius: number) => {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = corner(points[i - 1], points[i], points[i + 1], radius);
    d += `L${a}Q${points[i]} ${b}`;
  }
  return `${d}L${points[points.length - 1]}`;
};

export const createMap2d = (
  host: HTMLElement, kind: 'landscape' | 'portrait', animate: boolean, onPick: (station: string) => void
): MapView => {
  const layout = LAYOUTS[kind];
  const { box, bend, dot, end, labels } = layout;
  const svg = svgEl('svg', { viewBox: box.join(' '), class: `${kind}${animate ? ' drawing' : ''}` }) as SVGSVGElement;
  const segments = new Map<string, SVGPathElement>();
  const stops = new Map<string, Element>();
  const places = new Map<string, Bend[]>();

  (Object.keys(layout.lines) as LineId[]).reverse().forEach((line) => {
    hops(layout, line).forEach(({ from, to, points }, i) => {
      const path = svgEl('path', {
        class: 'm-seg', 'data-line': line, d: pathData(points, bend), style: `--i:${i}`,
        ...(line !== 'W' && { pathLength: 1 })
      }, svg) as SVGPathElement;
      segments.set(`${from}|${to}|${line}`, path);
    });
    layout.lines[line].filter(isStop).forEach(([id, x, y]) => {
      places.set(id, [...(places.get(id) ?? []), [x, y]]);
    });
  });

  places.forEach((spots, id) => {
    const { name, line } = STATIONS[id];
    const g = svgEl('g', { class: 'm-stop', ...(line && { 'data-line': line }) }, svg);
    const xs = spots.map((s) => s[0]);
    const ys = spots.map((s) => s[1]);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];

    if (line) {
      svgEl('circle', { class: 'end', cx: x, cy: y, r: end }, g);
      svgEl('text', { class: 'letter', x, y: y + end * 0.4 }, g).textContent = line;
    } else {
      // Interchanges stretch across every line that calls there
      svgEl('rect', { class: 'dot', x: x - dot, y: y - dot, width: w + 2 * dot, height: h + 2 * dot, rx: dot }, g);
    }
    svgEl('rect', { class: 'hit', x: x - 20, y: y - 20, width: w + 40, height: h + 40 }, g);

    const [lx, ly, anchor = 'middle', rows = [name]] = labels[id];
    const text = svgEl('text', { x: lx, y: ly, 'text-anchor': anchor, ...(line && { class: 'name' }) }, g);
    rows.forEach((row, i) => { svgEl('tspan', { x: lx, dy: i ? '1.1em' : 0 }, text).textContent = row; });
    g.addEventListener('click', () => onPick(id));
    stops.set(id, g);
  });
  host.replaceChildren(svg);

  return {
    showTrip(route) {
      svg.classList.remove('drawing');
      svg.querySelectorAll('.on').forEach((n) => n.classList.remove('on'));
      route.path.forEach(([station, line], i) => {
        stops.get(station)!.classList.add('on');
        const [previous, previousLine] = route.path[i - 1] ?? [];
        if (previousLine !== line) return;
        (segments.get(`${previous}|${station}|${line}`) ?? segments.get(`${station}|${previous}|${line}`))!.classList.add('on');
      });
      svg.classList.add('routed');
    },
    destroy() { svg.remove(); }
  };
};
