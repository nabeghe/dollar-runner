import { defineConfig, type Plugin } from 'vite';

/**
 * Produces a 100% self-contained dist/index.html (classic IIFE script + inlined CSS & fonts)
 * so the built game works identically when double-clicked directly over file:// OR hosted over http(s)://.
 */
function standaloneSingleFilePlugin(): Plugin {
  return {
    name: 'standalone-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') return;

      let html = String(htmlAsset.source);
      const toDelete: string[] = [];

      // Inline CSS assets into <head> (use replacer function so $ sequences in CSS/fonts are never interpreted!)
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = String(item.source);
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]+href=["'][^"']*${escaped}["'][^>]*>\\s*`, 'i');
          if (linkRe.test(html)) {
            html = html.replace(linkRe, () => `<style>${css}</style>\n`);
            toDelete.push(fileName);
          }
        }
      }

      // Inline JS entry chunk right before </body> as a classic (non-module) script
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && item.isEntry) {
          const safeCode = item.code.replace(/<\/script/gi, '<\\/script');
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(`<script[^>]+src=["'][^"']*${escaped}["'][^>]*>\\s*</script>\\s*`, 'i');
          if (scriptRe.test(html)) {
            html = html.replace(scriptRe, () => '');
            html = html.replace('</body>', () => `<script>${safeCode}</script>\n</body>`);
            toDelete.push(fileName);
          }
        }
      }

      htmlAsset.source = html;
      for (const name of toDelete) {
        delete bundle[name];
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [standaloneSingleFilePlugin()],
  build: {
    target: 'es2020',
    sourcemap: false,
    assetsInlineLimit: 100000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
