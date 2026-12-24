// Narration, generated locally (Kokoro-82M, Apache-2.0).
import { KokoroTTS } from 'kokoro-js'; import fs from 'node:fs'; fs.mkdirSync('build', { recursive: true });
// Script v2 (SCRIPT-v2.md), for the 60 s cut.
const L = [
  'Chennai loses up to forty percent of its treated water, mostly through leaks no one can see.',
  'Flow meters at each end of a main show when water goes in, but never comes out.',
  'When a pipe cracks, pressure loggers, one every one and a half kilometres, are timed by GPS to the millisecond.',
  'The pressure wave reaches two loggers a few milliseconds apart, and the section lights up.',
  'Only then does the portable kit go out, clamped to this one section, listening from both sides.',
  'The crew gets the dig spot, the valves to close, and a check for dirty water.',
  'One small dig, instead of a whole road.'
];
const t = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (let i = 0; i < L.length; i++) { const a = await t.generate(L[i], { voice: 'bf_emma', speed: .97 }); await a.save(`build/v${i}.wav`); console.log(i, (a.audio.length / a.sampling_rate).toFixed(2), 's'); }
