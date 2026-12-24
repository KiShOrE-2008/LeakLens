// node render90.mjs [out.mp4]  -> renders the explainer at 1080p30, four stretches at a time, and joins the sound.
import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process'; import { open } from './browser.mjs';
const FF = process.env.FFMPEG || (fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : 'ffmpeg'), out = process.argv[2] || 'LeakLens-explainer.mp4', FPS = 30, T = JSON.parse(fs.readFileSync('build/time90.json')), t0 = Date.now();
const cuts = [0, T.b1[0], T.d4[0], T.f3[0], T.length], seg = i => `build/seg90-${i}.mp4`;
await Promise.all(cuts.slice(0, -1).map(async (a, i) => {
  const { p, close } = await open(1920, 4, 'cut90.html'), ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '30000', seg(i)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
  for (let n = Math.round(a * FPS); n < Math.round(cuts[i + 1] * FPS); n++) if (!ff.stdin.write(Buffer.from(await p.evaluate(t => frame(t), n / FPS), 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
  ff.stdin.end(); await done; await close(); console.log(`part ${i + 1} done, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}));
fs.writeFileSync('build/seg90.txt', cuts.slice(0, -1).map((_, i) => `file 'seg90-${i}.mp4'`).join('\n'));
execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'build/seg90.txt', '-i', 'build/mix90.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]); console.log('wrote', out);
