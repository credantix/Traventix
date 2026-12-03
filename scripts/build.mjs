import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const files = {
  'index.html':'text/html; charset=utf-8',
  'style.css':'text/css; charset=utf-8',
  'app.mjs':'text/javascript; charset=utf-8',
  'services.mjs':'text/javascript; charset=utf-8',
  'provider.mjs':'text/javascript; charset=utf-8',
  'planner.mjs':'text/javascript; charset=utf-8'
};
const assets = {};
for (const [name,type] of Object.entries(files)) {
  const body = await readFile(new URL('dist/' + name, root), 'utf8');
  assets['/' + name] = {type,body};
}
assets['/'] = assets['/index.html'];
const source = await readFile(new URL('server/worker.mjs', root), 'utf8');
await mkdir(new URL('dist/server/', root), {recursive:true});
await writeFile(new URL('dist/server/index.js', root), source + '\nexport default createWorker(' + JSON.stringify(assets) + ');\n');
await copyFile(new URL('server/trip-store.mjs',root),new URL('dist/server/trip-store.mjs',root));
