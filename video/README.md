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

## The explainer film (photos + dashboard map + 3D)

One leak in T. Nagar, start to finish, about 2 min 45 s. The narration is in `film/cut90.json`, one sentence per cue; pictures follow the cue ids, so changing a line keeps its picture in step. What to film is in `SHOOT-GUIDE.md`.

```
npm start               # in the repo root, in another terminal: the dashboard to capture
node capture.mjs        # map and crew view stills
node voice90.mjs        # narration and build/time90.json (add cue ids to redo only those)
python audio90.py       # sound mix and build/LeakLens-90.srt subtitles
node prep90.mjs         # clips from footage/ (a missing one leaves the photo or 3D shot)
node render90.mjs       # LeakLens-explainer.mp4, 1080p
```

- `film/cut90.js`: scenes, map camera, labels and subtitles
- `film/story.js`: the 3D shots, restaged from `streetB.js`
- `photos/`: openly licensed photos; `credits.json` holds author, licence and source. Credits show on screen and on the end card, so keep them
- `stills90.mjs`: quick preview frames, for example `node stills90.mjs build/s90 960 30 54.5`
