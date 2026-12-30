// Build a dependency-free, single-file fallback for a local demo without an HTTP server.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const read=name=>readFileSync(new URL(`./dist/${name}`,import.meta.url),'utf8');
const engine=read('engine.mjs').replace(/^export\s+/gm,'');
const app=read('app.mjs').replace(/^import .*? from '\.\/engine\.mjs';\r?\n/,'');
if(/^import\s/m.test(app))throw new Error('Unexpected module import in app.');
const html=read('index.html').replace('<link rel="stylesheet" href="./styles.css">',`<style>\n${read('styles.css')}\n</style>`).replace('<script type="module" src="./app.mjs"></script>',`<script type="module">\n${engine}\n${app}\n</script>`);
const output=process.argv[2];if(!output)throw new Error('Usage: node build-offline.mjs <output.html>');
writeFileSync(resolve(output),html,'utf8');
console.log(`Wrote ${resolve(output)} (${Buffer.byteLength(html)} bytes)`);
