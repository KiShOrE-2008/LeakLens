# LeakLens: Full Design Document

**Team Tux · Chennai Institute of Technology**
Sowmiya R (Team Leader) · Kishore K V · Madhavi Chitturi · Priyadarshini K
**Event:** FutureX 2026 Ideathon (Skill2Career, on Unstop) · Theme: Water Conservation & Resource Management
**Version:** 24 Dec 2026 (three-stage design, web prototype updated and tested)

---

## 1. One line

**LeakLens is a low-cost IoT system that uses flow-meter balance, GPS-synced pressure loggers and a portable vibration kit to find which section of a water main is leaking, then pinpoint the exact spot.**

Tagline: **"Find the leak, not just the loss."**

Selling point: **"Find where water is lost, then where the pipe is broken: not by listening everywhere, all the time."**

---

## 2. The problem

- A large share of treated water in Chennai never reaches a paying customer. Non-revenue water (leaks, theft, meter errors) is commonly reported at about **30–40%** (World Bank estimates are around 40% for Indian cities). *Verify the latest CMWSSB figure before presenting.*
- Treating and pumping that water costs money: roughly **₹15–50 per kL**, and desalinated water from Minjur is about **₹48 per kL**.
- Leaks underground are invisible. Crews find them late, usually after a road caves in, water bills rise, or residents complain.
- Leaks also let dirty water in when pressure drops. The Arumbakkam sewage contamination case (March 2026) shows the health risk.
- Chennai's network makes detection hard:
  - **Intermittent supply.** Many areas get water on alternate days for about 1.5–4 hours (CMWSSB, Dec 2026; varies by area). An empty pipe makes no leak sound.
  - **Shallow groundwater** (4–5 m), so valve chambers often flood.
  - **Few meters.** Only about 3–4% of homes are metered.
  - **Theft.** Illegal suction motors pull water from street mains (97 seized in one drive).

---

## 3. Why the simple idea fails

The first idea was to clamp vibration sensors along the whole pipe. Field research shows why that can't cover a long main:

| Reason | Detail |
|---|---|
| Leak sound dies out fast | Reported hearing ranges in field tests (IWA AQUA, 2026): about **99 m on ductile iron, 38 m on cast iron, 16 m on plastic**. These are experimental values; pipe size, pressure, soil, joints and leak size change them. |
| Too many nodes | Covering 25 km would need about **125–800 nodes**, roughly **₹8 lakh to over ₹60 lakh** *(our estimate: node count × ₹6–10k)*. |
| Pipes are often empty | With alternate-day supply, a street main holds water only a small part of the time, so a fixed sensor sits idle most of the week. |
| Cheap sensors are too noisy | The ADXL345's own noise (about 7 mg) is larger than typical leak vibration (about 0.25–2.7 mg). *Cite the exact paper only if you can confirm its test conditions; otherwise say "too noisy for small leaks".* |
| Flooded chambers | Electronics need IP68 boxes and antennas above ground. |
| City noise | Traffic, pumps and suction motors cause false alarms. |

**Conclusion:** don't listen everywhere all the time. First find *where* water is lost, then listen only there.

---

## 4. The solution: three stages

```
 Stage 1: Flow-meter balance        → Is water going missing?
          (meters at both ends)        Covers the whole line as one block
                │
                ▼
 Stage 2: GPS-synced pressure loggers → Which 1.5 km section?
          (one every ~1.5 km)          Catches bursts and sudden breaks
                │
                ▼
 Stage 3: Portable vibration kit    → Exactly where?
          (5–10 nodes, moved in)       Pinpoints to within a few metres
                │
                ▼
     Leak shown on GPS map → field check → repair
```

### Stage 1: Flow-meter balance
- Flow meters at the start and end of a section (Metrowater is already fitting **456 electromagnetic bulk meters**, about ₹44.93 crore; around 372 installed).
- If inflow minus outflow stays higher than normal for that time of day, water is being lost.
- For street zones (DMAs), the same idea works with an inlet meter and a valve-closure **pressure-decay test**: close the valves, watch how fast pressure falls.
- **Catches:** steady losses larger than the meters' error (roughly 1–2% of the flow).
- **Doesn't show:** where the leak is.

### Stage 2: GPS-synced pressure loggers
- One logger every **~1.5 km**, fitted at air valves or tapping points.
- Each samples pressure **250–500 times a second**, timestamped with GPS-PPS.
- A burst sends a pressure wave both ways along the pipe. The two loggers on either side see it at slightly different times, so the burst is placed between them and roughly within that section.
- Supply-aware: the logger knows when the pipe is full, so it ignores the filling and emptying surges.
- **Catches:** bursts, sudden breaks, abnormal pressure drops.
- **Weaker on:** slow seepage (Stage 1 catches that).

### Stage 3: Portable vibration kit
- 5–10 nodes, each with a piezo sensor, GPS-PPS timing and a battery.
- Taken only to the section that Stages 1–2 flagged.
- Nodes are clamped **50–200 m apart** (closer on plastic, wider on ductile iron). Each pair listens to the stretch between them.
- Both nodes record at the same GPS second; cross-correlation finds the time difference, and the formula gives the spot (Section 7).
- A ground microphone confirms the exact spot before digging.
- On large steel trunk mains, clip-on sensors hear less, so **hydrophones at air valves or hydrants** may be needed.

---

## 5. Coverage

The design figures below use a 25 km example main. The prototype draws the main on an assumed 22.7 km route (§10.1), so it shows 17 loggers instead of about 18.

| Stage | Devices | Distance covered | Precision |
|---|---|---|---|
| 1. Flow meters | 2 | Full 25 km as one block | Whether water is lost |
| 2. Pressure loggers | ~17–18 | Full 25 km as 1.5 km sections | Which section has the burst |
| 3. Portable kit | 5–10 | About 0.5–1 km per setup (2–3 moves per section) | Within a few metres |
| Prototype | 2 | 20–30 m test pipe | Proves maths and timing |

**Judge line:** "LeakLens watches all 25 km continuously by section, then brings the pinpointing kit only to the 1.5 km section that's flagged."

---

## 6. Components

*All prices are Indian retail estimates. Check a cart before ordering.*

### 6.1 Stage 2 pressure logger (one unit)

| Part | Suggested model | Job | Cost (₹) |
|---|---|---|---|
| Microcontroller | ESP32 DevKit V1 (or ESP32-S3) | Runs everything | 400–900 |
| Pressure transducer | 0–10 bar (0–1 MPa), G1/4, 0.5–4.5 V, stainless | Reads pressure | 1,100–2,500 |
| ADC | ADS1115 16-bit (up to 860 samples/s) | Reads pressure precisely | 150–300 |
| GPS with PPS | NEO-M8N (or NEO-6M) + antenna | Timing and location | 600–1,500 |
| LoRa | RFM95W / SX1276, set to 865–867 MHz | Sends alerts | 680–850 |
| LoRa antenna | 868 MHz, outdoor | Range | 100–470 |
| Optional 4G | SIM7600 / A7670 module | Backup link where LoRa can't reach | 1,500–2,500 |
| Storage | microSD module + 16 GB card | Saves pressure records | 300–500 |
| Battery | 3 × 18650 in parallel (or a 12 V pack + solar panel) | Power | 450–1,500 |
| Power board | TP4056 with protection + MT3608 boost (5 V) | Charging and 5 V rail | 150–300 |
| Enclosure | IP68 box + cable glands | Flood-proof | 800–1,500 |
| Fittings | Tee, ball valve, snubber, thread seal | Connects to the pipe | 300–800 |
| **Total** | | | **≈ 8,000–14,000** |

### 6.2 Stage 3 portable kit node (one unit)

| Part | Suggested model | Job | Cost (₹) |
|---|---|---|---|
| Microcontroller | ESP32 DevKit V1 | Records and timestamps | 400–700 |
| Vibration sensor | Murata 7BB-20-6L0 piezo disc (later: industrial piezo accelerometer) | Hears the pipe | 50–200 |
| Preamp | MCP6002 rail-to-rail op-amp, 3.3 V, gain ≈ 100 | Boosts the piezo signal | 150–400 |
| Optional audio ADC | PCM1808 I2S | Cleaner recording | 300–600 |
| Mount | Strong magnet or hose clamp + grease | Good contact with the pipe | 100–300 |
| GPS with PPS | NEO-M8N + antenna | Matches the two nodes' clocks | 600–1,500 |
| Storage | microSD + 16 GB card | Saves raw clips | 300–500 |
| Radio | RFM95W LoRa | Sends summaries | 680–850 |
| Battery & power | 18650 × 2 + TP4056 + MT3608 | Portable power | 350–600 |
| Case | IP67/IP68 handheld box | Field use | 500–1,000 |
| **Total** | | | **≈ 4,500–8,000** |

Kit extras: a ground microphone or listening stick (₹5,000–15,000, or a DIY piezo stethoscope), and a laptop for correlation.

### 6.3 Gateway and software

| Item | Detail | Cost (₹) |
|---|---|---|
| LoRa gateway | ESP32 + RFM95W + Wi-Fi/4G uplink (one per few km) | 1,500–3,500 each |
| Server | Free tier cloud or a college PC: database + dashboard | 0–1,000/month |
| Dashboard | Web app with GPS map, section status, alerts | Built by team |

### 6.4 Prototype (what we build now)

| Item | Qty | Cost (₹) |
|---|---|---|
| Combined node (pressure + vibration + GPS-PPS + LoRa + SD, IP68) | 2 | 11,800–19,800 |
| Gateway | 1 | 1,500–2,500 |
| Test rig (20–30 m GI pipe, valves, fittings) | 1 | 1,500–3,000 |
| **Total** | | **≈ 15,000–25,000** |

The prototype node combines Stage 2 and Stage 3 in one box, so it can show both jobs on the test pipe.

---

## 7. How the leak spot is found

Two nodes A and B, a pipe length L apart, both timestamp the leak sound with GPS-PPS. Cross-correlation (GCC-PHAT) finds Δt, how much later the sound reaches B than A.

$$x = \frac{L - c\,\Delta t}{2}$$

- x = distance of the leak from node A
- c = wave speed along the pipe, **measured on site** (about 1,250 m/s on metal, 350–400 m/s on PVC/PE)

**Example:** L = 250 m, c = 1,000 m/s, Δt = 0.1 s → x = (250 − 100) ÷ 2 = **75 m from A**.

**Timing error:** position error = c × timing error ÷ 2. At 1,200 m/s, a 1 ms error moves the answer by **0.6 m**.

---

## 8. Wiring (prototype combined node, ESP32 DevKit V1)

| Part | Part pin | ESP32 pin | Notes |
|---|---|---|---|
| ADS1115 | VDD, GND | 3V3, GND | |
| ADS1115 | SDA, SCL | GPIO 21, 22 | I²C |
| ADS1115 | ALERT/RDY | GPIO 35 | Sample-ready interrupt |
| ADS1115 | ADDR | GND | Address 0x48 |
| Pressure sensor | +, − | 5 V rail, GND | Needs 5 V |
| Pressure sensor | Signal | ADS1115 A0 via divider | 10 kΩ top / 20 kΩ bottom: 4.5 V → 3.0 V |
| Piezo | Two wires | Preamp input | 1 MΩ to a 1.65 V bias |
| Preamp | Output | GPIO 36 (VP) | Fast ADC, ~8,000 samples/s |
| GPS | VCC, GND | 3V3, GND | Check module voltage |
| GPS | TX, RX | GPIO 16, 17 | Serial 2 |
| GPS | PPS | GPIO 34 | Timing pulse |
| LoRa RFM95W | VCC, GND | 3V3, GND | Never 5 V |
| LoRa RFM95W | SCK, MISO, MOSI | GPIO 18, 19, 23 | SPI |
| LoRa RFM95W | NSS, RST, DIO0 | GPIO 5, 14, 26 | |
| microSD | SCK, MISO, MOSI, CS | GPIO 18, 19, 23, 13 | Shares SPI |

**Power:** 3 × 18650 in parallel → TP4056 → MT3608 set to 5.0 V → ESP32 VIN, pressure sensor, SD. The ESP32 board makes 3.3 V for the rest. All grounds common.

**Rule:** no ESP32 pin may see more than 3.3 V.

---

## 9. Firmware

1. **Time:** read GPS time; capture each PPS edge in an interrupt and save the sample number recorded at that instant.
2. **Drift correction:** count samples between PPS pulses to get the true sample rate each second, and use it instead of the nominal rate.
3. **Supply-aware:** listen only when pressure is above a set level (e.g. 0.5 bar) and steady for 20–30 minutes.
4. **Pressure loop:** 250–500 samples/s into a 20 s ring buffer.
5. **Burst trigger:** a fast pressure drop saves 10 s before and after to SD and sends an alert at once.
6. **Vibration clips:** while the pipe is full, both nodes record 10–30 s at ~8,000 samples/s, starting on the same GPS second. Raw clip to SD; only a summary over LoRa.
7. **Learn normal:** keep hourly averages; flag a leak only if it stays abnormal across several days.
8. **Security:** every packet signed with HMAC-SHA256 using a per-node key and a packet counter, so fake or replayed packets are rejected.
9. **Laptop/server:** Python (numpy, scipy) aligns clips by GPS time, runs GCC-PHAT, and applies the formula.

**Libraries:** Arduino-ESP32, Adafruit_ADS1X15, TinyGPSPlus, RadioLib (or LoRa by sandeepmistry), SD, mbedtls.

**Honest line for judges:** "Microsecond timing is the target. Our test-rig results will show the location error we actually get."

---

## 10. Web prototype (software demo, built and tested)

A working web dashboard at `localhost:3000` (plain JavaScript: `index.html`, `app.js`, `trunk.js`, `ops.js`, `demo.js`, `map-data.js`, `city-data.js`, `styles.css`). **The streets and main roads are real (OpenStreetMap); the pipes, sensors and readings are simulated.**

It has three views, switched from the header. It opens on **City**, so the first thing judges see is the whole main being watched on a real map. **Street zone (T. Nagar)** shows the same three stages on real streets, and **Crew phone** shows the repair crew's side. Both views have a **stage tracker** at the top of the result panel: *Stage 1: Is water missing? → Stage 2: Which section? → Stage 3: Exactly where?* Each step is marked done, in progress or stopped, with a one-line answer.

### 10.1 What the City view shows (all three stages at trunk scale)

The map shows the **real main roads and lakes of western Chennai** (OpenStreetMap). The trunk main is drawn along an **assumed route** on main roads, from the Chembarambakkam plant to the T. Nagar inlet: Chembarambakkam Rd, NH48, Mount–Poonamallee Rd, Arcot Rd and NSK Salai. It is **22.7 km long** (the real CMWSSB route is not public). The main ends at the T. Nagar zone, so the two views are connected.

| Stage | In the prototype |
|---|---|
| **1. Flow balance** | Meters M1 (plant) and M2 (T. Nagar inlet). The gap is compared with the meters' combined error (1.5% of 900 L/s = 13.5 L/s) |
| **2. Pressure loggers** | 17 loggers every 1.5 km along the route. **Simulate burst:** the two loggers that see the pressure drop first mark the section on the map, and x = (L − cΔt) ÷ 2 (pressure-wave speed 1,000 m/s) gives a first estimate with an error band. A **pressure-trace chart** shows the two drops arriving Δt apart |
| **3. Portable kit** | **Send kit to this section** places hydrophones at air valves about 100 m apart, covering only the stretch Stage 2 pointed to. A **zoomed section strip** shows the Stage 2 band, the kit nodes, the real spot and the answer |

Tabs under the map:
- **Burst detail:** the zoomed section and the pressure trace.
- **Logger history:** click any logger (or pick one) to see its pressure over the last 24 hours: empty, filling surges (ignored), full, and any burst.
- **14-day trend:** the daily M1 − M2 gap. A slow leak is flagged only after it stays above the meter error **3 days in a row**; a one-day meter glitch 9 days ago is shown being ignored.
- **Zones:** the city's street zones ranked by water lost, coloured normal / watch / alert on the map. T. Nagar is live; the others are sample data.
- **Network health:** battery, last report, LoRa signal and status for every meter and logger (one with a low battery, one on 4G backup).

Other features:
- **Supply-aware timeline:** a time-of-day slider over an example pumping schedule (04:30–10:00 and 16:00–20:30). While the main is **full**, loggers listen. During the first 30 minutes of **filling**, a burst is reported as "Surge ignored". With **no supply**, loggers are greyed out and the meters read 0.
- **Simulate slow leak:** meter gap with no pressure drop. If it hasn't lasted 3 days, Stage 1 keeps watching; once it has, the kit surveys section by section. If the gap is inside the meter error, it is **"Too small to see"** (the honest limit).
- **Scale bar** (5 km) on the map.

### 10.1b Operations features (both views)

- **Saved by fixing:** water lost per day and its cost at ₹15–50 per kL (estimate), for example "135 kL a day, about ₹2,000–₹6,800 a day".
- **How fast:** how soon the alert came, plus about a day (our estimate) for the crew's visit and repair, against "usually weeks".
- **Contamination warning:** shown on every burst, and in the street zone when pressure near the leak falls below 2.2 bar: flush and test water quality before restoring supply.
- **Create work order:** a printable slip with priority (P1–P3 by leak size), place, dig distance along the pipe, GPS with a Google Maps link, pipe details, loss, the valves to close and the crew steps.
- **Crew phone view:** open jobs with a Navigate button, a step checklist, a repair photo (kept in the browser only) and **Mark repaired**, which also clears the leak on the dashboard.

### 10.2 What the Street zone view shows (T. Nagar)

| Stage | In the prototype |
|---|---|
| **1. Flow balance** | Branch A and B meters vs. home meters; flow into the zone vs. normal night use; "missing water" flag when the gap is above the allowed 0.4 L/s or 3% |
| **2. Pressure loggers** | 9 loggers (N1–N9) at street junctions measure **pressure only**; they do not listen for leaks. A leak is reported only when Stage 1 (missing water) and Stage 2 (low pressure) agree for 3 readings in a row. The pipe whose two end loggers dropped most is the **Suspect section** |
| **3. Portable kit** | **Deploy portable kit** clamps kit nodes (K1, K2…) along the suspect pipe. The two loudest neighbouring nodes are cross-correlated and the spot is shown as "Dig X m from N2". The kit is the only thing that hears leaks |

Other features:
- **Map colours:** orange ring = pressure low; red = ends of the suspect section; yellow squares = kit nodes. The legend lists only symbols currently on the map.
- **Real distances:** pipe lengths follow the OpenStreetMap streets (checked to within 1–2 m). The map has a scale bar, distances are stated "along the pipe", and each dig spot has an "Open in Google Maps" link. The inlet main is drawn as an arrow at the map edge (Chembarambakkam is about 19 km away in a straight line), not as a nearby lake.
- **One result card:** stage tracker, a one-line answer, and a "How we know" drawer that lists which of the four checks agree.
- **Confidence score in stage order:** missing water (25%), night flow (15%), pressure drop (20%), leak sound from the kit (40%).
- **Tabs:** Water meters, Pressure loggers (pressure over time against the normal level and the 0.1 bar alert line), How it was located, and Records (signed event log and pipe risk table).
- **Pipe material matters:** each pipe has its own sound speed and hearing range (ductile iron 1,250 m/s / 99 m; cast iron 1,200 m/s / 38 m; HDPE/PVC 400 m/s / 16 m). Kit spacing follows it: about 158 m, 61 m and 26 m.
- **GPS-PPS timing:** clock error between kit nodes set to 0.1 ms.
- **Night/day switch:** daytime traffic noise weakens the kit's correlation match.
- **Correlation chart and formula** ("How it was located" tab) for every located leak.
- **More scenarios menu:**
  - **Add illegal tap:** Stage 1 flags missing water, but Stage 2 stops because no logger sees a pressure drop, so the crew checks house connections for suction motors.
  - **Send fake packet:** alerts are signed with HMAC-SHA256 per device. It tries a made-up signature, a stolen key and a replayed packet, and each is blocked (Records tab).
- **Pipe risk table** (Records tab): age, material and past leaks give a risk score for replacement planning.

### 10.3 Test results (simulated)

| Test | Result |
|---|---|
| Demo start: cast-iron N2–N5, leak 79.7 m from N2 | Meters + pressure → suspect section North Usman Rd → kit (61 m spacing) → "Dig 80 m from N2", under 1 m off |
| Ductile-iron N3–N4 | Pressure flags the section, kit finds it: "Dig 122 m from N3", 2 m off |
| Plastic N4–N6 (458 m) | 19 kit nodes, 3 moves of an 8-node kit, 26 m apart → 58 m from N4, under 1 m off |
| Daytime, small leak, cast iron | Kit still finds it: 120 m from N2, 1 m off |
| Illegal tap, Branch B | 3.0 L/s missing, no pressure drop → "Possible illegal tap" |
| City main, 6 bursts in a row | Correct 1.5 km section every run. Stage 2 alone: 2–15 m off (error band ±30–45 m). With the kit: within about 1 m |
| City main, burst while filling | "Surge ignored"; no false alarm |
| City main, slow leak | Flagged only after 3 days above the 13.5 L/s meter error. Below it: "Too small to see" |

### 10.4 Demo script for the judges

Click **Guided demo** in the header. It walks through these steps with a caption for each (Next ▸ / Back or arrow keys, Esc to exit), sets up every step itself and freezes the street-zone clock.

1. **City, main normal:** "Two meters and 17 loggers watch the whole 22.7 km main, on real roads. The dots are the city's street zones."
2. **Burst:** the flagged section on the map, the stage tracker (Stage 1 ✓, Stage 2 ✓) and the **pressure-trace chart** (the two drops arrive Δt apart).
3. **Kit:** "Dig about 650 m along the main from L9", within about 1 m. The kit covered only a few hundred metres, not the whole 1.5 km.
4. **Filling surge:** the time moves into the filling window and a burst is "Surge ignored": no false alarm.
5. **Street zone (T. Nagar):** "Branch B is missing water and pressure is down at N2 and N5."
6. **Kit in the street:** "Dig 80 m along the pipe from N2", with water and money saved.
7. **Underground in 3D:** the leak's sound runs both ways along the pipe and reaches the nearer kit node first. If the device cannot show 3D, this step stays on the 2D map.
8. **Crew phone:** the work order arrives with a Google Maps link, valves to close, a safety check and a repair photo.

If there is time after the guided demo, show **Simulate slow leak** with the **14-day trend** tab (the 3-day rule), and click a plastic pipe in the street zone to show the kit nodes going closer together.

### 10.5 Known simplifications

- All readings are simulated; no hardware is connected yet.
- Kit results are dashboard notes (not signed), because kit nodes don't have server keys yet.
- The kit picks the right pair from loudness, like a crew would.
- The street zone is treated as 24x7 supply (like the T. Nagar pilot), so the kit can listen at night. The pumping schedule on the main is an **example**; replace it with real CMWSSB timings.
- Kit spacing on the main (100 m) and leak-sound speed in the main (1,200 m/s) are assumed values; both would be set on site.
- The main's route is assumed (main roads, via a public router), and is 22.7 km rather than the 25 km used for costing in §12. Zones other than T. Nagar carry sample numbers only. Device health values are simulated.

### 10.6 Features for the full version

Already in the prototype: a city map with zones coloured normal / watch / alert, per-logger pressure history, work orders and a crew phone view. Still to do:

- Live data from real loggers and Metrowater bulk meters, the real main routes and real pumping schedules.
- Load real recordings from the test rig into the correlation view.
- Keep work orders and crew updates in the server database, so they survive a reload and reach real phones.
- Street models for more zones than T. Nagar.

---

## 11. Testing plan

**Test rig:** 20–30 m of 1-inch GI pipe from a tap or tank, with three drilled holes (1, 2, 3 mm) at known distances, each with a plug. A node clamped at each end; the pressure sensor on a tee near node A.

| # | Test | What it shows |
|---|---|---|
| 1 | Water off, then on with no leak | Background noise and normal pressure |
| 2 | Tap the pipe with a spanner at a known point | Wave speed c |
| 3 | Open each hole one at a time | Leak sound level and range |
| 4 | Compute position | Location error in metres |
| 5 | Snap the end valve open fast | Burst pressure signature |
| 6 | Run a pump or tap nearby | False-alarm patterns |
| 7 | Repeat on PVC | How much worse plastic is |

Record hole size, pressure, true distance, found distance and error for every run. **This table is the main proof for the judges.**

---

## 12. Cost for a 25 km main *(estimates; the prototype's assumed route is 22.7 km, which needs 17 loggers)*

| Item | Qty | Cost |
|---|---|---|
| Flow meters | 2 | Existing Metrowater bulk meters |
| Pressure loggers | 18 | ₹1.4–2.5 lakh in parts; **≈ ₹6–12 lakh installed** |
| Gateways | 4–6 | ₹10,000–20,000 |
| Portable kit | 8 nodes + ground mic | ₹50,000–1 lakh |
| Software | | Built by team; small hosting cost |

Compared with permanent vibration nodes everywhere (₹8 lakh to over ₹60 lakh, with gaps), this uses about 20 fixed devices.

**Payback:** a zone-scale rollout of ₹1–4 crore could pay back in about 1–4 years. *This is a projection from our assumptions about water saved and its cost, not a measured saving.*

---

## 13. Limitations (say these openly)

1. Slow, small leaks show up only in the Stage 1 balance, and only once larger than the meters' error (~1–2% of flow).
2. Pressure loggers catch bursts far better than seepage.
3. Clip-on sensors hear little on large steel trunk mains; hydrophones may be needed.
4. Hearing-range figures come from specific field tests and vary with conditions.
5. Supply timings vary by area; confirm with CMWSSB data.
6. Field installation needs CMWSSB permission and access to meters and air valves.
7. Timing accuracy depends on firmware (PPS capture, drift correction) and must be proven on the rig.
8. Flooded chambers and city noise need IP68 boxes and false-alarm filtering.
9. Cost and payback figures are estimates.

---

## 14. Judge Q&A

| Question | Answer |
|---|---|
| Why not sensors every few metres? | Leak sound carries only tens of metres; that needs hundreds of nodes. We find the section first, then listen only there. |
| How do you cover 25 km? | Flow meters cover it as one block; ~18 pressure loggers split it into 1.5 km sections; the kit pinpoints inside a flagged section. |
| How do you sync nodes? | GPS-PPS timing pulses captured in hardware, with drift correction each second. |
| How accurate is the location? | 1 ms timing error ≈ 0.6 m. Our test rig measures the real error. |
| Water is off most of the time. | The system is supply-aware: it listens only when the pipe is full and steady. |
| What about theft? | Branch water balance flags branches that take more than their meters show. |
| What about false alarms? | It learns the normal pattern per hour, needs several days of abnormal readings, and checks pressure and flow together. |
| Can someone fake the data? | Every packet is signed with HMAC-SHA256 and a counter; fakes and replays are rejected. |
| Does it work on plastic pipes? | Shorter range, so the kit nodes go closer together (~30 m). |
| Cost? | Prototype ₹15–25k; 25 km main ≈ ₹6–12 lakh installed (estimate). |
| Who installs it? | Pilot with CMWSSB in a 24x7 zone (e.g. Area XIII or the T. Nagar pilot). |
| Do you have a working demo? | Yes: a web prototype shows all three stages on a 22.7 km main drawn on real Chennai roads and on real T. Nagar streets, with work orders and a crew phone view. Readings are simulated; hardware is the next step. |

---

## 15. Roadmap

1. **Lab loop (now):** two nodes on the test rig; measure wave speed, location error and burst signatures.
2. **Pilot:** one 24x7 supply zone or a short trunk section with CMWSSB; loggers at air valves; kit used on alerts.
3. **Grow zone by zone:** add sections, link to Metrowater's bulk meters, train crews on the kit.

---

## 16. Sources to cite (verify each before presenting)

- IWA AQUA (2026): acoustic leak detection ranges by pipe material.
- CMWSSB / Metrowater notices (Dec 2026): alternate-day supply schedule; bulk meter installation (456 meters, ₹44.93 crore).
- World Bank: non-revenue water estimates for Indian cities.
- CMWSSB: Minjur desalination cost per kL.
- CMWSSB: Area XIII 24x7 contract (₹344.64 crore, NRW target below 20%); WATCO 24x7 pilot.
- News reports: Arumbakkam contamination (Mar 2026); illegal suction motor seizures.
- Research paper on MEMS accelerometer (ADXL345) leak detection accuracy: confirm the exact paper and conditions.
- India's licence-free LoRa band: 865–867 MHz.
