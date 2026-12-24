# python sheet.py out.jpg cols width a.jpg b.jpg ...  -> contact sheet
import sys, subprocess, imageio_ffmpeg
o, c, w, *f = sys.argv[1:]; c = int(c); n = len(f); r = -(-n // c)
a = [imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error']
for x in f: a += ['-i', x]
lay = '|'.join('+'.join(['w0'] * (i % c)) or '0' for i in range(n)).split('|'); lay = [f"{x}_{'+'.join(['h0'] * (i // c)) or '0'}" for i, x in enumerate(lay)]
fc = ''.join(f'[{i}]scale={w}:-1[s{i}];' for i in range(n)) + ''.join(f'[s{i}]' for i in range(n)) + (f"xstack=inputs={n}:layout={'|'.join(lay)}:fill=black" if n > 1 else 'copy')
subprocess.run(a + ['-filter_complex', fc, '-frames:v', '1', '-q:v', '2', o], check=True)
