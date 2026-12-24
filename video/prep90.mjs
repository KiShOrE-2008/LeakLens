// node prep90.mjs  -> turns whatever is in footage/ into frames for the explainer film (build/clips).
// Only clips named as in SHOOT-GUIDE.md are used; a missing one leaves the photo or 3D shot in its place.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const FF = process.env.FFMPEG || (fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : 'ffmpeg'), cut = JSON.parse(fs.readFileSync('film/cut90.json')), have = {}; fs.mkdirSync('build/clips', { recursive: true });
const DIR = process.env.FOOTAGE || 'footage', files = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
const T = JSON.parse(fs.readFileSync('build/time90.json'));
Object.entries(cut.clips).forEach(([k, [a, b]]) => {
  const f = files.find(n => n.toLowerCase().startsWith(k)); if (!f) return;
  const len = T[b][1] - T[a][0] + .3, dir = `build/clips/${k}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  // skip the first second (the phone settling) when the clip is long enough
  const probe = +execFileSync(FF.replace(/ffmpeg$/, 'ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(DIR, f)]).toString();
  execFileSync(FF, ['-y', '-loglevel', 'error', '-ss', probe > len + 1.5 ? '1' : '0', '-i', path.join(DIR, f), '-t', String(len + .2), '-vf', 'fps=30,scale=1920:1080:force_original_aspect_ratio=increase', '-q:v', '2', `${dir}/%04d.jpg`]);
  have[k] = { file: f, frames: fs.readdirSync(dir).length };
});
fs.writeFileSync('build/clips/index.json', JSON.stringify(have)); console.log('clips found:', Object.keys(have).join(', ') || 'none', '| still needed:', Object.keys(cut.clips).filter(k => !have[k]).join(', ') || 'none');
