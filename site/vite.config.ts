import { defineConfig, type Plugin } from 'vite';

// `npm run demo`: fold the scripts and styles into one HTML file that opens
// with a double-click, no server needed.
const singleFile = (): Plugin => ({
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
    if (page?.type !== 'asset') return;
    let html = String(page.source).replace(/\n\s*<(link rel="(icon|apple-touch-icon|canonical)|meta (property="og|name="twitter))[^>]*>/g, '');
    for (const name of Object.keys(bundle)) if (name.includes('favicon')) delete bundle[name];
    // Vite would normally fill this marker in later; there is nothing to preload
    const settle = (code: string) => code.replace(/__VITE_PRELOAD__\w*/g, 'void 0');
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type === 'chunk') {
        html = html.replace(new RegExp(`<script[^>]*${file.fileName}[^>]*></script>`), '');
        html = html.replace('</body>', () => `<script type="module">${settle(file.code).replaceAll('</script', '<\\/script')}</script></body>`);
        delete bundle[name];
      } else if (name.endsWith('.css')) {
        html = html.replace(new RegExp(`<link[^>]*${file.fileName}[^>]*>`), () => `<style>${file.source}</style>`);
        delete bundle[name];
      }
    }
    page.source = html;
  }
});

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    base: './',
    assetsInclude: ['**/*.wasm'],
    plugins: demo ? [singleFile()] : [],
    // GitHub Pages serves the repository root, so that is where the build goes.
    build: {
      outDir: demo ? 'demo-dist' : '..',
      emptyOutDir: demo,
      copyPublicDir: !demo,
      assetsInlineLimit: demo ? 1e8 : 0,
      chunkSizeWarningLimit: 800,
      modulePreload: demo ? false : { polyfill: false },
      ...(demo && { rolldownOptions: { output: { codeSplitting: false } } })
    }
  };
});
