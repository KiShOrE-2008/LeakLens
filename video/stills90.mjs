// node stills90.mjs <outdir> <width> t1 t2 ...  -> preview frames of the 90 s film
import fs from 'node:fs'; import { open } from './browser.mjs';
const [, , out, w, ...ts] = process.argv; fs.mkdirSync(out, { recursive: true }); const { p, close } = await open(+w, 4, 'cut90.html');
for (const t of ts) fs.writeFileSync(`${out}/${(+t).toFixed(1).padStart(4, '0')}.jpg`, Buffer.from(await p.evaluate(t => frame(t), +t), 'base64')); await close();
