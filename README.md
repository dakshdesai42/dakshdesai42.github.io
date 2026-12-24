# dakshdesai42.github.io

My portfolio, drawn as a 3D transit map: every line is a project and every stop is something it was built with.
Live at <https://dakshdesai42.github.io>.

- **Three.js** renders the map. Without WebGL, or with reduced motion on, an SVG map takes its place.
- **C++ in WebAssembly** plans the trips. `site/cpp/pathfinder` is the unmodified graph code from
  [Pathfinder](https://github.com/dakshdesai42/Pathfinder---Graph-Visualizer-).
- **GSAP** handles the scroll animation.
- **TypeScript** and **Vite** build it.

## Working on it

The source is in `site/`. `index.html` and `assets/` in the root are build output, which GitHub Pages serves
from `main`, so edit the source and rebuild rather than changing them by hand.

```sh
cd site
npm install
npm run dev     # local server
npm run build   # type-check, then write ../index.html and ../assets
npm run demo    # one self-contained file: demo-dist/index.html
npm run wasm    # rebuild the C++, needs Zig
```

Stations, lines and both map layouts are in `site/src/data.ts`.
