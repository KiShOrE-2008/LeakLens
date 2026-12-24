# LeakLens film

A 40-second 3D film of how LeakLens works. It is drawn with three.js and rendered frame by frame, so every colour, position and time can be edited.

```
npm install
python -m pip install imageio-ffmpeg numpy
node voice.mjs          # narration, made locally
python audio.py         # music and effects
node render.mjs build/film4k.mp4 3840 60
node finish.mjs         # joins picture and sound
```

- `film/cityA.js`: shot 1, the miniature Chennai and its water mains
- `film/streetB.js`: shots 2 to 5. The event times are in `T` near the top
- `stills.mjs`: quick preview frames, for example `node stills.mjs build/s 1280 5 14 29`

The network, distances along the pipe and landmarks are stylised, not to scale. The tablet map is the real T. Nagar map from `public/map-data.js` (© OpenStreetMap contributors).

For the 60-second cut, where only the pipe section is slower, add `60`: `python audio.py 60`, `node render.mjs build/film4k-60s.mp4 3840 60 0 60 17 60`, `node finish.mjs 60`. The timing is in `film/warp.js`.
