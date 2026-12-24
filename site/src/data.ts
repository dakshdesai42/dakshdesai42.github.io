// The network. Each line is an ordered list of stations and bend points.

export type LineId = 'S' | 'O' | 'A' | 'M' | 'P' | 'T' | 'W';
export type StopPoint = [id: string, x: number, y: number];
export type Bend = [x: number, y: number];
export type Label = [x: number, y: number, anchor?: 'start' | 'middle' | 'end', rows?: string[]];

export interface Station { name: string; href?: string; line?: LineId }

export interface Layout {
  box: [number, number, number, number];
  bend: number;
  dot: number;
  end: number;
  lines: Record<LineId, (StopPoint | Bend)[]>;
  labels: Record<string, Label>;
}

export const isStop = (p: StopPoint | Bend): p is StopPoint => typeof p[0] === 'string';

export const STATIONS: Record<string, Station> = {
  start: { name: 'You are here' },
  about: { name: 'About', href: '#about' },
  contact: { name: 'Contact', href: '#contact' },
  ts: { name: 'TypeScript' },
  firebase: { name: 'Firebase' },
  plaid: { name: 'Plaid' },
  swiftui: { name: 'SwiftUI' },
  widgetkit: { name: 'WidgetKit' },
  react: { name: 'React' },
  next: { name: 'Next.js' },
  redis: { name: 'Redis' },
  sqlite: { name: 'SQLite' },
  pwa: { name: 'Installable web app' },
  python: { name: 'Python' },
  flask: { name: 'Flask' },
  sqlalchemy: { name: 'SQLAlchemy' },
  postgres: { name: 'PostgreSQL' },
  cpp: { name: 'C++' },
  tokenizer: { name: 'Tokenizer' },
  index: { name: 'Inverted index' },
  tfidf: { name: 'TF-IDF' },
  adjacency: { name: 'Adjacency list' },
  heap: { name: 'Min-heap' },
  graphviz: { name: 'Graphviz' },
  wasm: { name: 'WebAssembly' },
  three: { name: 'Three.js' },
  gsap: { name: 'GSAP' },
  spendwise: { name: 'SpendWise', href: '#spendwise', line: 'S' },
  openclaw: { name: 'OpenClaw Studio', href: '#openclaw', line: 'O' },
  arena: { name: 'Accountability Arena', href: '#arena', line: 'A' },
  search: { name: 'Mini Search Engine', href: '#search', line: 'M' },
  pathfinder: { name: 'Pathfinder', href: '#pathfinder', line: 'P' },
  site: { name: 'This Site', href: '#site', line: 'T' }
};

export const LINE_NAMES: Record<LineId, string> = {
  S: 'green line', O: 'blue line', A: 'orange line', M: 'yellow line', P: 'red line', T: 'purple line', W: 'walkway'
};

export const LINE_COLORS: Record<LineId, string> = {
  S: '#00824a', O: '#0b5fd8', A: '#ff7a1a', M: '#ffcb05', P: '#d9222a', T: '#7a2bd0', W: '#111111'
};

export const LAYOUTS: Record<'landscape' | 'portrait', Layout> = {
  landscape: {
    box: [84, 0, 1256, 540], bend: 22, dot: 10, end: 24,
    lines: {
      S: [['start', 100, 252], [180, 252], [280, 152], ['ts', 350, 152], [430, 152], [510, 72], ['firebase', 580, 72], ['plaid', 700, 72], ['swiftui', 815, 72], ['widgetkit', 940, 72], ['spendwise', 1110, 72]],
      O: [['start', 100, 266], [186, 266], [286, 166], ['ts', 350, 166], ['react', 500, 166], ['next', 605, 166], ['redis', 705, 166], [735, 166], [835, 266], ['sqlite', 880, 266], ['pwa', 990, 266], [1005, 266], [1080, 191], ['openclaw', 1110, 191]],
      A: [['start', 100, 280], ['python', 460, 280], ['flask', 560, 280], ['sqlalchemy', 670, 280], ['postgres', 780, 280], ['sqlite', 880, 280], ['pwa', 990, 280], ['arena', 1110, 280]],
      M: [['start', 100, 294], [186, 294], [286, 394], ['cpp', 350, 394], ['tokenizer', 520, 394], ['index', 690, 394], ['tfidf', 860, 394], ['search', 1110, 394]],
      P: [['start', 100, 308], [180, 308], [280, 408], ['cpp', 350, 408], [430, 408], [510, 488], ['adjacency', 590, 488], ['heap', 760, 488], ['graphviz', 920, 488], ['pathfinder', 1110, 488]],
      T: [['cpp', 350, 401], ['wasm', 350, 342], ['three', 350, 222], ['ts', 350, 159], ['gsap', 350, 98], ['site', 350, 30]],
      W: [['about', 100, 100], ['start', 100, 280], ['contact', 100, 460]]
    },
    labels: {
      start: [122, 206, 'start', ['You are', 'here']], about: [122, 106, 'start'], contact: [122, 466, 'start'],
      ts: [334, 130, 'end'], firebase: [580, 46], plaid: [700, 46], swiftui: [815, 46], widgetkit: [940, 46],
      react: [500, 140], next: [605, 140], redis: [705, 140], sqlite: [880, 242], pwa: [990, 316, 'middle', ['Installable', 'web app']],
      python: [460, 254], flask: [560, 254], sqlalchemy: [670, 254], postgres: [780, 316],
      cpp: [350, 444], tokenizer: [520, 368], index: [690, 368], tfidf: [860, 368],
      adjacency: [590, 524], heap: [760, 524], graphviz: [920, 524],
      wasm: [370, 348, 'start'], three: [370, 228, 'start'], gsap: [370, 104, 'start'],
      spendwise: [1150, 79, 'start'], openclaw: [1150, 198, 'start'], arena: [1150, 287, 'start'],
      search: [1150, 401, 'start'], pathfinder: [1150, 495, 'start'], site: [386, 37, 'start']
    }
  },
  portrait: {
    box: [0, 0, 400, 690], bend: 14, dot: 7, end: 18,
    lines: {
      S: [['start', 182, 60], [182, 92], [112, 162], ['ts', 112, 190], [112, 214], [36, 290], ['firebase', 36, 330], ['plaid', 36, 390], ['swiftui', 36, 450], ['widgetkit', 36, 510], ['spendwise', 36, 620]],
      O: [['start', 191, 60], [191, 96], [121, 166], ['ts', 121, 190], ['react', 121, 270], ['next', 121, 320], ['redis', 121, 370], [121, 388], [191, 458], ['sqlite', 191, 490], ['pwa', 191, 545], [191, 552], [121, 606], ['openclaw', 121, 620]],
      A: [['start', 200, 60], ['python', 200, 250], ['flask', 200, 300], ['sqlalchemy', 200, 360], ['postgres', 200, 430], ['sqlite', 200, 490], ['pwa', 200, 545], ['arena', 200, 620]],
      M: [['start', 209, 60], [209, 96], [279, 166], ['cpp', 279, 190], ['tokenizer', 279, 274], ['index', 279, 328], ['tfidf', 279, 402], ['search', 279, 620]],
      P: [['start', 218, 60], [218, 92], [288, 162], ['cpp', 288, 190], [288, 214], [364, 290], ['adjacency', 364, 330], ['heap', 364, 400], ['graphviz', 364, 460], ['pathfinder', 364, 620]],
      T: [['cpp', 283, 190], ['wasm', 240, 190], ['three', 160, 190], ['ts', 116, 190], ['gsap', 72, 190], ['site', 28, 190]],
      W: [['about', 40, 60], ['start', 200, 60], ['contact', 360, 60]]
    },
    labels: {
      start: [200, 36], about: [40, 36], contact: [360, 36],
      ts: [110, 152, 'end'], firebase: [50, 335, 'start'], plaid: [50, 395, 'start'], swiftui: [50, 455, 'start'], widgetkit: [50, 515, 'start'],
      react: [135, 275, 'start'], next: [135, 325, 'start'], redis: [135, 375, 'start'], sqlite: [177, 495, 'end'], pwa: [177, 542, 'end', ['Installable', 'web app']],
      python: [214, 255, 'start'], flask: [214, 305, 'start'], sqlalchemy: [214, 357, 'start', ['SQL', 'Alchemy']], postgres: [214, 427, 'start', ['Postgre', 'SQL']],
      cpp: [302, 195, 'start'], tokenizer: [265, 279, 'end'], index: [265, 325, 'end', ['Inverted', 'index']], tfidf: [265, 407, 'end'],
      adjacency: [350, 327, 'end', ['Adj.', 'list']], heap: [350, 405, 'end'], graphviz: [350, 465, 'end'],
      wasm: [240, 212, 'middle', ['Web', 'Assembly']], three: [160, 214], gsap: [72, 214],
      spendwise: [36, 657], openclaw: [121, 657, 'middle', ['OpenClaw', 'Studio']], arena: [200, 674, 'middle', ['Arena']],
      search: [279, 657, 'middle', ['Search', 'Engine']], pathfinder: [362, 657], site: [30, 227, 'middle']
    }
  }
};

// Points along one station-to-station hop, with rounded corners
export const hops = (layout: Layout, line: LineId) => {
  const out: { from: string; to: string; points: Bend[] }[] = [];
  let open: { from: string; points: Bend[] } | null = null;
  layout.lines[line].forEach((p) => {
    const xy: Bend = isStop(p) ? [p[1], p[2]] : p;
    open?.points.push(xy);
    if (!isStop(p)) return;
    if (open) out.push({ ...open, to: p[0] });
    open = { from: p[0], points: [xy] };
  });
  return out;
};

// Where each rounded corner starts and ends
export const corner = (a: Bend, c: Bend, b: Bend, radius: number): [Bend, Bend] => {
  const toward = (q: Bend): Bend => {
    const length = Math.hypot(q[0] - c[0], q[1] - c[1]);
    const t = Math.min(radius, length / 2) / length;
    return [c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t];
  };
  return [toward(a), toward(b)];
};
