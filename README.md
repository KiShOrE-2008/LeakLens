# LeakLens

LeakLens finds hidden leaks in underground water mains in three stages, instead of listening to every metre of pipe all the time:

1. **Is water missing?** Flow meters at each end of a main, or on each branch of a street zone, show water going in that never comes out.
2. **Which section?** Pressure loggers, one every 1.5 km on a main or one at each street junction, show where pressure dropped. A burst's pressure wave reaches the two loggers either side at slightly different times.
3. **Exactly where?** A portable acoustic kit is taken only to that section. Two kit nodes hear the leak at slightly different times, and that difference shows where to dig.

This repository holds a browser prototype built for the FutureX 2026 ideathon (theme: Water Conservation & Resource Management). The meters, loggers, kit, pipes and readings are simulated. The street map of T. Nagar, Chennai is real.

![LeakLens City view: a burst flagged between two loggers, then pinpointed by the portable kit](docs/main.png)

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install and no build step.

```bash
git clone https://github.com/KiShOrE-2008/LeakLens.git
cd LeakLens
npm start
```

Open <http://localhost:3000>. It works without an internet connection.

To use another port, run `PORT=8080 npm start`. `npm run dev` restarts the server when `server.js` changes.

## Put it on Vercel

1. Import this repository in Vercel. Leave the build settings as they are, since `vercel.json` sets them.
2. Add an environment variable named `DEVICE_KEY_SECRET`. Use a long random value, for example from `openssl rand -hex 32`, and do not put it in the repository.
3. Deploy, then open `/api/health` on your site. It should show `"ok": true`.

Optional: connect an Upstash Redis database to the project from Vercel's Storage tab, then redeploy. Vercel can run several copies of the server, and Redis lets them share the packet numbers already used. Without it, a repeated packet could get through if it reaches a different copy. Made-up signatures and stolen keys are always blocked.

## Things to try

Click **Guided demo** in the header for an 8-step walkthrough (Next ▸ / Back, or the arrow keys; Esc exits). It sets up each step itself (step 7 shows the leak underground in 3D, step 8 the crew phone) and freezes the clock, so you only have to talk.

To explore on your own, the page opens on **City**: a real map of western Chennai with a 22.7 km trunk main from Chembarambakkam to T. Nagar (route assumed along main roads) and the city's street zones. Use the switch in the header for **Street zone (T. Nagar)** and **Crew phone**.

**City**

| Do this | What happens |
|---|---|
| Simulate burst | The meters show water missing (Stage 1). The two loggers that see the pressure drop first box a 1.5 km section and estimate the spot (Stage 2). The pressure-trace chart shows the two drops arriving Δt apart |
| Send kit to this section | Hydrophones go only to the stretch Stage 2 pointed to, and give "Dig X m from L…" to within about 1 m (Stage 3) |
| Simulate slow leak | Water is missing but no logger sees a pressure drop. If the gap is inside the meters' 1.5% error, it is reported as too small to see |
| Move the time slider into a filling window (for example 04:45), then simulate a burst | "Surge ignored": loggers wait until pressure has been steady for 30 minutes, so filling surges are not taken for bursts |
| Move the time slider outside the pumping schedule | No supply: loggers sleep and nothing can be detected |
| Click a logger on the map | Logger history: its pressure over 24 hours, with filling surges and any burst |
| 14-day trend tab | The meter gap per day; a slow leak is flagged only after 3 days in a row above the meter error |
| Zones tab, or click T. Nagar on the map | Street zones ranked by water lost (T. Nagar live, others sample); T. Nagar opens its street view |
| Network health tab | Battery, last report and signal for every meter and logger |
| Create work order (after the kit finds a burst) | A printable work order; "Open on crew phone" sends it to the Crew phone view |

**Street zone (T. Nagar)**

| Do this | What happens |
|---|---|
| Open the view | Branch B is missing water and pressure is down at N2 and N5, so North Usman Rd is the suspect section |
| Deploy portable kit | Kit nodes are clamped along the suspect pipe and find the leak about 80 m from N2 |
| Click any pipe | A leak starts there. After meters and pressure agree for three readings in a row, the suspect section is shown; deploy the kit to find the spot |
| Click a plastic pipe, then deploy the kit | Plastic carries sound poorly, so the kit nodes go about 26 m apart (61 m on cast iron, 158 m on ductile iron) |
| Create work order, then Crew phone | The crew sees the job with a Navigate link, checklist and photo; Mark repaired clears the leak |
| Large leak | A contamination warning appears: low pressure can pull dirty water in |
| More scenarios → Add illegal tap | Water goes missing but no logger sees a pressure drop, so it is reported as a possible illegal tap |
| More scenarios → Send fake packet | The server rejects a made-up signature, a stolen key or a repeated packet, in turn |
| Untick "Show real leak spot" | You see only what the system worked out |

## How it works

1. **Stage 1: water balance.** Water in is compared with water out (or with home meters). A gap larger than the meters' own error means water is being lost. Night flow above normal use confirms it.
2. **Stage 2: pressure.** Loggers measure pressure only. In the street zone, the pipe whose two end loggers dropped most is the suspect section. On the main, a burst sends a pressure wave both ways; the arrival-time difference Δt at the two loggers either side gives a first estimate.
3. **Stage 3: sound.** The kit's nodes are GPS-timed, so their recordings line up. Cross-correlating two recordings gives Δt, and the distance from the first node is:

   ```
   x = (L − c × Δt) / 2
   ```

   L is the distance between the two nodes and c is the speed of sound along the pipe (about 1,200 m/s on cast iron, 400 m/s on plastic).
4. **Confidence.** The checks add up in stage order: missing water (25%), night flow (15%), pressure drop (20%) and leak sound from the kit (40%).
5. **Report.** Logger and meter alerts are signed with HMAC-SHA256. Each device has its own key, and packets are numbered so that old ones cannot be sent again.

The street zone map has a scale bar, and every dig spot has an "Open in Google Maps" link, so distances can be checked on the real street. Distances are measured along the pipe, not in a straight line. Below the map are tabs for water meters, a pressure chart per logger, the correlation chart, and Records (the signed event log and pipes ranked for replacement):

![Street zone: the portable kit finds the leak 80 m from logger N2 on North Usman Rd](docs/dashboard.png)

## Results

All results come from simulated data. Accuracy on real pipes has not been measured; the test rig in `LeakLens.md` §11 is the next step.

- **City main (22.7 km), six bursts in a row:** the correct 1.5 km section every time. Stage 2 alone was 2–15 m off (its error band is ±30–45 m); with the kit, the spot was within about 1 m.
- **Street zone:** cast iron N2–N5, under 1 m off. Ductile iron N3–N4, 2 m off. Plastic N4–N6 (19 kit nodes, 3 moves), under 1 m off. Small leak in daytime, 1 m off.
- **No false alarms** from filling surges, and slow leaks inside the meter error are reported as too small to see.

The tests allow for real sources of error: each pipe carries sound up to 5% faster or slower than assumed, and kit node clocks differ by about 0.1 ms.

## What is real and what is simulated

- **Real:** the streets, buildings and parks, and the calculations (water balance, pressure-drop and wave timing, cross-correlation, distance, and signing and checking packets).
- **Simulated:** the pipe network, meters, loggers, kit, sound recordings, pressure and flow readings, and leaks. The route of the main is assumed along real main roads, its pumping schedule is an example, zones other than T. Nagar carry sample numbers, and savings use ₹15–50 per kL (estimate).
- **Not built yet:** the ESP32 loggers and kit nodes, and the LoRa radio link.

The page plays the part of every device, so the server gives it new device keys each time it opens. In a real system each key would stay on its own device.

## Project files

```
server.js              Web server for running it on a laptop
lib/telemetry.js       Device keys and packet checks
api/                   The same checks as Vercel functions
public/index.html      Dashboard page
public/app.js          Street zone: simulation, detection and drawing
public/trunk.js        City view (main, zones, charts) and the view switch
public/demo.js         Guided demo
public/features/water-lost.js  Live count of water lost, on the City start panel
public/ops.js          Savings, device health, work orders and the crew phone view
public/city-data.js    Saved main roads, lakes and suburb names of western Chennai
public/map-data.js     Saved street map and pipe routes
public/styles.css      Styles
LeakLens.md            Full project write-up
LeakLens-Abstract.md   Two-page abstract (editable source)
LeakLens-Abstract.pdf  Two-page abstract
LeakLens-Research.md   Chennai research and design notes (editable source)
LeakLens Project and Chennai Research.pdf   The same, as a PDF
Leaklens.pptx          Pitch deck (10 slides)
docs/                  Screenshots used in the README, abstract and deck
```

It is written in plain JavaScript with no libraries.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License. The main's assumed route was computed with the public OSRM router on OpenStreetMap data.
