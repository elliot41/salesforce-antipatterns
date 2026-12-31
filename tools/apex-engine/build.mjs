// Bundles Napex and its standard schema into one Web Worker: npm install, then node build.mjs
import { build } from 'esbuild'; import { readdirSync, readFileSync, existsSync, statSync, realpathSync } from 'fs'; import { join, resolve } from 'path';
const P = realpathSync('node_modules/@napex/cli/packages'); const pk = {};
const scan = (d, n) => { for (const e of readdirSync(d, { withFileTypes: true })) if (e.isDirectory() && e.name !== 'node_modules') { const x = join(d, e.name); if (existsSync(join(x, 'package.json'))) { const j = JSON.parse(readFileSync(join(x, 'package.json'))); if (j.name) pk[j.name] = { x, j }; } if (n) scan(x, n - 1); } }; scan(P, 1);
const standard = []; const walk = d => { for (const e of readdirSync(d)) { const x = join(d, e); if (statSync(x).isDirectory()) { if (!/^(communities|person-accounts|multi-account-contacts|labels)$/.test(e)) walk(x); } else standard.push(x); } }; walk(join(P, 'schema/standard'));
const r = await build({ entryPoints: ['worker.js'], bundle: true, format: 'iife', platform: 'browser', target: 'es2024', minify: true, outfile: '../../assets/apex/worker.js', metafile: true, logLevel: 'error',
 define: { 'process.env.NAPEX_NO_CACHE': '"1"', 'process.env': '{}', 'process.platform': '"linux"', 'import.meta.dirname': 'undefined' },
 plugins: [{ name: 'x', setup(b) {
  b.onResolve({ filter: /^virtual:standard-schema$/ }, () => ({ path: 'standard-schema', namespace: 'data' }));
  b.onLoad({ filter: /.*/, namespace: 'data' }, () => ({ resolveDir: '/', loader: 'js', contents: standard.map((f, i) => `import f${i} from ${JSON.stringify('bin:' + f)};`).join('\n') + `\nexport default {${standard.map((f, i) => `${JSON.stringify(f.replace(P, '/pk'))}: f${i}`).join(',')}};` }));
  b.onResolve({ filter: /^bin:/ }, a => ({ path: a.path.slice(4), namespace: 'bin' }));
  b.onLoad({ filter: /.*/, namespace: 'bin' }, a => ({ contents: readFileSync(a.path), loader: 'binary' }));
  b.onResolve({ filter: /^@napex\// }, a => { const [, n, ...rest] = a.path.split('/'); const p = pk['@napex/' + n]; const sub = rest.length ? './' + rest.join('/') : '.'; let e = p.j.exports ?? p.j.main; if (typeof e === 'object') e = e[sub] ?? e; if (typeof e === 'object') e = e.default ?? e.import; let f = join(p.x, e); if (!existsSync(f)) f = f.replace(/\.ts$/, '.js'); return { path: f }; });
  b.onResolve({ filter: /^(node:)?(fs|zlib)$/ }, a => ({ path: resolve('shim/' + a.path.replace('node:', '') + '.js') }));
  b.onResolve({ filter: /^(node:)?path$/ }, () => ({ path: resolve('node_modules/path-browserify/index.js') }));
  b.onResolve({ filter: /^node:|^(url|os|crypto|child_process|worker_threads|util|module|assert)$/ }, () => ({ path: resolve('shim/any.cjs') }));
  b.onLoad({ filter: /@napex.*\.(ts|js|mjs)$/ }, a => { const s = readFileSync(a.path, 'utf8'); return s.includes('import.meta.url') ? { contents: s.replaceAll('import.meta.url', JSON.stringify('file://' + a.path.replace(P, '/pk'))), loader: a.path.endsWith('ts') ? 'ts' : 'js' } : undefined; });
 } }] });
console.log((r.metafile.outputs['../../assets/apex/worker.js'].bytes / 1e6).toFixed(2), 'MB'); 
