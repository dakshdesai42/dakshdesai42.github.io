const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Build an HTML element: el('a', { href }, 'text', childNode, …)
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/* =========================================================
   The network
   Each line is an ordered list of stations and bend points.
   ========================================================= */

const STATIONS = {
  start: { name: 'You are here' },
  about: { name: 'About', href: '#about' },
  contact: { name: 'Contact', href: '#contact' },
  ts: { name: 'TypeScript' },
  firebase: { name: 'Firebase' },
  plaid: { name: 'Plaid' },
  swiftui: { name: 'SwiftUI' },
  next: { name: 'Next.js' },
  redis: { name: 'Redis' },
  sqlite: { name: 'SQLite' },
  pwa: { name: 'Installable web app' },
  python: { name: 'Python' },
  flask: { name: 'Flask' },
  cpp: { name: 'C++' },
  index: { name: 'Inverted index' },
  tfidf: { name: 'TF-IDF' },
  heap: { name: 'Min-heap' },
  graphviz: { name: 'Graphviz' },
  spendwise: { name: 'SpendWise', href: '#spendwise', line: 'S' },
  openclaw: { name: 'OpenClaw Studio', href: '#openclaw', line: 'O' },
  arena: { name: 'Accountability Arena', href: '#arena', line: 'A' },
  search: { name: 'Mini Search Engine', href: '#search', line: 'M' },
  pathfinder: { name: 'Pathfinder', href: '#pathfinder', line: 'P' }
};

const LINE_NAMES = { S: 'green line', O: 'blue line', A: 'orange line', M: 'yellow line', P: 'red line', W: 'walkway' };

const MAPS = {
  landscape: {
    box: [84, 36, 1186, 504], bend: 22, dot: 10, end: 24,
    lines: {
      S: [['start', 100, 252], [180, 252], [280, 152], ['ts', 350, 152], [430, 152], [510, 72], ['firebase', 610, 72], ['plaid', 750, 72], ['swiftui', 890, 72], ['spendwise', 1040, 72]],
      O: [['start', 100, 266], [186, 266], [286, 166], ['ts', 350, 166], ['next', 510, 166], ['redis', 630, 166], [660, 166], [760, 266], ['sqlite', 800, 266], ['pwa', 910, 266], [930, 266], [1005, 191], ['openclaw', 1040, 191]],
      A: [['start', 100, 280], ['python', 350, 280], ['flask', 560, 280], ['sqlite', 800, 280], ['pwa', 910, 280], ['arena', 1040, 280]],
      M: [['start', 100, 294], [186, 294], [286, 394], ['cpp', 350, 394], ['index', 580, 394], ['tfidf', 800, 394], ['search', 1040, 394]],
      P: [['start', 100, 308], [180, 308], [280, 408], ['cpp', 350, 408], [430, 408], [510, 488], ['heap', 650, 488], ['graphviz', 850, 488], ['pathfinder', 1040, 488]],
      W: [['about', 100, 100], ['start', 100, 280], ['contact', 100, 460]]
    },
    // [x, y, anchor, text override lines]
    labels: {
      start: [122, 206, 'start', ['You are', 'here']], about: [122, 106, 'start'], contact: [122, 466, 'start'],
      ts: [350, 128], firebase: [610, 46], plaid: [750, 46], swiftui: [890, 46],
      next: [510, 140], redis: [630, 140], sqlite: [800, 242], pwa: [910, 316, 'middle', ['Installable', 'web app']],
      python: [350, 254], flask: [560, 254], cpp: [350, 444], index: [580, 368], tfidf: [800, 368],
      heap: [650, 524], graphviz: [850, 524],
      spendwise: [1076, 79, 'start'], openclaw: [1076, 198, 'start'], arena: [1076, 287, 'start'], search: [1076, 401, 'start'], pathfinder: [1076, 495, 'start']
    }
  },
  portrait: {
    box: [0, 0, 400, 690], bend: 14, dot: 7, end: 18,
    lines: {
      S: [['start', 182, 60], [182, 92], [112, 162], ['ts', 112, 190], [112, 214], [36, 290], ['firebase', 36, 330], ['plaid', 36, 400], ['swiftui', 36, 470], ['spendwise', 36, 620]],
      O: [['start', 191, 60], [191, 96], [121, 166], ['ts', 121, 190], ['next', 121, 290], ['redis', 121, 360], [121, 380], [191, 450], ['sqlite', 191, 480], ['pwa', 191, 535], [191, 548], [121, 604], ['openclaw', 121, 620]],
      A: [['start', 200, 60], ['python', 200, 232], ['flask', 200, 325], ['sqlite', 200, 480], ['pwa', 200, 535], ['arena', 200, 620]],
      M: [['start', 209, 60], [209, 96], [279, 166], ['cpp', 279, 190], ['index', 279, 365], ['tfidf', 279, 440], ['search', 279, 620]],
      P: [['start', 218, 60], [218, 92], [288, 162], ['cpp', 288, 190], [288, 214], [364, 290], ['heap', 364, 330], ['graphviz', 364, 410], ['pathfinder', 364, 620]],
      W: [['about', 40, 60], ['start', 200, 60], ['contact', 360, 60]]
    },
    labels: {
      start: [200, 36], about: [40, 36], contact: [360, 36],
      ts: [98, 195, 'end'], firebase: [50, 335, 'start'], plaid: [50, 405, 'start'], swiftui: [50, 475, 'start'],
      next: [135, 295, 'start'], redis: [135, 365, 'start'], sqlite: [177, 485, 'end'], pwa: [177, 532, 'end', ['Installable', 'web app']],
      python: [214, 237, 'start'], flask: [214, 330, 'start'], cpp: [302, 195, 'start'], index: [265, 362, 'end', ['Inverted', 'index']], tfidf: [265, 445, 'end'],
      heap: [350, 335, 'end'], graphviz: [350, 415, 'end'],
      spendwise: [36, 657], openclaw: [121, 657, 'middle', ['OpenClaw', 'Studio']], arena: [200, 674, 'middle', ['Arena']], search: [279, 657, 'middle', ['Search', 'Engine']], pathfinder: [362, 657]
    }
  }
};

/* =========================================================
   Routing: Dijkstra over (station, line) states, so that
   changing lines has a cost of its own.
   ========================================================= */

const RIDE = 2;
const CHANGE = 3;

const neighbours = {}; // 'ts|S' -> [['firebase|S', 2], …]
Object.entries(MAPS.landscape.lines).forEach(([line, points]) => {
  const stops = points.filter((p) => typeof p[0] === 'string').map((p) => p[0]);
  stops.forEach((stop, i) => {
    neighbours[`${stop}|${line}`] = [stops[i - 1], stops[i + 1]].filter(Boolean).map((s) => [`${s}|${line}`, RIDE]);
  });
});
const platforms = (station) => Object.keys(neighbours).filter((key) => key.startsWith(`${station}|`));
Object.keys(neighbours).forEach((key) => {
  platforms(key.split('|')[0]).forEach((other) => {
    if (other !== key) neighbours[key].push([other, CHANGE]);
  });
});

// Binary min-heap of [cost, key]
class MinHeap {
  items = [];
  push(item) {
    const a = this.items;
    let i = a.push(item) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent][0] <= a[i][0]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        let least = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < a.length && a[child][0] < a[least][0]) least = child;
        }
        if (least === i) break;
        [a[least], a[i]] = [a[i], a[least]];
        i = least;
      }
    }
    return top;
  }
}

const findRoute = (from, to) => {
  const cost = {};
  const parent = {};
  const settled = new Set();
  const heap = new MinHeap();
  const steps = []; // one entry per station, for the board and the animation

  platforms(from).forEach((key) => { cost[key] = 0; heap.push([0, key]); });

  while (heap.items.length) {
    const [distance, key] = heap.pop();
    if (settled.has(key)) continue;
    settled.add(key);

    const station = key.split('|')[0];
    const arrived = station === to;
    if (!arrived) {
      neighbours[key].forEach(([next, weight]) => {
        if (settled.has(next) || distance + weight >= (cost[next] ?? Infinity)) return;
        cost[next] = distance + weight;
        parent[next] = key;
        heap.push([cost[next], next]);
      });
    }

    if (!steps.some((s) => s.station === station)) {
      steps.push({ station, cost: distance });
    }
    const seen = new Set(steps.map((s) => s.station));
    const queue = {};
    heap.items.forEach(([c, k]) => {
      const s = k.split('|')[0];
      if (!seen.has(s)) queue[s] = Math.min(c, queue[s] ?? Infinity);
    });
    steps[steps.length - 1].queue = Object.entries(queue).sort((a, b) => a[1] - b[1]);

    if (arrived) {
      const path = [key];
      while (parent[path[0]]) path.unshift(parent[path[0]]);
      return { path: path.map((k) => k.split('|')), cost: distance, steps };
    }
  }
  return null;
};

// Group a path into rides: [{ line, stops: ['start', 'ts', …] }]
const toLegs = (path) => {
  const legs = [];
  path.forEach(([station, line]) => {
    const leg = legs[legs.length - 1];
    if (leg?.line === line) leg.stops.push(station);
    else legs.push({ line, stops: [station] });
  });
  return legs.filter((leg) => leg.stops.length > 1);
};

/* =========================================================
   Drawing the map
   ========================================================= */

const svgEl = (tag, attrs, parent) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  parent?.append(node);
  return node;
};

// Path through points with rounded corners
const roundedPath = (points, radius) => {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, n] = [points[i - 1], points[i], points[i + 1]];
    const toward = (q) => {
      const length = Math.hypot(q[0] - c[0], q[1] - c[1]);
      const t = Math.min(radius, length / 2) / length;
      return [c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t];
    };
    d += `L${toward(p)}Q${c} ${toward(n)}`;
  }
  return `${d}L${points[points.length - 1]}`;
};

let segments = {}; // 'ts|firebase|S' -> <path>
let stops = {};
let svg;

const drawMap = (kind, animate) => {
  const { box, bend, dot, end, lines, labels } = MAPS[kind];
  segments = {};
  stops = {};
  svg = svgEl('svg', { viewBox: box.join(' '), class: `${kind}${animate ? ' drawing' : ''}` });
  const places = {};

  Object.entries(lines).reverse().forEach(([line, points]) => {
    let run = null;
    let order = 0;
    points.forEach((point) => {
      const isStop = typeof point[0] === 'string';
      const xy = isStop ? point.slice(1) : point;
      run?.points.push(xy);
      if (!isStop) return;
      (places[point[0]] ??= []).push(xy);
      if (run) {
        segments[`${run.from}|${point[0]}|${line}`] = svgEl('path', {
          class: 'm-seg', 'data-line': line, d: roundedPath(run.points, bend), ...(line !== 'W' && { pathLength: 1 }), style: `--i:${order++}`
        }, svg);
      }
      run = { from: point[0], points: [xy] };
    });
  });

  Object.entries(places).forEach(([id, spots]) => {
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
    svgEl('rect', { class: 'hit', x: x - 22, y: y - 22, width: w + 44, height: h + 44 }, g);

    const [lx, ly, anchor = 'middle', rows = [name]] = labels[id];
    const text = svgEl('text', { x: lx, y: ly, 'text-anchor': anchor, ...(line && { class: 'name' }) }, g);
    rows.forEach((row, i) => {
      svgEl('tspan', { x: lx, dy: i ? '1.1em' : 0 }, text).textContent = row;
    });

    g.addEventListener('click', () => { $('to').value = id; planTrip(); });
    stops[id] = g;
  });

  $('map').replaceChildren(svg);
};

/* =========================================================
   Trip planner
   ========================================================= */

let run = 0; // increments to cancel an animation in progress
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise(requestAnimationFrame);

const usedIn = (station) => Object.entries(STATIONS)
  .filter(([id, s]) => s.line && platforms(station).includes(`${station}|${s.line}`) && id !== station);

const describe = (from, to, route) => {
  const out = $('trip-result');
  if (from === to) {
    out.replaceChildren(`You’re already at ${STATIONS[to].name}. Pick a different stop.`);
    return;
  }

  const legs = toLegs(route.path);
  const list = el('ol', {}, ...legs.map(({ line, stops: s }) => {
    const bullet = el('span', { className: 'bullet', ariaHidden: 'true' }, line === 'W' ? '↔' : line);
    bullet.dataset.line = line;
    const count = s.length - 1;
    const verb = line === 'W' ? 'Walk' : `Take the ${LINE_NAMES[line]} ${count} ${count === 1 ? 'stop' : 'stops'}`;
    return el('li', {}, bullet, el('span', {}, `${verb} to ${STATIONS[s[s.length - 1]].name}`));
  }));

  const destination = STATIONS[to];
  const links = destination.href ? [[to, destination]] : to === 'start' ? [] : usedIn(to);
  const total = el('p', { className: 'total' }, `Total cost ${route.cost}. `);
  if (links.length) {
    total.append(destination.href ? 'Go to ' : 'See it used in ');
    links.forEach(([, s], i) => {
      if (i) total.append(' and ');
      total.append(el('a', { href: s.href }, s.name));
    });
  }
  out.replaceChildren(list, total);
};

const fillBoard = (from, to, route) => {
  $('board-title').textContent = `${STATIONS[from].name} to ${STATIONS[to].name}`;
  const onPath = new Set(route.path.map(([station]) => station));
  $('board').replaceChildren(...route.steps.map((step, i) => el('tr', { className: onPath.has(step.station) ? 'on' : '' },
    el('td', {}, String(i + 1)),
    el('td', {}, STATIONS[step.station].name),
    el('td', {}, String(step.cost)),
    el('td', {}, step.queue.length ? `${STATIONS[step.queue[0][0]].name} ${step.queue[0][1]}` : 'Empty')
  )));
};

const animateTrip = async (route) => {
  const id = ++run;
  const map = svg;
  const live = () => id === run && map === svg;
  map.classList.remove('routed', 'drawing');
  map.querySelector('.m-train')?.remove();
  map.querySelectorAll('.on, .settled').forEach((n) => n.classList.remove('on', 'settled'));

  if (!calm) {
    for (const { station } of route.steps) {
      stops[station].classList.add('settled');
      await wait(45);
      if (!live()) return;
    }
    await wait(150);
    if (!live()) return;
  }

  const rides = [];
  route.path.forEach(([station, line], i) => {
    stops[station].classList.add('on');
    const [previous, previousLine] = route.path[i - 1] ?? [];
    if (previousLine !== line) return;
    const forward = segments[`${previous}|${station}|${line}`];
    const path = forward ?? segments[`${station}|${previous}|${line}`];
    path.classList.add('on');
    rides.push({ path, reverse: !forward });
  });
  map.querySelectorAll('.settled').forEach((n) => n.classList.remove('settled'));
  map.classList.add('routed');
  if (calm) return;

  const portrait = map.classList.contains('portrait');
  const [w, h] = portrait ? [24, 11] : [36, 16];
  const train = svgEl('rect', { class: 'm-train', x: -w / 2, y: -h / 2, width: w, height: h, rx: 4 }, map);
  for (const { path, reverse } of rides) {
    const length = path.getTotalLength();
    const duration = Math.max(180, length * (portrait ? 3.2 : 1.7));
    const began = performance.now();
    for (let t = 0; t < 1;) {
      t = Math.min(1, (performance.now() - began) / duration);
      const at = (reverse ? 1 - t : t) * length;
      const p = path.getPointAtLength(at);
      const a = path.getPointAtLength(Math.max(0, at - 2));
      const b = path.getPointAtLength(Math.min(length, at + 2));
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      train.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`);
      await nextFrame();
      if (!live()) return;
    }
  }
  train.remove();
};

const planTrip = () => {
  const [from, to] = [$('from').value, $('to').value];
  const route = findRoute(from, to);
  describe(from, to, route);
  if (from === to) return;
  fillBoard(from, to, route);
  animateTrip(route);
};

const initPlanner = () => {
  const groups = [
    ['Projects', Object.keys(STATIONS).filter((id) => STATIONS[id].line)],
    ['Built with', Object.keys(STATIONS).filter((id) => !STATIONS[id].line && !STATIONS[id].href && id !== 'start')],
    ['This site', ['start', 'about', 'contact']]
  ];
  [$('from'), $('to')].forEach((select) => {
    groups.forEach(([label, ids]) => {
      select.append(el('optgroup', { label }, ...ids.map((id) => new Option(STATIONS[id].name, id))));
    });
    select.addEventListener('change', planTrip);
  });
  $('from').value = 'start';
  $('to').value = 'pathfinder';
  $('trip').addEventListener('submit', (e) => e.preventDefault());
  $('trip-result').textContent = 'Pick any stop on the map. Dijkstra’s algorithm finds the cheapest way there: 2 per stop, 3 to change lines.';
  $('planner').hidden = false;

  const narrow = matchMedia('(max-width: 760px)');
  drawMap(narrow.matches ? 'portrait' : 'landscape', !calm);
  narrow.addEventListener('change', () => { run++; drawMap(narrow.matches ? 'portrait' : 'landscape', false); });
  fillBoard('start', 'pathfinder', findRoute('start', 'pathfinder'));
};

/* =========================================================
   SpendWise demo: greedy debt simplification (in cents)
   ========================================================= */

const settleUp = (paid) => {
  const total = paid.reduce((sum, p) => sum + p.cents, 0);
  const share = Math.floor(total / paid.length);
  const extra = total - share * paid.length; // leftover cents go to the first people
  const balances = paid.map((p, i) => ({ name: p.name, owed: p.cents - share - (i < extra ? 1 : 0) }));
  const payments = [];
  for (;;) {
    balances.sort((a, b) => a.owed - b.owed);
    const debtor = balances[0];
    const creditor = balances[balances.length - 1];
    const cents = Math.min(-debtor.owed, creditor.owed);
    if (cents <= 0) return payments;
    debtor.owed += cents;
    creditor.owed -= cents;
    payments.push({ from: debtor.name, to: creditor.name, cents });
  }
};

const initSettle = () => {
  const people = { Ana: 180, Ben: 24, Chloe: 60, Dev: 0 };
  const inputs = Object.entries(people).map(([name, value]) =>
    Object.assign(el('input', { type: 'number', min: 0, max: 99999, step: 'any', inputMode: 'decimal', value, id: `paid-${name}` }), { person: name }));
  $('settle-inputs').append(...inputs.map((input) =>
    el('div', {}, el('label', { htmlFor: input.id }, `${input.person} paid ($)`), input)));

  const update = () => {
    const payments = settleUp(inputs.map((input) => ({
      name: input.person,
      cents: Math.round(Math.min(99999, Math.max(0, Number(input.value) || 0)) * 100)
    })));
    $('settle-out').replaceChildren(...(payments.length
      ? payments.map((p) => el('li', {}, el('span', {}, `${p.from} pays ${p.to}`), el('b', {}, `$${(p.cents / 100).toFixed(2)}`)))
      : [el('li', {}, 'Everyone is even.')]));
  };
  $('settle-inputs').addEventListener('input', update);
  update();
};

/* =========================================================
   Search demo: inverted index + TF-IDF over this page
   ========================================================= */

const STOP_WORDS = new Set('a an and are as at be by for from i i\'m in is it it\'s its of on or so that the then to with you your'.split(' '));

const tokenize = (text) => (text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9][a-z0-9+']*/g) ?? [])
  .filter((word) => !STOP_WORDS.has(word))
  .map((word) => (word.length > 3 ? word.replace(/([^s])s$/, '$1') : word));

const buildIndex = (docs) => {
  const index = new Map(); // word -> Map(doc number -> term frequency)
  docs.forEach((doc, n) => {
    const words = tokenize(doc.text);
    words.forEach((word) => {
      if (!index.has(word)) index.set(word, new Map());
      const postings = index.get(word);
      postings.set(n, (postings.get(n) ?? 0) + 1 / words.length);
    });
  });
  return index;
};

const searchIndex = (index, docs, query) => {
  const hits = new Map();
  new Set(tokenize(query)).forEach((word) => {
    const postings = index.get(word);
    if (!postings) return;
    const idf = 1 + Math.log(docs.length / postings.size);
    postings.forEach((tf, n) => {
      const hit = hits.get(n) ?? { doc: docs[n], score: 0, words: [] };
      hit.score += tf * idf;
      hit.words.push(word);
      hits.set(n, hit);
    });
  });
  return [...hits.values()].sort((a, b) => b.score - a.score);
};

const initSearch = () => {
  const docs = [...document.querySelectorAll('[data-doc]')].map((section) => {
    const copy = section.cloneNode(true);
    copy.querySelectorAll('[data-noindex], [aria-hidden]').forEach((n) => n.remove());
    // Read text nodes separately so neighbouring list items don't fuse together
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    return { title: section.dataset.doc, href: `#${section.id}`, text: parts.join(' ') };
  });
  const index = buildIndex(docs);

  const show = () => {
    const query = $('q').value;
    const hits = searchIndex(index, docs, query).slice(0, 4);
    const best = hits[0]?.score;
    $('hits').replaceChildren(...hits.map(({ doc, score, words }) => {
      const bar = el('span', { className: 'score' });
      bar.style.width = `${Math.max(4, (score / best) * 100)}%`;
      return el('li', {}, el('a', { href: doc.href }, doc.title), bar,
        el('small', {}, `Score ${score.toFixed(3)}, matched ${words.join(', ')}`));
    }));
    if (!hits.length) {
      $('hits').append(el('li', {}, query.trim() ? `Nothing here mentions “${query.trim()}”. Try a language or a project.` : 'Type a word to search.'));
    }
  };

  $('q').addEventListener('input', show);
  document.querySelectorAll('.tries button').forEach((button) => {
    button.addEventListener('click', () => { $('q').value = button.textContent; show(); });
  });
  show();
};

/* ========================================================= */

const initCopy = () => {
  const button = $('copy');
  const label = button.textContent;
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('ddesai35@asu.edu');
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Couldn’t copy, select it instead';
    }
    setTimeout(() => { button.textContent = label; }, 2500);
  });
};

initPlanner();
initSettle();
initSearch();
initCopy();
