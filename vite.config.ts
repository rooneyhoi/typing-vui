import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const CSP_MARKER = "connect-src 'none'";

/**
 * Dev only: Vite's HMR client needs a websocket and module scripts, which the production CSP
 * (CLAUDE.md rule 9) forbids. The meta tag is removed for `npm run dev`; the build keeps it.
 */
function devWithoutCsp(): Plugin {
  return {
    name: 'dev-without-csp',
    apply: 'serve',
    transformIndexHtml: (html) =>
      html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
  };
}

/**
 * CLAUDE.md rule 2: the shipped file must not contain `<script type="module">`.
 * Rewrites the inlined bundle to a classic script placed at the end of <body> (so #app exists),
 * then checks the hard rules and fails the build if one is broken.
 */
function classicSingleFileGuard(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'classic-single-file-guard',
    apply: 'build',
    enforce: 'post',
    configResolved(c) {
      config = c;
    },
    closeBundle() {
      const file = resolve(config.root, config.build.outDir, 'index.html');
      let html = readFileSync(file, 'utf8');

      const open = /<script\b[^>]*\btype="module"[^>]*>/;
      const match = open.exec(html);
      if (match) {
        const start = match.index;
        const end = html.indexOf('</script>', start);
        if (end < 0) throw new Error('guard: unterminated module script');
        const code = html.slice(start + match[0].length, end);
        html = html.slice(0, start) + html.slice(end + '</script>'.length);
        // Function replacer: the bundle contains `$` sequences that String.replace would interpret.
        html = html.replace('</body>', () => `<script>${code}</script>\n</body>`);
      }

      const problems: string[] = [];
      if (/type="module"/.test(html)) problems.push('module script left in output');
      if (!html.includes(CSP_MARKER)) problems.push('CSP meta tag missing');
      if (/<script[^>]*\ssrc=/.test(html)) problems.push('external script src');
      if (/<link[^>]*\shref=/.test(html)) problems.push('external link href');
      if (/url\(\s*["']?(?!data:)(?!#)[^)"']+\.(woff2?|ttf|png|svg)/.test(html))
        problems.push('font/image referenced by path instead of data URI');
      if (problems.length > 0) {
        throw new Error('classic-single-file-guard: ' + problems.join('; '));
      }
      writeFileSync(file, html);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [devWithoutCsp(), viteSingleFile(), classicSingleFileGuard()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { output: { format: 'iife' } },
  },
});
