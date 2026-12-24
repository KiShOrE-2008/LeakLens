// Narration, generated locally (Kokoro-82M, Apache-2.0).
import { KokoroTTS } from 'kokoro-js'; import fs from 'node:fs'; fs.mkdirSync('build', { recursive: true });
const L = ['Beneath every city runs a hidden network of water mains, ten to fifty kilometres across.', 'When a pipe cracks underground, treated water is lost long before anyone notices.', "Leak Lens doesn't listen everywhere, all the time. It monitors the entire network by section,", 'then pinpoints the exact spot, only where water is lost.', 'So crews dig at one spot, instead of opening up the whole road.'];
const t = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (let i = 0; i < L.length; i++) { const a = await t.generate(L[i], { voice: 'bf_emma', speed: .97 }); await a.save(`build/v${i}.wav`); console.log(i, (a.audio.length / a.sampling_rate).toFixed(2), 's'); }
