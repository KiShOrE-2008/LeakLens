# LeakLens

LeakLens finds hidden leaks in underground water pipes by listening to them. Two sensors hear the same leak at slightly different times, and that difference shows where along the pipe to dig.

This repository holds a browser prototype built for the FutureX 2026 ideathon (theme: Water Conservation & Resource Management). The sensors, pipes and readings are simulated. The street map of T. Nagar, Chennai is real.

![LeakLens dashboard showing a leak 80 m from sensor N2](docs/dashboard.png)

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

| Do this | What happens |
|---|---|
| Open the page | A leak on pipe N2–N5 has already been found, about 80 m from N2 |
| Click any pipe | A leak starts there, and the system finds it after three loud readings |
| Set the leak size to Small, switch to Day, then click a pipe | Traffic noise usually hides the exact spot, so only the branch is known. Switch to Night to find it |
| Add illegal tap | Water goes missing but no sensor hears a leak, so it is reported as possible theft |
| Send fake packet | The server rejects a made-up signature, a stolen key or a repeated packet, in turn |
| Untick "Show real leak spot" | You see only what the system worked out |

## How it works

1. **Listen.** Each sensor compares the sound it hears with the normal quiet level of its pipe. Three readings in a row above 1.5 times that level raise an alert.
2. **Locate.** The recordings from two neighbouring sensors are cross-correlated to get the arrival-time difference Δt. The distance from the nearer sensor is then:

   ```
   d = (L − v × Δt) / 2
   ```

   For pipe N2–N5, L = 210 m, v = 1250 m/s and Δt = 0.0405 s, which gives about 80 m.
3. **Confirm.** Four checks add up to a confidence score: leak sound (40%), pressure drop (20%), extra night flow (20%) and missing water in the branch (20%).
4. **Report.** Alerts are signed with HMAC-SHA256. Each device has its own key, and packets are numbered so that old ones cannot be sent again.

Water meters on each branch show how much water goes in and how much homes use. Here an illegal tap has been added to Branch B:

![Meters showing 3.1 L/s missing in Branch B](docs/water-meters.png)

## Results

In simulated night tests with one to five leaks at a time, every leak was found on the correct pipe. The average error was about 3 m, 95% of leaks were within 8 m, and the largest error was 15 m, on the longest pipe (458 m). The dashboard shows the expected range for each leak, such as "to within about 5 m". The tests allow for two real sources of error: each pipe carries sound up to 5% faster or slower than the assumed 1,250 m/s, and the two sensors' clocks differ by about 3 ms.

These numbers come from simulated data. Accuracy on real pipes has not been measured.

## What is real and what is simulated

- **Real:** the streets, buildings and parks, and the calculations (cross-correlation, distance, confidence, water balance, and signing and checking packets).
- **Simulated:** the pipe network, sensors, sound recordings, pressure and flow readings, and leaks. The water source is a symbol and is not to scale.
- **Not built yet:** the ESP32 sensors, the TinyML model that would learn each pipe's normal sound, and the LoRa radio link. The prototype uses a fixed normal level instead.

The page plays the part of every device, so the server gives it new device keys each time it opens. In a real system each key would stay on its own device.

## Project files

```
server.js              Web server for running it on a laptop
lib/telemetry.js       Device keys and packet checks
api/                   The same checks as Vercel functions
public/index.html      Dashboard page
public/app.js          Simulation, leak detection and drawing
public/map-data.js     Saved street map and pipe routes
public/styles.css      Styles
LeakLens.md            Full project write-up
LeakLens-Abstract.pdf  Two-page abstract
```

It is written in plain JavaScript with no libraries.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License.
