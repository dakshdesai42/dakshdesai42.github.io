/* An inverted index with TF-IDF ranking, over the sections of this page. */

const STOP_WORDS = new Set("a an and are as at be by for from i i'm in is it it's its of on or so that the then to with you your".split(' '));

export const tokenize = (text: string) => (text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9][a-z0-9+']*/g) ?? [])
  .filter((word) => !STOP_WORDS.has(word))
  .map((word) => (word.length > 3 ? word.replace(/([^s])s$/, '$1') : word));

export interface Doc { title: string; href: string; text: string }
export interface Hit { doc: number; score: number; words: string[] }

export const readPage = (): Doc[] =>
  [...document.querySelectorAll<HTMLElement>('[data-doc]')].map((section) => {
    const copy = section.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[data-noindex], [aria-hidden]').forEach((n) => n.remove());
    // Read text nodes one by one so neighbouring elements don't fuse together
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const parts: string[] = [];
    while (walker.nextNode()) parts.push((walker.currentNode as Text).data);
    return { title: section.dataset.doc!, href: `#${section.id}`, text: parts.join(' ') };
  });

export const makeIndex = (docs: Doc[]) => {
  const index = new Map<string, Map<number, number>>(); // word -> document -> term frequency
  docs.forEach((doc, n) => {
    const words = tokenize(doc.text);
    words.forEach((word) => {
      if (!index.has(word)) index.set(word, new Map());
      const postings = index.get(word)!;
      postings.set(n, (postings.get(n) ?? 0) + 1 / words.length);
    });
  });
  return (query: string): Hit[] => {
    const hits = new Map<number, Hit>();
    new Set(tokenize(query)).forEach((word) => {
      const postings = index.get(word);
      if (!postings) return;
      const idf = 1 + Math.log(docs.length / postings.size);
      postings.forEach((tf, doc) => {
        const hit = hits.get(doc) ?? { doc, score: 0, words: [] };
        hit.score += tf * idf;
        hit.words.push(word);
        hits.set(doc, hit);
      });
    });
    return [...hits.values()].sort((a, b) => b.score - a.score);
  };
};
