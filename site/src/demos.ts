import gsap from 'gsap';
import { $, calm, el } from './dom';
import { solveJs, type Solver } from './router';

/* ---------- SpendWise: greedy debt simplification, in cents ---------- */

export interface Payment { from: string; to: string; cents: number }

export const settleUp = (paid: { name: string; cents: number }[]): Payment[] => {
  const total = paid.reduce((sum, p) => sum + p.cents, 0);
  const share = Math.floor(total / paid.length);
  const extra = total - share * paid.length; // leftover cents go to the first people
  const balances = paid.map((p, i) => ({ name: p.name, owed: p.cents - share - (i < extra ? 1 : 0) }));
  const payments: Payment[] = [];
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

export const initSettle = () => {
  const people = { Ana: 180, Ben: 24, Chloe: 60, Dev: 0 };
  const fields = Object.entries(people).map(([name, value]) => ({
    name,
    input: el('input', { type: 'number', min: '0', max: '99999', step: 'any', inputMode: 'decimal', value: String(value), id: `paid-${name}` })
  }));
  $('settle-inputs').append(...fields.map(({ name, input }) =>
    el('div', {}, el('label', { htmlFor: input.id }, `${name} paid ($)`), input)));

  const update = () => {
    const payments = settleUp(fields.map(({ name, input }) => ({
      name, cents: Math.round(Math.min(99999, Math.max(0, Number(input.value) || 0)) * 100)
    })));
    const most = payments[0]?.cents ?? 1;
    $('settle-out').replaceChildren(...(payments.length
      ? payments.map((p) => {
        const flow = el('i', { ariaHidden: 'true' });
        flow.style.width = `${Math.max(3, (p.cents / most) * 100)}%`;
        return el('li', {}, el('span', {}, `${p.from} pays ${p.to}`), el('b', {}, `$${(p.cents / 100).toFixed(2)}`), flow);
      })
      : [el('li', {}, 'Everyone is even.')]));
  };
  $('settle-inputs').addEventListener('input', update);
  update();
};

/* ---------- Search: inverted index and TF-IDF over this page ---------- */

const STOP_WORDS = new Set("a an and are as at be by for from i i'm in is it it's its of on or so that the then to with you your".split(' '));

export const tokenize = (text: string) => (text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9][a-z0-9+']*/g) ?? [])
  .filter((word) => !STOP_WORDS.has(word))
  .map((word) => (word.length > 3 ? word.replace(/([^s])s$/, '$1') : word));

interface Doc { title: string; href: string; text: string }

export const initSearch = () => {
  const docs: Doc[] = [...document.querySelectorAll<HTMLElement>('[data-doc]')].map((section) => {
    const copy = section.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[data-noindex], [aria-hidden]').forEach((n) => n.remove());
    // Read text nodes separately so neighbouring list items don't fuse together
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const parts: string[] = [];
    while (walker.nextNode()) parts.push((walker.currentNode as Text).data);
    return { title: section.dataset.doc!, href: `#${section.id}`, text: parts.join(' ') };
  });

  const index = new Map<string, Map<number, number>>(); // word -> document -> term frequency
  docs.forEach((doc, n) => {
    const words = tokenize(doc.text);
    words.forEach((word) => {
      if (!index.has(word)) index.set(word, new Map());
      const postings = index.get(word)!;
      postings.set(n, (postings.get(n) ?? 0) + 1 / words.length);
    });
  });

  const search = (query: string) => {
    const hits = new Map<number, { doc: Doc; score: number; words: string[] }>();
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

  const input = $<HTMLInputElement>('q');
  const show = () => {
    const query = input.value.trim();
    const hits = search(query).slice(0, 4);
    $('hits').replaceChildren(...hits.map(({ doc, score, words }) => {
      const bar = el('span', { className: 'score' });
      bar.style.width = `${Math.max(4, (score / hits[0].score) * 100)}%`;
      return el('li', {}, el('a', { href: doc.href }, doc.title), bar,
        el('small', {}, `Score ${score.toFixed(3)}, matched ${words.join(', ')}`));
    }));
    if (!hits.length) {
      $('hits').append(el('li', {}, query ? `Nothing here mentions “${query}”. Try a language or a project.` : 'Type a word to search.'));
    } else if (!calm) {
      gsap.from('#hits .score', { scaleX: 0, transformOrigin: 'left', duration: 0.45, stagger: 0.05, ease: 'power3.out' });
    }
  };
  input.addEventListener('input', show);
  document.querySelectorAll<HTMLButtonElement>('.tries button').forEach((button) => {
    button.addEventListener('click', () => { input.value = button.textContent!; show(); });
  });
  show();
};

/* ---------- This Site: the same graph in C++ and in JavaScript ---------- */

const SIDE = 200;
export const cityGrid = (side = SIDE) => {
  const edges: number[] = [];
  let seed = 7;
  const cost = () => 1 + ((seed = (seed * 48271) % 2147483647) % 9);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const n = y * side + x;
      if (x + 1 < side) edges.push(n, n + 1, cost());
      if (y + 1 < side) edges.push(n, n + side, cost());
    }
  }
  return Int32Array.from(edges);
};

export const initRace = (solveCpp: Solver) => {
  const button = $<HTMLButtonElement>('race');
  const pause = () => new Promise((done) => setTimeout(done, 30));

  button.addEventListener('click', async () => {
    button.disabled = true;
    $('race-note').textContent = 'Running…';
    const edges = cityGrid();
    const nodes = SIDE * SIDE;
    const runners: [string, Solver][] = [['cpp', solveCpp], ['js', solveJs]];
    const times: Record<string, number[]> = { cpp: [], js: [] };
    const costs = new Set<number>();
    for (let round = 0; round < 7; round++) {
      for (const [name, solve] of runners) {
        await pause(); // let the page breathe between runs
        const began = performance.now();
        costs.add(solve(nodes, edges, 0, nodes - 1).dist[nodes - 1]);
        times[name].push(performance.now() - began);
      }
    }
    const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
    const result = { cpp: median(times.cpp), js: median(times.js) };
    const slowest = Math.max(result.cpp, result.js);
    runners.forEach(([name]) => {
      const ms = result[name as keyof typeof result];
      $(`race-${name}`).textContent = `${ms.toFixed(1)} ms`;
      $(`race-${name}-bar`).style.width = `${(ms / slowest) * 100}%`;
    });
    $('race-note').textContent = costs.size === 1
      ? `Both found the same cheapest route, cost ${[...costs][0]}. Median of seven runs on your device.`
      : 'The two disagree, which is a bug.';
    button.textContent = 'Race again';
    button.disabled = false;
  });
};

/* ---------- Contact ---------- */

export const initCopy = () => {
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
