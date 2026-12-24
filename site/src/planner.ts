import { $, calm, el } from './dom';
import { LINE_NAMES, STATIONS } from './data';
import { createMap2d, type MapView } from './map2d';
import { flap } from './motion';
import { callsAt, findRoute, toLegs, type Route } from './router';

let map: MapView | null = null;
let lastRoute: Route | null = null;

const usedIn = (station: string) =>
  Object.entries(STATIONS).filter(([id, s]) => s.line && id !== station && callsAt(station, s.line));

const describe = (from: string, to: string, route: Route) => {
  const list = el('ol', {}, ...toLegs(route.path).map(({ line, stops }) => {
    const bullet = el('span', { className: 'bullet', ariaHidden: 'true' }, line === 'W' ? '↔' : line);
    bullet.dataset.line = line;
    const count = stops.length - 1;
    const verb = line === 'W' ? 'Walk' : `Take the ${LINE_NAMES[line]} ${count} ${count === 1 ? 'stop' : 'stops'}`;
    return el('li', {}, bullet, el('span', {}, `${verb} to ${STATIONS[stops[stops.length - 1]].name}`));
  }));

  const destination = STATIONS[to];
  const links = destination.href ? [destination] : usedIn(to).map(([, s]) => s);
  const total = el('p', { className: 'total' }, `Total cost ${route.cost}. `);
  if (links.length && to !== 'start') {
    total.append(destination.href ? 'Go to ' : 'See it used in ');
    links.forEach((s, i) => {
      if (i) total.append(' and ');
      total.append(el('a', { href: s.href }, s.name));
    });
  }
  $('trip-result').replaceChildren(list, total);
  $('board-title').textContent = `${STATIONS[from].name} to ${STATIONS[to].name}`;
};

const fillBoard = (route: Route, animate: boolean) => {
  const onPath = new Set(route.path.map(([station]) => station));
  $('board').replaceChildren(...route.steps.map((step, i) => {
    const cells = [String(i + 1), STATIONS[step.station].name, String(step.cost), step.next ? STATIONS[step.next].name : 'Arrived'];
    return el('tr', { className: onPath.has(step.station) ? 'on' : '' }, ...cells.map((text) => {
      const cell = el('td', {}, text);
      if (animate) flap(cell, i * 0.03);
      return cell;
    }));
  }));
};

const planTrip = () => {
  const [from, to] = [$<HTMLSelectElement>('from').value, $<HTMLSelectElement>('to').value];
  if (from === to) {
    $('trip-result').textContent = `You’re already at ${STATIONS[to].name}. Pick a different stop.`;
    return;
  }
  lastRoute = findRoute(from, to);
  describe(from, to, lastRoute);
  fillBoard(lastRoute, !calm);
  map?.showTrip(lastRoute);
};

const pick = (station: string) => {
  $<HTMLSelectElement>('to').value = station;
  planTrip();
};

export const initPlanner = () => {
  const all = Object.keys(STATIONS);
  const groups: [string, string[]][] = [
    ['Projects', all.filter((id) => STATIONS[id].line)],
    ['Built with', all.filter((id) => !STATIONS[id].line && !STATIONS[id].href && id !== 'start')],
    ['Around here', ['start', 'about', 'contact']]
  ];
  const [from, to] = [$<HTMLSelectElement>('from'), $<HTMLSelectElement>('to')];
  [from, to].forEach((select) => {
    groups.forEach(([label, ids]) => {
      select.append(el('optgroup', { label }, ...ids.map((id) => new Option(STATIONS[id].name, id))));
    });
    select.addEventListener('change', planTrip);
  });
  from.value = 'start';
  to.value = 'pathfinder';
  fillBoard(findRoute('start', 'pathfinder'), false);
  $('board-title').textContent = 'You are here to Pathfinder';
  $('planner').hidden = false;

  const host = $('map');
  const toggle = $('map-toggle');
  const narrow = matchMedia('(max-width: 760px)');
  let wants3d = !calm;
  let request = 0;

  const showMap = async (animate: boolean) => {
    const mine = ++request;
    const kind = narrow.matches ? 'portrait' : 'landscape';
    let next: typeof createMap2d = createMap2d;
    if (wants3d) {
      try {
        next = (await import('./map3d')).createMap3d;
      } catch (reason) {
        console.warn('Using the flat map:', reason);
        wants3d = false;
      }
      if (mine !== request) return;
    }
    map?.destroy();
    host.className = `map ${kind} ${wants3d ? 'is-3d' : 'is-flat'}`;
    try {
      map = next(host, kind, animate && !calm, pick);
    } catch (reason) {
      // Usually no WebGL
      console.warn('Using the flat map:', reason);
      wants3d = false;
      host.className = `map ${kind} is-flat`;
      map = createMap2d(host, kind, animate && !calm, pick);
    }
    toggle.textContent = wants3d ? 'Flat map' : '3D map';
    toggle.hidden = false;
    if (lastRoute) map.showTrip(lastRoute);
  };

  toggle.addEventListener('click', () => { wants3d = !wants3d; showMap(true); });
  narrow.addEventListener('change', () => showMap(false));
  showMap(true);
};
