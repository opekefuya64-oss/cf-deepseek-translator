import { readFileSync } from 'node:fs';
import * as esbuild from 'esbuild';
import { header, script, validateAssets, publish } from './artifacts.mjs';
const config = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
  minifyWhitespace: true,
  metafile: true,
  banner: { js: header },
  loader: { '.css': 'text' },
  plugins: [
    {
      name: 'distribution',
      setup(b) {
        b.onLoad({ filter: /\.(wav|mp3)$/ }, ({ path }) => ({
          loader: 'text',
          contents:
            'data:audio/' +
            (path.endsWith('.wav') ? 'wav' : 'mpeg') +
            ';base64,' +
            readFileSync(path).toString('base64'),
        }));
        b.onEnd((r) => {
          if (r.errors.length) return;
          const graph = r.metafile.inputs,
            visited = new Set(),
            stack = new Set();
          function check(id) {
            if (stack.has(id)) throw Error('Import cycle: ' + [...stack, id].join(' -> '));
            if (visited.has(id)) return;
            stack.add(id);
            for (const dep of graph[id].imports) {
              if (dep.external || dep.kind === 'dynamic-import' || dep.path.includes('node_modules/'))
                throw Error('Runtime dependency: ' + dep.path);
              check(dep.path);
            }
            visited.add(id);
            stack.delete(id);
          }
          check('src/main.ts');
          if (r.outputFiles.length !== 1) throw Error('Expected a single userscript');
          const output = r.outputFiles[0];
          validateAssets(output.text);
          publish(script, output.contents);
          console.log(visited.size + ' inputs, ' + output.contents.length + ' bytes');
        });
      },
    },
  ],
};
if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(config);
  await ctx.watch();
} else await esbuild.build(config);
