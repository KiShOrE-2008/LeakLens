# LeakLens
### Low-Cost Acoustic Sensing and AI for Early Detection of Hidden Pipeline Leaks

**Event:** FutureX 2026 – Innovating for Global Challenges (Skill2Career, Unstop)
**Theme:** Water Conservation & Resource Management
**Team:** Tux: Sowmiya R (Team Leader), Kishore K V, Priyadarshini K, Madhavi Chitturi
**Institution:** Chennai Institute of Technology, Department of Information Technology

---

## 1. Problem Statement

### 1.1 The problem
Indian cities lose a large share of the treated water they supply through leaks in old underground pipelines before it reaches homes. This water has already been collected, treated and pumped, so every litre lost is wasted money, chemicals and electricity.

### 1.2 Why leaks stay hidden
- Pipelines run under roads and buildings, and most leaks never come up to the surface.
- Water can seep into the soil or storm drains for weeks or months without anyone seeing it.
- Leaks are usually found only after supply to homes drops, roads sink or cave in, or residents complain.

### 1.3 Why current methods fall short
| Method | Limitation |
|---|---|
| Waiting for complaints or visible damage | Too late. Water is already lost and repair is now an emergency. |
| Manual listening sticks / ground microphones | Slow, needs trained staff walking every street, covers little area. |
| Commercial acoustic correlators and loggers | Effective but expensive, usually imported. Most municipal bodies can't afford enough units. |
| Full smart-meter networks | High installation cost and needs new infrastructure. |

### 1.4 Effects of the problem
- **Water loss:** treated water is wasted while many areas face shortages.
- **Money loss:** cities pay to treat and pump water that earns no revenue.
- **Infrastructure damage:** ongoing leaks wash away soil and lead to road collapses.
- **Health risk:** when pressure drops, dirty groundwater can be drawn into the pipe through the same crack.
- **Unequal supply:** homes at the end of the line get low pressure or no water.

### 1.5 Problem in one line
> Cities do not have a simple, affordable way to find underground pipe leaks early, so treated water and money are lost long before the leak is ever noticed.

---

## 2. Proposed Solution

### 2.1 Overview
**LeakLens** is a low-cost, AI-assisted leak detection system. Small clip-on sensor nodes **listen to pipes at night**, detect the steady sound a leak makes, **pinpoint the leak's position** between two sensors, **confirm it with pressure and flow data**, and send a **secure alert** to a city dashboard with the location, severity and estimated water loss.

### 2.2 How it works — step by step

**Step 1 — Listen at night**
Sensor nodes are clipped onto existing valves, hydrants and pipe access points, so no digging is needed. They record pipe vibration mainly between about 1 AM and 4 AM, when water use and traffic noise are lowest.

**Step 2 — Score on the node (Edge AI)**
Each node learns its pipe's normal quiet sound level, its baseline. Every reading is scored:

```
Leak score = current sound level ÷ normal quiet level
```
- Score around 1.0 means normal.
- Score above 1.5 for 3 readings in a row raises a leak alert.

The 3-in-a-row rule stops one-off noises, such as a passing truck, from causing false alarms. A real leak is continuous, so it keeps the score high.

**Step 3 — Pair and correlate**
The alerting node pairs with its loudest neighbouring node. If that pair gives no clear match, it tries the next neighbour. The leak lies on the pipe between the matching pair. Their two recordings are **cross-correlated**: one is slid over the other until they match best, which gives the arrival-time difference **Δt**.

**Step 4 — Locate the leak**
```
d = (L − v × Δt) ÷ 2
```
| Symbol | Meaning |
|---|---|
| d | Distance of the leak from sensor A |
| L | Pipe length between sensor A and sensor B |
| v | Speed of sound in the water-filled pipe (assumed ≈ 1,250 m/s; depends on pipe material and diameter) |
| Δt | Time difference between the leak sound reaching A and B |

**Worked example:** pipe N2–N5 is 210 m long, Δt = 0.0405 s
d = (210 − 1250 × 0.0405) ÷ 2 = (210 − 50.6) ÷ 2 ≈ **80 m from N2**

**Step 5 — Cross-check**
The alert is confirmed with three more independent signals:
- **Pressure drop** at the nodes near the leak.
- **Excess night flow** at the zone's master meter (Minimum Night Flow analysis).
- **Branch water balance:** the branch's sub-meter reading minus the total of its home meters shows water going missing in that branch.

More signals agreeing means higher confidence and fewer false alarms.

**Step 6 — Secure alert to dashboard**
Each reading and alert is numbered and **signed (HMAC-SHA256)** with the device's own key, sent over **LoRa** (long-range, low-power radio), and checked at the server. The dashboard shows the leak spot on a map, the severity, estimated loss and confidence.

### 2.3 System architecture
```
 ┌───────────────────┐      LoRa (signed packets)     ┌─────────────────────┐
 │  Sensor Node (x N) │ ─────────────────────────────▶ │  LoRa Gateway       │
 │  • Vibration/      │                                │  (per zone)         │
 │    acoustic sensor │                                └──────────┬──────────┘
 │  • Pressure sensor │                                           │ Internet
 │  • ESP32 + TinyML  │                                           ▼
 │  • Battery/solar   │                                ┌─────────────────────┐
 └───────────────────┘                                │  Cloud Server        │
                                                       │  • Signature check   │
 ┌───────────────────┐   flow readings                 │  • Cross-correlation │
 │ Master meter +     │ ─────────────────────────────▶ │  • Night flow logic  │
 │ branch sub-meters  │                                │  • Branch balance    │
 │ + home meters      │                                │  • Risk scoring      │
 └───────────────────┘                                └──────────┬──────────┘
                                                                  ▼
                                                       ┌─────────────────────┐
                                                       │  Web Dashboard       │
                                                       │  map · alerts · risk │
                                                       └─────────────────────┘
```

---

## 3. Features

### 3.1 Acoustic leak detection (core)
- Clip-on vibration sensors listen to the pipe without digging or cutting it.
- Night-time listening gives a clean, low-noise signal.
- On-node AI learns each pipe's normal sound and flags the steady hiss of a leak.
- The 3-in-a-row rule filters out one-off noises.

### 3.2 Leak localisation by cross-correlation
- Pairs two neighbouring sensors and calculates the arrival-time difference.
- Places the leak at a distance in metres along the pipe, not just "somewhere in the street".
- Repair crews dig at one spot instead of opening up a whole road.

### 3.3 Pressure-drop monitoring
- Each node also measures water pressure.
- A drop in average pressure near the suspected leak gives a second, independent confirmation. The prototype looks for an average drop of more than 0.1 bar over the last 3 readings.
- Large sudden drops can point to a burst rather than a slow leak.

### 3.4 Minimum Night Flow (MNF) analysis — zone water balance
- Compares water entering the zone (inlet flow meter) with normal night-time use.
- At night almost nobody uses water, so any extra flow is very likely a leak. The prototype flags more than 0.4 L/s above normal.
- Gives the **total hidden loss** of the zone in L/s and m³/day.
- Can catch leaks even in pipes that don't have sensors yet.

### 3.5 Branch water balance (master meter + sub-meters + home meters)
**Idea:** measure all the water going into the zone and all the water actually used. The difference is water that's being lost.

```
Master meter (zone inlet)   → all water entering the zone
Sub-meter (each junction)   → all water entering one branch
Home meters (each house)    → water actually used
Missing in branch = Sub-meter − Sum of home meters
```

**Example:**
```
            Master meter (20 L/s)
                   │
        ┌──────────┴──────────┐
   Sub-meter A (11)      Sub-meter B (9)
        │                     │
   Homes use 11 ✓        Homes use 6 ✗  → 3 L/s missing in Branch B
```

- A branch is flagged when it is missing more than a small **allowance** that covers meter error: **0.4 L/s or 3% of the branch flow, whichever is larger**. Meter error grows with flow, so a fixed allowance would be too tight in the daytime.
- Works **day and night**, so it doesn't depend on a quiet pipe.
- Narrows the search from the whole zone to **one branch**. The acoustic sensors then pinpoint the exact spot.
- **Detects water theft:** if a branch is missing water but no sensor hears a leak, it points to an illegal or unmetered connection. This should be confirmed at night, because daytime noise can hide a small leak.
- Old home meters often read low (2% in the prototype), so even a healthy branch shows a small gap. The allowance takes this into account.

**How the methods work together:**
| Question | Answered by |
|---|---|
| Is water being lost? How much? | Master meter + night flow |
| Which branch is it in? | Branch sub-meters + home meters |
| Exactly where on the pipe? | Acoustic cross-correlation |
| Is it a sudden burst? | Pressure drop |
| Is it a leak or theft? | Missing water with or without leak sound |

### 3.6 Multi-signal confidence score
Every alert shows which checks agree:

| Signal | Weight | Counts when |
|---|---|---|
| Acoustic (leak sound) | 40% | Cross-correlation finds a clear match |
| Pressure drop | 20% | Average pressure falls more than 0.1 bar |
| Excess night flow | 20% | Zone inflow is more than 0.4 L/s above normal (night only) |
| Branch water balance | 20% | Missing water is above the branch allowance |

Example: *"Confidence 100% · 4 of 4 signals agree."* Crews can attend high-confidence alerts first.

Typical scores in the prototype:

| Situation | Night | Day |
|---|---|---|
| Medium or large leak | 100% | 80% |
| Small leak | 100% | 40% (sound hidden by noise, so only the branch is known) |
| Illegal tap | 40% | 20% |

An illegal tap scores low because it makes no leak sound, so only the water-flow checks can see it.

### 3.7 Severity and water-loss estimate
- Classifies each leak as **Low / Medium / High**.
- Estimates loss in **litres per hour** and **m³ per day**, so the city can see the cost of waiting.

### 3.8 Secure, tamper-proof sensor data (cybersecurity layer)
- Every packet is signed with **HMAC-SHA256**. Each sensor node and flow meter has **its own key**, so a key stolen from one device cannot be used to imitate another.
- The server checks every signature and **rejects fake or altered packets**, such as someone sending false "all normal" readings to hide a leak or theft.
- Packets are numbered and a number cannot be used twice, so a genuine old packet **cannot be recorded and sent again**.
- Raw audio never leaves the node. Only scores and alerts are sent, which protects privacy and saves bandwidth.
- Treats water infrastructure as critical infrastructure.

### 3.9 Pipe risk map and replacement priority
- Each pipe gets a risk score based on **age**, **material** (old cast iron corrodes fastest) and **past leak history**.
- The map can be switched to colour pipes by risk.
- A ranked list shows which pipes to replace first, so the city can spend its budget where failures are most likely.
- Each confirmed repair updates that pipe's history, so the ranking improves over time.

### 3.10 Live control-room dashboard
- Real street map of T. Nagar (OpenStreetMap) that works offline, with the water source, supply main, flow meters, sensor nodes, pipes and pipe lengths.
- Node colours: blue = normal, orange = elevated, red = leak noise (3 high readings in a row).
- One plain instruction for the repair crew beside the map, such as "Dig 80 m from N2", with the water lost, time found and position.
- Dial gauges for the master meter and both branch sub-meters, showing water flowing in, water counted by home meters, and the gap between them.
- Confidence score with the measured value behind each of the four signals. Several leaks can be active at once.
- Cross-correlation chart showing the peak that marks the leak.
- Live sound-level graph for any selected node.
- Secure packet log showing verified and rejected packets, the device that signed each one, and why a packet was rejected.
- **Mark repaired** button to close alerts and record repairs.

### 3.11 Low power, long range
- **LoRa** radio covers long distances with very little power, suitable for city-wide coverage.
- Nodes sleep most of the day and wake for the night listening window, which extends battery life.

---

## 4. Working Prototype

A working **web prototype** shows the full idea in a browser with simulated sensor data:

| Prototype action | What it demonstrates |
|---|---|
| Opens with a leak on pipe N2–N5 | Detection → localisation → alert, automatically |
| Click any pipe | Add one or more leaks anywhere and watch them get found |
| Night / Day switch | Why night listening matters: in daytime noise a small leak is traced only to its branch, and is pinpointed after switching to night |
| Untick "Show real leak spot" | Shows only what the system has worked out, as in real life |
| Water source, meters and dial gauges | Water enters from a lake, passes the master meter and splits into two metered branches. The gap on each dial is the missing water |
| Water meters tab | Master meter, sub-meters and home meters; flags the branch with missing water (click a branch to highlight it on the map) |
| Flow into the zone chart | Minimum night flow showing hidden loss |
| Add illegal tap | Water goes missing with no leak sound, flagged as possible theft |
| Send fake packet | Three attacks in turn: a made-up signature, another node's stolen key, and an old packet sent again. All are rejected |
| Pipes to replace tab | Risk map and replacement priority list |
| Mark repaired / Repair all | Closing alerts and building leak history |

### 4.1 What is calculated and what is simulated
**Calculated by the prototype:** the leak score rule (3 in a row above 1.5), cross-correlation of two noisy recordings, the distance formula, all four confidence signals, the water balance, and packet signing and checking.

**Real:** the streets, buildings and parks on the map, from OpenStreetMap. Each pipe follows a real street and its length is measured along it.

**Simulated:** the pipes and sensors themselves and their material, age and leak history, sound recordings, pressure and flow readings, leaks and losses. The lake on the map (Chembarambakkam) is an example source and is not drawn to scale.

### 4.2 Simulation results
- In night tests with one to five leaks at a time, every leak was found on the correct pipe. The average error was about 1 m and the largest was under 4 m, on pipes 204 to 458 m long.
- In those tests the true sound speed differed from the assumed 1,250 m/s by up to 2% per pipe. Real pipes can differ more, which is why `v` must be calibrated.
- These results come from simulated data. Accuracy on real pipes still has to be measured in a pilot.

### 4.3 Differences from a full deployment
| In the prototype | In a deployment |
|---|---|
| Nodes are simulated in the web page | ESP32 nodes clipped to valves and hydrants |
| The normal sound level is a fixed baseline | Each node learns its own baseline with TinyML |
| Alerts are signed | Every reading and alert is signed |
| The server creates new device keys each time the page opens | Each key is stored on its device at installation |
| Packets travel over the local network | Packets travel over LoRa to a zone gateway |
| Node.js server | Python server with a time-series database |

---

## 5. Technology Stack

| Layer | Technology |
|---|---|
| Sensor node | ESP32 microcontroller, piezo / accelerometer vibration sensor, pressure transducer, Li-ion battery (optional solar) |
| On-device AI | TinyML (TensorFlow Lite for Microcontrollers / Edge Impulse) for anomaly scoring |
| Communication | LoRa / LoRaWAN to a zone gateway |
| Security | HMAC-SHA256 packet signing, one key per device, packet numbering against replay, server-side verification |
| Backend | Python (FastAPI / Flask), NumPy / SciPy for cross-correlation |
| Database | PostgreSQL / TimescaleDB for time-series readings |
| Dashboard | HTML, CSS, JavaScript, SVG map and charts, OpenStreetMap street data |
| Prototype | Browser-based simulation with a small Node.js server that checks packet signatures (no hardware needed) |

---

## 6. Innovation and Uniqueness

1. **Affordable:** built from off-the-shelf parts, estimated at a few thousand rupees per node (to be confirmed with real component prices), compared with imported correlator equipment costing lakhs.
2. **No digging:** nodes attach to existing valves and hydrants.
3. **Four detection techniques in one system:** acoustic correlation, pressure monitoring, minimum night flow and branch water balance. Most low-cost solutions use only one.
4. **Leak vs theft:** missing water with no leak sound is flagged as a possible illegal connection.
5. **Confidence-scored alerts:** crews see how sure the system is, and the reading behind each signal, before they dig.
6. **Edge AI:** only scores and alerts are sent, not raw audio, which saves battery and bandwidth and protects privacy.
7. **Secure by design:** every device signs with its own key, so one stolen key cannot fake the rest of the network.
8. **Prevention as well as detection:** the risk map helps cities replace the worst pipes before they fail.

---

## 7. Expected Impact

### 7.1 For the city / water utility
- Leaks found days or weeks earlier, before supply failure or road collapse.
- Less treated water and pumping energy wasted, so lower operating cost.
- Planned repairs at an exact spot instead of emergency digging.
- Data-driven pipe replacement planning.

### 7.2 For citizens
- More reliable water supply and pressure, especially for homes at the end of the line.
- Fewer road cave-ins and less traffic disruption from repairs.
- Lower risk of contaminated water entering pipes during low pressure.

### 7.3 For the environment
- Less water drawn from rivers, lakes and groundwater.
- Lower energy use and emissions from treatment and pumping.

### 7.4 UN Sustainable Development Goals
| SDG | Link |
|---|---|
| **SDG 6** — Clean Water and Sanitation | Reduces water loss, improves supply |
| **SDG 9** — Industry, Innovation and Infrastructure | Low-cost smart monitoring for ageing infrastructure |
| **SDG 11** — Sustainable Cities and Communities | Safer roads, more resilient urban services |
| **SDG 12** — Responsible Consumption and Production | Cuts waste of treated water and energy |

---

## 8. Feasibility

- **Technical:** acoustic leak correlation and night-flow analysis are established methods used by water utilities. LeakLens makes them cheaper and combines them.
- **Hardware:** all parts are commonly available in India.
- **Deployment:** can start with one pilot zone (District Metered Area) and grow street by street.
- **Integration:** uses existing valves, hydrants and inlet flow meters. Sub-meters are added only at main junctions, not on every pipe.

---

## 9. Challenges and How We Address Them

| Challenge | Approach |
|---|---|
| Background noise (traffic, pumps, household use) | Night listening window, learned baselines, 3-in-a-row rule |
| Sound speed varies by pipe material and size | Calibrate `v` per pipe type; allow manual correction from confirmed repairs |
| Plastic pipes carry sound poorly | Place nodes closer together on PVC/HDPE lines; rely more on pressure and night flow |
| Small leaks hidden by daytime noise | Pressure and branch balance flag the branch by day; night listening finds the exact spot |
| Battery life | Sleep in the day, wake at night, send only alerts |
| Tampering / fake data | HMAC signing with one key per device, packet numbering, and server-side verification |
| Many homes have no water meter | Start with master + junction sub-meters; add home smart meters gradually; the acoustic layer works without them |
| Meter readings at different times | Smart meters send readings for the same time window; compare averages, not single readings |
| Old meters read low | Allowance per branch of 0.4 L/s or 3% of flow, whichever is larger; flag branches only above it |
| Accurate pipe maps not always available | Start with known trunk lines; improve the map as repairs are logged |

---

## 10. Future Scope

- **Pressure-wave (transient) detection** to catch sudden bursts the moment they happen.
- **Machine-learning classifier** trained on real leak recordings to separate leaks from pumps, valves and other noises.
- **Citizen reporting app** so residents can report low pressure or visible water, feeding into the same dashboard.
- **SMS / WhatsApp alerts** to repair crews with map links.
- **Integration with GIS** systems already used by municipal corporations.
- **Automatic meter-error calibration** using confirmed repairs and known-good periods.

---

## 11. Summary

> **LeakLens uses meters to find how much water is missing and in which branch, hears the hiss of the leak, confirms it with pressure data, finds its exact spot by measuring which of two sensors heard it first, and sends a secure alert so the city can fix it before water, money and roads are lost.**
