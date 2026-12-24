import { execFileSync } from 'node:child_process'; const FF = process.env.FFMPEG || execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();
const c60 = process.argv[2] === '60', D = c60 ? '60' : '40', T = c60 ? '60' : '', N = c60 ? '-60s' : ''; // node finish.mjs [60]
const run = (...a) => execFileSync(FF, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }), A = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '256k', '-t', D, '-movflags', '+faststart'], src = `build/film4k${N}.mp4`;
run('-i', src, '-i', `build/mix${T}.wav`, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...A, `LeakLens-film${N}-4K.mp4`);
run('-i', src, '-i', `build/score${T}.wav`, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...A, `LeakLens-film${N}-4K-no-voice.mp4`);
run('-i', src, '-i', `build/mix${T}.wav`, '-map', '0:v', '-map', '1:a', '-vf', 'scale=1920:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', ...A, `LeakLens-film${N}-1080p.mp4`);
