// node stills.mjs <outdir> <width> t1 t2 ...   -> preview stills
import fs from 'node:fs'; import { open, grab } from './browser.mjs';
const [, , out, w, ...ts] = process.argv; fs.mkdirSync(out, { recursive: true });
const { p, close } = await open(+w); console.log(await p.evaluate('window.gpu'));
for (const t of ts) { const s = Date.now(); fs.writeFileSync(`${out}/${(+t).toFixed(2).padStart(5, '0')}.jpg`, await grab(p, +t)); console.log(t, Date.now() - s, 'ms'); }
await close();
