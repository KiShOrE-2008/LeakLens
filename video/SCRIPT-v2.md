# LeakLens film: revised script (v2, 60-second cut)

A proposal for Madhavi. It keeps every existing 3D shot and event time and changes only the
**narration**, **on-screen text** and **end card**, so the three.js work is reused as it is.

It uses the existing **60-second cut** (`warp.js`), because 40 seconds is too short to name the
three stages. Times below are in the **60 s output**; the film times in brackets are what
`voice.mjs` / `audio.py` use (`audio.py` converts film time to output time with `M()`).

## What changes, in one line each

1. **Name the three stages on screen**, matching the dashboard: ① Is water missing? ② Which section? ③ Exactly where?
2. **Chennai and numbers in the narration**: 30–40% lost, 1.5 km sections, about 20 devices, dig spot within about 1 m.
3. **A hook at the start and an end card at the finish** (title, tagline, team).
4. **Fix the section label**: it says "10 km"; our logger sections are **1.5 km**.

## Timeline

| Output time (film time) | Picture (existing) | Narration (new) | On-screen text (new) |
|---|---|---|---|
| 0.0–8.3 (0–7.2) | Miniature Chennai and its water mains | **VO1 at 0.9 (0.90):** "Chennai loses up to forty percent of its treated water, mostly through leaks no one can see." | 0.5–4.5: **LeakLens** / *Find the leak, not just the loss* |
| 8.3–17.4 (7.2–12.5) | Street cutaway; flow-meter hologram appears at 10.0 (8.2) | **VO2 at 9.5 (7.92):** "Flow meters at each end of a main show when water goes in, but never comes out." | 10.0–17.0: **① Is water missing?** next to the meter hologram |
| 17.4–25.9 (12.5–17.4) | The pipe cracks; water escapes | **VO3 at 18.0 (12.84):** "When a pipe cracks, pressure loggers, one every one and a half kilometres, are timed by GPS to the millisecond." | none |
| 25.9–39.0 (17.4–25.0) | Pressure wave reaches loggers A and B; section turns amber at 31.9 (20.9) | **VO4 at 27.0 (18.05):** "The pressure wave reaches two loggers a few milliseconds apart, and the section lights up." | 26.0–38.5: **② Which section?** Change the "10 km" label to **"1.5 km section"** |
| 39.0–50.7 (25.0–31.8) | Kit nodes clamp on (39.0), hear the leak (41.2), "Leak pinpointed" (46.4) | **VO5 at 38.5 (24.71):** "Only then does the portable kit go out, clamped to this one section, listening from both sides." | 39.0–46.0: **③ Exactly where?** From 46.4: *Dig spot within about 1 m (simulated)* |
| 50.7–56.6 (31.8–36.6) | The tablet with the real T. Nagar map | **VO6 at 47.5 (29.92):** "The crew gets the dig spot, the valves to close, and a check for dirty water." | 51.0–56.0, small: *About 20 fixed devices watch a 23 km main* |
| 56.6–60.0 (36.6–40.0) | "Leak repaired" | **VO7 at 55.0 (35.00):** "One small dig, instead of a whole road." | none |
| 60.0–64.0 (new, 4 s) | Hold the last frame, fade to dark | none (music resolves) | **End card:** LeakLens · *Find the leak, not just the loss* · Team Tux · Chennai Institute of Technology · FutureX 2026 |

Word counts are sized at about 2.5 words a second, so each line ends before the next starts.

## Optional extras (if there is time)

- **Supply-aware line**, our most Chennai-specific point. Add it as a caption during the amber section (about 32–38 s): *Loggers judge pressure only when the pipe is full, so alternate-day filling surges raise no false alarms.*
- **Real prototype cut-in:** 6–8 seconds of the dashboard's guided demo (steps 3 and 6), just before the end card, captioned *Working prototype: real Chennai maps, simulated readings.* Judges see that it is not only an animation.
- **Voice:** the current voice (`bf_emma`) is a British-accented synthetic voice. A team member reading these seven lines would feel more authentic for a Chennai pitch. The timings above still apply if each line stays near its length.

## Changes in the code

**`voice.mjs`**: replace `L` with the seven lines above (VO1 to VO7).

**`audio.py`**: the narration start list `[.9, 9.2, 17.6, 25.6, 33.6]` becomes the film times
`[0.90, 7.92, 12.84, 18.05, 24.71, 29.92, 35.00]`, and the 60 s cut gains the 4 s end card (`D = 64` when `CUT`).

**`film/streetB.js`**: the `l15` label draws `'10 km'`; change it to `'1.5 km section'`.

**Stage labels and end card**: screen-space text, drawn in `post.final()` as a 2D canvas layer over
the picture, so they stay sharp and do not move with the camera. Use the dashboard's colours:
done = green `#24713f`, active = blue `#0b6fa4`.

**`render.mjs` / `finish.mjs`**: render the 60 s cut to 64 s (`node render.mjs build/film4k-60s.mp4 3840 60 0 64 17 60`), then join it with the new audio.

## Facts used (all already in the project docs)

| Claim | Source in the project |
|---|---|
| Chennai loses about 30–40% (World Bank: about 40%) | `LeakLens-Research.md`, Summary |
| A logger every 1.5 km; about 20 fixed devices on a main | `LeakLens.md` §4–5 |
| 23 km main (the prototype's assumed route is 22.7 km) | `LeakLens.md` §10.1 |
| Dig spot within about 1 m: **simulation only** | `LeakLens.md` §10.3; keep the word "simulated" on screen |
| Low pressure can let dirty water in (Arumbakkam, March 2026) | `LeakLens-Research.md`, Problem statement |
