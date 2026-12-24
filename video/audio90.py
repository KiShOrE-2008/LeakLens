# Sound for the explainer: narration, a very quiet pad, and the leak's hiss where the picture shows it.
# Writes build/mix90.wav and build/LeakLens-90.srt (subtitles from the same lines). Needs build/time90.json from voice90.mjs.
import json, wave, struct, numpy as np
C = json.load(open('film/cut90.json')); T = json.load(open('build/time90.json')); SR = 48000; D = T['length']; N = round(SR * D); S0 = lambda i: T[i][0]; E0 = lambda i: T[i][1]; t = np.arange(N) / SR; rng = np.random.default_rng(4)
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); win = lambda a, b, f=.5: sm(a, a + f, t) * (1 - sm(b - f, b, t))
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (f / hi) ** 4) * ((f / lo) ** 4 / (1 + (f / lo) ** 4)), len(x))
def wav(p):
    b = open(p, 'rb').read(); i = 12
    while i < len(b):
        k, n = b[i:i+4], struct.unpack('<I', b[i+4:i+8])[0]
        if k == b'fmt ': _, ch, sr, _, _, bits = struct.unpack('<HHIIHH', b[i+8:i+24])
        if k == b'data': d = b[i+8:i+8+n]; break
        i += 8 + n + (n & 1)
    return sr, np.frombuffer(d, '<f4').astype(float) if bits == 32 else np.frombuffer(d, '<i2') / 32768
V = np.zeros(N); srt = []; stamp = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s // 60 % 60, s % 60, round(s % 1 * 1000) % 1000); prev = 0
for id, line, gap in C['cues']:
    sr, x = wav(f'build/say/{id}.wav'); y = np.interp(np.arange(int(len(x) * SR / sr)) / SR, np.arange(len(x)) / sr, x); y *= .11 / np.sqrt((y[np.abs(y) > .02] ** 2).mean()); at = S0(id); j = int(at * SR); y = y[:N - j]; V[j:j+len(y)] += y; end = at + len(y) / SR
    if at < prev or abs(end - E0(id)) > .15: print(id, 'TIMING PROBLEM', at, end, E0(id), prev)
    prev = end; parts = [p.strip() for p in line.replace('T. ', 'T.~').replace('? ', '?|').replace('. ', '.|').replace('~', ' ').split('|')]; w = [len(p) for p in parts]; a = at
    for p, n in zip(parts, w): b = a + (end - at) * n / sum(w); srt.append((a, b, p)); a = b
open('build/LeakLens-90.srt', 'w').write('\n'.join(f'{k+1}\n{stamp(a)} --> {stamp(b)}\n{p}\n' for k, (a, b, p) in enumerate(srt)))
# pad: slow chords, darker for the problem, open for the answer
P = np.zeros(N); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
for a, b, ch in [(0, S0('b1'), [38, 45, 53, 57, 60]), (S0('b1'), S0('c1'), [34, 46, 53, 57, 62]), (S0('c1'), S0('e1'), [36, 43, 55, 60, 64]), (S0('e1'), S0('f1'), [41, 48, 57, 60, 65]), (S0('f1'), S0('g1'), [38, 45, 53, 57, 60]), (S0('g1'), D, [38, 50, 57, 62, 66])]:
    e = win(max(0, a - 1), min(D, b + 1), 2)
    for m in ch: P += e * sum(np.sin(2 * np.pi * hz(m) * h * (1 + d) * t + rng.random() * 6) / h ** 1.8 for h in (1, 2, 3) for d in (-.0012, .0012)) * (.8 + .2 * np.sin(2 * np.pi * .11 * t + m))
P *= .0085 / np.sqrt((P ** 2).mean())
# leak hiss: near the crack, then fading with distance, then under the kit
hiss = band(rng.standard_normal(N), 350, 1700); hiss /= np.sqrt((hiss ** 2).mean()); lvl = .009 * win(S0('a4'), S0('a5'), 1) + .010 * win(S0('b1'), E0('b2'), .8) * (1 - .85 * sm(S0('b2'), S0('b2') + 2.2, t)) + .006 * win(S0("f3"), S0('f4') + 1, .8)
L = P + hiss * lvl; R = L.copy()
# a soft note as the sound reaches each sensor, first left, then right
for h, f, pan in [(C['hits'][0], 880, 0), (C['hits'][1], 660, 1)]:
    j = int((S0('f4') + h) * SR); u = np.arange(int(1.4 * SR)) / SR; p = (np.sin(2 * np.pi * f * u) + .3 * np.sin(4 * np.pi * f * u)) * np.exp(-u * 5) * np.minimum(1, u * 300) * .07; L[j:j+len(p)] += p * (1 if not pan else .25); R[j:j+len(p)] += p * (.25 if not pan else 1)
fade = sm(0, .8, t) * (1 - sm(D - 1.5, D, t)); S = np.stack([(L + V) * fade, (R + V) * fade], 1); S *= min(1, .89 / np.abs(S).max())
# how far the music and effects sit under the voice, sentence by sentence
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); gaps = {i: db(V[int(T[i][0]*SR):int(T[i][1]*SR)]) - db(L[int(T[i][0]*SR):int(T[i][1]*SR)]) for i, *_ in C['cues']}; lo = min(gaps, key=gaps.get); print(f'voice over background: least {gaps[lo]:.1f} dB ({lo}), typical {np.median(list(gaps.values())):.1f} dB')
with wave.open('build/mix90.wav', 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((S * 32767).astype('<i2').tobytes())
