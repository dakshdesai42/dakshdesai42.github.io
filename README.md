# dakshdesai42.github.io

My portfolio. Each project is a 3D toy that does what the software does: a ring stacker that settles group
debts, a tray of hills with a shortest-path ball, a filing cabinet you can search, a claw machine full of agent
templates, and a tower built out of check-ins. Live at <https://dakshdesai42.github.io>.

- **Three.js** draws every toy on one canvas that moves with the page. Without WebGL you get pictures instead.
- **C++ in WebAssembly** finds the ball's route. `site/cpp/pathfinder` is the unmodified graph code from
  [Pathfinder](https://github.com/dakshdesai42/Pathfinder---Graph-Visualizer-).
- **Planck.js** does the physics for the balls and capsules, and **GSAP** the animation.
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

The page is `site/index.html`, and each toy is one file in `site/src/toys/`.
