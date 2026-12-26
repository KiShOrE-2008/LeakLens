# Short versions for the live presentation, cut from the finished LeakLens-explainer.mp4.
# python cut90s.py            -> LeakLens-explainer-90s.mp4 and .srt: the problem and the solution
# python cut90s.py solution   -> LeakLens-solution-75s.mp4 and .srt: only the solution
# Whole sentences only. Picture comes from the film; voice and music are laid again so nothing jumps at a join.
# Needs build/time90.json and build/say/*.wav from voice90.mjs.
import json, re, subprocess, sys, wave
import numpy as np

SRC, OUT, TARGET = 'LeakLens-explainer.mp4', 'LeakLens-explainer-90s.mp4', 89.5
MIX = 'build/mix75s.wav' if sys.argv[1:] == ['solution'] else 'build/mix90s.wav'
SR, FPS, FADE = 48000, 30, .3
T = json.load(open('build/time90.json'))
TEXT = {i: s for i, s, _ in json.load(open('film/cut90.json'))['cues']}
HITS = json.load(open('film/cut90.json'))['hits']
SOLUTION = sys.argv[1:] == ['solution']
if SOLUTION: OUT, TARGET = 'LeakLens-solution-75s.mp4', 75.0
# (sentences kept, first and last film second that shows only this part). Frames are held at the ends to fill the pauses.
PARTS = [
    (['a2', 'a2b'], 5.70, 15.90),
    (['a4'], 18.95, 24.80),
    (['b1', 'b2'], 29.92, 40.70),
    (['c1'], 47.25, 51.95),
    (['d1', 'd2', 'd3'], 60.78, 74.35),
    (['e3', 'e4'], 89.30, 100.60),
    (['f2', 'f3', 'f4', 'f5'], 106.56, 129.85),
    (['h2'], 151.15, T['length'] - .9),   # the end card is held, not faded out, so it can stay on screen
]
if SOLUTION: PARTS = [
    (['c1'], 48.60, 51.95),
    (['d1', 'd2', 'd3', 'd4'], 60.78, 79.40),
    (['e2', 'e3', 'e4'], 84.55, 100.60),
    (['f2', 'f3', 'f4', 'f5'], 106.56, 129.85),
    (['g2'], 140.92, 144.60),
    (['h2'], 151.15, T['length'] - .9),
]
GAP, LEAD = .5, .6   # pause between parts, and before the first word

# ---- new timeline
S, E, segs, t = {}, {}, [], LEAD
for n, (ids, p0, p1) in enumerate(PARTS):
    off = t - T[ids[0]][0]                       # film time + off = new time
    for i in ids: S[i], E[i] = T[i][0] + off, T[i][1] + off
    a = 0 if n == 0 else t - GAP / 2 - FADE / 2
    last = n == len(PARTS) - 1
    b = T['length'] + off if last else E[ids[-1]] + GAP / 2 + FADE / 2
    segs.append((a, b, p0, p1, off))
    t = E[ids[-1]] + GAP
D = segs[-1][1]
speed = max(1, D / TARGET)
print(f'length {D:.2f} s, played {speed:.3f}x -> {D / speed:.2f} s')

# ---- sound: voice, a quiet pad, the leak's hiss and the two sensor notes (as in audio90.py)
N = round(SR * D); x = np.arange(N) / SR; rng = np.random.default_rng(4)
sm = lambda a, b, v: (lambda u: u * u * (3 - 2 * u))(np.clip((v - a) / (b - a), 0, 1))
win = lambda a, b, f=.5: sm(a, a + f, x) * (1 - sm(b - f, b, x))
V = np.zeros(N)
for i in S:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'build/say/{i}.wav', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, '<f4').astype(float)
    y = y * .11 / np.sqrt((y[np.abs(y) > .02] ** 2).mean())
    j = round(S[i] * SR); V[j:j + len(y)] += y
    assert abs(len(y) / SR - (E[i] - S[i])) < .15, i
P = np.zeros(N); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = {'b1': [34, 46, 53, 57, 62], 'c1': [36, 43, 55, 60, 64], 'e3': [41, 48, 57, 60, 65], 'f2': [38, 45, 53, 57, 60], 'h2': [38, 50, 57, 62, 66]}
marks = [(S[i], ch) for i, ch in CH.items() if i in S]
if not SOLUTION: marks.insert(0, (0, [38, 45, 53, 57, 60]))
marks[0] = (0, marks[0][1])
for n, (a, ch) in enumerate(marks):
    b = marks[n + 1][0] if n + 1 < len(marks) else D
    e = win(max(0, a - 1), min(D, b + 1), 2)
    for m in ch:
        P += e * sum(np.sin(2 * np.pi * hz(m) * h * (1 + d) * x + rng.random() * 6) / h ** 1.8 for h in (1, 2, 3) for d in (-.0012, .0012)) * (.8 + .2 * np.sin(2 * np.pi * .11 * x + m))
P *= .0085 / np.sqrt((P ** 2).mean())
F = np.fft.rfft(rng.standard_normal(N)); f = np.fft.rfftfreq(N, 1 / SR)
hiss = np.fft.irfft(F / (1 + (f / 1700) ** 4) * ((f / 350) ** 4 / (1 + (f / 350) ** 4)), N); hiss /= np.sqrt((hiss ** 2).mean())
level = .006 * win(S['f3'], S['f4'] + 1, .8)
if not SOLUTION: level = level + .009 * win(S['a4'], E['a4'] + .4, 1) + .010 * win(S['b1'], E['b2'], .8) * (1 - .85 * sm(S['b2'], S['b2'] + 2.2, x))
hiss *= level
L = P + hiss; R = L.copy()
for h, hzv, right in [(HITS[0], 880, 0), (HITS[1], 660, 1)]:
    j = round((S['f4'] + h) * SR); u = np.arange(int(1.4 * SR)) / SR
    p = (np.sin(2 * np.pi * hzv * u) + .3 * np.sin(4 * np.pi * hzv * u)) * np.exp(-u * 5) * np.minimum(1, u * 300) * .07
    L[j:j + len(p)] += p * (.25 if right else 1); R[j:j + len(p)] += p * (1 if right else .25)
fade = sm(0, .5, x) * (1 - sm(D - 1.5, D, x)); mix = np.stack([(L + V) * fade, (R + V) * fade], 1); mix *= min(1, .89 / np.abs(mix).max())
with wave.open(MIX, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())

# ---- subtitles, in the final speed
stamp = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s // 60 % 60, s % 60, int(s % 1 * 1000)); srt = []
for i in S:
    q = [s.strip() for s in re.split(r'(?<=[.?])\s+', TEXT[i])]; a = S[i]
    for s in q: b = a + (E[i] - S[i]) * len(s) / sum(map(len, q)); srt.append((a / speed, b / speed, s)); a = b
open(OUT[:-4] + '.srt', 'w').write('\n'.join(f'{k}\n{stamp(a)} --> {stamp(b)}\n{s}\n' for k, (a, b, s) in enumerate(srt, 1)))

# ---- picture
fl, prev = [f'[0:v]split={len(segs)}' + ''.join(f'[i{n}]' for n in range(len(segs)))], 'v0'
for n, (a, b, p0, p1, off) in enumerate(segs):
    p0, p1 = max(p0, a - off), min(p1, b - off)
    head, tail = p0 + off - a, b - (p1 + off)
    print(f'part {n + 1}: {a:6.2f}-{b:6.2f}  film {p0:.2f}-{p1:.2f}  held {head:.2f}/{tail:.2f}')
    fl.append(f'[i{n}]trim={p0:.3f}:{p1:.3f},setpts=PTS-STARTPTS,tpad=start_mode=clone:start_duration={head:.3f}:stop_mode=clone:stop_duration={tail + .1:.3f},trim=duration={b - a:.3f},fps={FPS},settb=1/{FPS}[v{n}]')
for n in range(1, len(segs)):
    fl.append(f'[{prev}][v{n}]xfade=transition=fade:duration={FADE}:offset={segs[n][0]:.3f}[x{n}]'); prev = f'x{n}'
fl.append(f'[{prev}]fade=t=in:d=0.4,setpts=PTS/{speed:.6f},fps={FPS},format=yuv420p[v]')
fl.append(f'[1:a]atempo={speed:.6f},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', SRC, '-i', MIX, '-filter_complex', ';'.join(fl), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], check=True)
print('wrote', OUT)
json.dump({'joins': [s[0] / speed for s in segs[1:]], 'cues': {i: S[i] / speed for i in S}}, open(MIX[:-4] + '.json', 'w'))
