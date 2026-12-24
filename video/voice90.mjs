// Temporary narration for the explainer, one file per cue (build/say/<id>.wav), until a teammate's
// voice replaces it. Then writes build/time90.json: when each cue starts and ends.
import { KokoroTTS } from 'kokoro-js'; import fs from 'node:fs'; fs.mkdirSync('build/say', { recursive: true });
const C = JSON.parse(fs.readFileSync('film/cut90.json')), only = process.argv.slice(2), T = {}; let t = C.start;
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (const [id, line, gap] of C.cues) {
  const f = `build/say/${id}.wav`; if (!fs.existsSync(f) || !only.length || only.includes(id)) await (await tts.generate(line, { voice: 'bf_emma', speed: 1 })).save(f);
  const b = fs.readFileSync(f); let i = 12, rate, len; while (i < b.length) { const k = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (k === 'fmt ') rate = b.readUInt32LE(i + 16); if (k === 'data') { len = n; break; } i += 8 + n + (n & 1); }
  T[id] = [+t.toFixed(3), +(t + len / rate).toFixed(3)]; t += len / rate + gap;
}
T.length = +(t + C.end).toFixed(2); T.endCard = +t.toFixed(3); fs.writeFileSync('build/time90.json', JSON.stringify(T)); console.log('film length', T.length, 's');
