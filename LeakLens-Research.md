# LeakLens: Project and Chennai Research

Team Tux · Chennai Institute of Technology · FutureX 2026 · Updated 24 Dec 2026 (three-stage design) · Kishore

## Summary

LeakLens can work in Chennai as a decision-support tool for leak crews. It does not listen to every metre of pipe. It narrows the search in three stages: **flow meters** show whether water is missing, **GPS-synced pressure loggers** show which section, and a **portable acoustic kit** is taken only to that section to find the spot. It suits Chennai's current reforms (bulk metering, 24x7 zones), handles intermittent supply by judging pressure only when pipes are full, and should be piloted first in a pressurised, metered 24x7 zone.

| Key number | Value | What it means for LeakLens |
|---|---|---|
| Chennai water lost or unbilled (NRW) | about 30–40% (World Bank: about 40%) | The problem is large and real |
| Supply since 10 Dec 2026 | 1.5–4 hours, alternate days | Pipes are empty most of the time, so loggers judge pressure only when the pipe is full |
| Homes with a water meter | about 3–4% | The theft check works only in metered zones |
| Bulk meters | about 372 of 456 installed | Stage 1 can reuse Metrowater's meters |
| Groundwater depth | 4–5 m | Valve chambers flood, so devices need IP68 |
| Pressure logger (Stage 2) | about ₹8,000–14,000 | One about every 1.5 km |
| Portable kit node (Stage 3) | about ₹4,500–8,000 | 5–10 nodes, moved to where they are needed |
| Best pilot | Area XIII 24x7 or WATCO T. Nagar | Pipes always full, meters, an operator who must cut losses below 20% |

## Problem statement

Cities do not have a simple, affordable way to find underground pipe leaks early, so treated water and money are lost long before anyone notices.

- **Hidden:** most leaks in buried mains never reach the surface. Water drains into soil or storm drains for weeks or months.
- **Found late:** usually only when homes lose supply, a road caves in, or people complain.
- **Paid twice:** the lost water was already treated and pumped.
- **Unsafe:** when pipes empty or pressure drops, dirty water and sewage can be sucked in through the same cracks. In Arumbakkam (March 2026), officials traced foul-smelling supply to sewage from a storm drain entering a drinking-water pipeline (Urban Acres).

Indian cities lose about 38% of their water as non-revenue water (ORF, citing NIUA). Chennai is estimated at 30–40%; the World Bank Chennai programme document puts it at about 40%. No audited zone-wise figure is published.

| Current method | Limitation |
|---|---|
| Waiting for complaints or visible damage | Too late; repair becomes an emergency |
| Listening sticks and ground microphones | Slow; needs trained staff walking every street |
| Commercial correlators and noise loggers | Effective but expensive and imported |
| Full smart-meter networks | High cost; new infrastructure needed |
| Permanent acoustic sensors on every pipe | Leak sound carries only tens of metres, so a long main needs hundreds of nodes |

## Chennai's real water network

Chennai's water travels from lakes and desalination plants through treatment plants and large steel mains to distribution stations, then through street mains to homes. LeakLens Stages 1 and 2 work on both transmission and street mains; the Stage 3 kit is easiest on street mains.

1. **Sources:** Poondi, Puzhal (Red Hills), Cholavaram, Chembarambakkam, Kannankottai–Thervoy Kandigai, Krishna water and Veeranam. Desalination: Minjur 100 MLD, Nemmeli 100 + 150 MLD, Perur 400 MLD due in 2027.
2. **Treatment:** about 1,494 MLD across Kilpauk, Puzhal, Chembarambakkam, Vadakuthu and Surapet.
3. **Transmission:** about 115 km of mild-steel mains up to 1,200 mm. A 97.9 km ring main (1,200–2,000 mm) with SCADA is planned under ADB funding, crossing the Adyar River, Buckingham Canal and Otteri Nullah.
4. **Distribution stations:** underground tanks and pumps that feed each area.
5. **Street mains:** about 5,200–6,700 km in 16 zones; old cast iron in the core city, ductile iron in added areas, some PVC.
6. **House connections:** more than 9 lakh small service pipes.

Source: ADB Ring Main IEE, 2026.

| Fact | Detail |
|---|---|
| Structure | Each plant feeds its own area with no links between them; outer and higher areas get low pressure or tankers |
| Supply (Dec 2026) | Alternate-day across all 15 zones from 10 Dec; 1.5–4 hours, morning (4 am–12:30 pm) or evening (3–8:30 pm) slots (Live Chennai) |
| Metering | About 3–4% of homes; 1 lakh smart meters being fitted; about 372 of 456 bulk meters installed |
| Ground | Groundwater 4–5 m deep; clay and sand soil |
| Illegal suction motors | 97 seized after being connected directly to mains (Urban Acres) |
| Not public | Citywide pipe materials and ages, valve positions, service pressures, exact main routes |

## 24x7 zones: the best places to pilot

| Project | Status | Why it suits LeakLens |
|---|---|---|
| Area XIII: Pallipattu and Thiruvanmiyur | ₹344.64 crore contract (Feb 2026): 2 years of building, 15 years of operation; about 326 km; about 63,000 homes | Pipes always full; operator must cut losses below 20% |
| WATCO 24x7 pilot, Zones 10 and 13 | Survey and DPR stage; covers T. Nagar, Kodambakkam, Adyar, West Mambalam, Guindy | Our prototype's street zone (T. Nagar) is inside it |
| World Bank and ADB programmes | DMAs, bulk metering, smart meters, SCADA | Data LeakLens can combine with |

## How LeakLens works: three stages

Fixed devices watch the whole network all the time; the acoustic kit goes only where they point.

1. **Stage 1: is water missing?** Flow meters at both ends of a main section, or the inlet and branch meters of a street zone (DMA), compare water in with water out for each hour of the day. A loss is flagged only if the gap stays above the meters' own error (about 1–2% of the flow) **three days in a row**, so a one-day meter glitch raises no alarm. In metered zones, branch meters are also compared with home meters: water missing with no pressure drop points to an illegal tap.
2. **Stage 2: which section?** Pressure loggers, about one every 1.5 km at air valves or tapping points, sample 250–500 times a second with GPS-PPS timestamps. A burst sends a pressure wave both ways; the two loggers either side see it at slightly different times, which places it in that section (and gives a first estimate within about ±30–45 m). In a street zone, the pipe whose two end loggers dropped most is the suspect section.
3. **Supply-aware:** loggers judge pressure only once the pipe has been full and steady for about 30 minutes, so filling surges in alternate-day supply are not taken for bursts.
4. **Stage 3: exactly where?** A portable kit of 5–10 GPS-timed acoustic nodes (piezo sensors, or hydrophones on plastic and large steel mains) is clamped 50–200 m apart along the flagged section. Two nodes record at the same GPS second, the server finds the arrival-time difference Δt (GCC-PHAT, SCOT), and the formula below gives the spot. A ground microphone confirms it before digging.
5. **Secure alert:** HMAC-SHA256 signature, one key per device and a packet number, sent over LoRa on India's 865–867 MHz band.
6. **Repair:** the alert becomes a work order for the crew: dig spot, valves to close, and a contamination check.

**d = (L − v·Δt) ÷ 2**

d is the leak's distance from node A along the pipe, L the pipe length between the nodes, v the sound speed in that pipe and Δt the arrival-time difference. Example on a cast-iron pipe: L = 210 m, Δt = 0.0405 s, v = 1,250 m/s gives d ≈ 80 m from N2. If that pipe were PVC (v ≈ 400 m/s), the answer would be about 97 m, so a wrong speed sends the crew 17 m off. That is why the sound speed is measured on site. Each 1 ms of clock error moves the answer by about 0.6 m.

## Hardware

Each stage has its own device. Prices are Indian retail estimates (Robu, Robocraze, Probots, Hubtronics, Zbotic, Indian Hobby Center and IndiaMART listings, Dec 2026; shipping extra). Get supplier quotes before ordering.

| Device | Main parts | Cost (₹) |
|---|---|---|
| Stage 1 flow meters | Metrowater's existing electromagnetic bulk meters | Existing |
| Stage 2 pressure logger | ESP32, 0–10 bar transducer, ADS1115 16-bit ADC, NEO-M8N GPS with PPS, RFM95W LoRa (optional 4G), microSD, 18650 pack or 12 V + solar, IP68 box, tee and valve fittings | about 8,000–14,000 |
| Stage 3 kit node | ESP32, piezo disc + MCP6002 preamp (later an industrial accelerometer or hydrophone), GPS with PPS, microSD, LoRa, batteries, IP67/IP68 handheld case, magnet or clamp mount | about 4,500–8,000 |
| Gateway | ESP32 + RFM95W + Wi-Fi/4G uplink, one per few km | about 1,500–3,500 |
| Prototype (lab rig) | 2 combined nodes, 1 gateway, 20–30 m GI test pipe | about 15,000–25,000 |

**Why not a cheap MEMS sensor in the kit:** the ADXL345's noise is about 7 mg in the leak band, while a real leak shakes a plastic pipe by only about 0.25–2.7 mg even at the leak (ADXL345 datasheet; Shekofteh et al., Sensors 2026). Swapping a professional sensor for an ADXL345 dropped accuracy from 99.8% to 52.8% (Kotanmi et al., 2026). The ADXL345 is used only on the lab rig, for bursts and comparison.

| Field change | Why |
|---|---|
| Piezo accelerometer (a few µg noise) or hydrophone at hydrants | Hears real leaks; hydrophones suit plastic and large steel mains |
| GPS time sync, antenna out of the chamber | Each 1 ms clock error moves the location about 0.6 m |
| IP68 case and corrosion-proof mounts | Chambers flood in the monsoon |
| Loggers judge pressure only in supply windows; kit used on demand | Saves battery |
| ESP32 flash encryption and secure boot | A stolen device should not give away its key |

For a 23–25 km main: 2 flow meters and about 17–18 loggers, roughly ₹6–12 lakh installed (estimate), instead of 125–800 permanent acoustic nodes costing ₹8 lakh to over ₹60 lakh.

## Features and prototype

A working web prototype shows all three stages with simulated readings on real OpenStreetMap maps of Chennai.

1. **Flow balance** with the 3-day rule, per branch and for the whole main; theft flags in metered zones.
2. **Pressure loggers** that find the section, with a pressure-trace chart and 24-hour history per logger.
3. **Supply-aware timeline:** filling surges are ignored; nothing is judged when the main is empty.
4. **Portable kit** with spacing set by pipe material, GPS-synced correlation and the formula above.
5. **Stage tracker and confidence score in stage order:** missing water 25%, night flow 15%, pressure drop 20%, kit leak sound 40%.
6. **Water and money saved** (at ₹15–50 per kL, an estimate) and a **contamination warning** when pressure falls low.
7. **Work orders and a crew phone view:** Google Maps link, valves to close, checklist and repair photo.
8. **City overview:** street zones ranked by water lost (T. Nagar live, others sample data), and device health (battery, signal, last report).
9. **Security:** HMAC-SHA256, per-device keys and packet numbers; rejects made-up signatures, stolen keys and replays.
10. **Pipe risk table:** age, material and past leaks rank pipes for replacement.

| Prototype action | What it shows |
|---|---|
| City view: Simulate burst, then Send kit | A 22.7 km main on an assumed route along real roads; the right 1.5 km section, then the spot |
| Time slider into a filling window | A filling surge is ignored |
| Simulate slow leak, 14-day trend | The 3-day rule; leaks inside the meters' error are "too small to see" |
| Street zone: Deploy portable kit | "Dig 80 m along the pipe from N2" in T. Nagar |
| Create work order, Crew phone | The repair crew's side |
| More scenarios: illegal tap, fake packet | Theft flag; forged, stolen-key and replayed packets blocked |
| Guided demo | A 7-step walkthrough for judges |

**Simulation results:** in six bursts in a row on the main, Stage 2 found the correct section every time (2–15 m off) and the kit was within about 1 m. In the street zone the kit was under 1 m off on cast iron, 2 m on ductile iron and under 1 m on a 458 m plastic pipe. The simulator adds a ±5% sound-speed error and 0.1 ms clock error, but real pipes will be less accurate. Present these as simulation results only.

## Research evidence

Two-sensor acoustic correlation is a proven method used for about 30 years, but leak sound fades quickly, it works far better on metal than plastic, and it needs good sensors, synced clocks and the right sound speed. This is why LeakLens uses meters and pressure to narrow the search before using acoustics.

| Finding | Source |
|---|---|
| Most leaks never surface; acoustic methods use the sound and vibration of water escaping under pressure | Hunaidi, NRC Canada patent |
| Leak noise travels along the pipe wall and through the water | White Rose eprints |
| Correlation used for about 30 years; works well on metal, limited on plastic | Sensors, 2014 |
| Leak noise in plastic pipes mostly below 50–200 Hz | Hunaidi & Chu, 1999 |
| Sound fades about 0.9 dB/m (ductile iron), 2.4 dB/m (cast iron), 5.5 dB/m (plastic); usable range about 99 m, 38 m, 16 m | IWA AQUA, 2026 |
| Sound speed in buried plastic pipe about 350–400 m/s | Scussel et al., Acoustics 2024 |
| A 10% speed error can shift the location by up to 5% | MDPI Water, 2026 |
| ADXL345 noise 290–430 µg/√Hz | ADXL345 datasheet |
| Calibrated leak vibration on plastic pipe about 0.25–2.7 mg | Shekofteh et al., Sensors 2026 |
| ADXL345 instead of a piezo sensor: accuracy 99.8% to 52.8% | Kotanmi et al., CEUR-WS 2026 |
| Industrial MEMS sensors on valves: 100% (metal), about 95% (plastic) with Random Forest | Tariq et al., 2021 |
| Radio from underground chambers is weak; antenna position and mesh routing matter | IEEE Access, 2019 |

## Drawbacks and fixes

| Drawback | Severity | Fix |
|---|---|---|
| Leak sound fades within tens of metres | Critical | Do not listen everywhere: meters and loggers find the section, the kit listens only there |
| Pipes empty most of the time (alternate-day supply) | Critical | Loggers judge pressure only when the pipe is full and steady; pilot in 24x7 zones |
| ADXL345 too noisy for small leaks | High | Piezo sensor or hydrophone in the kit; ADXL345 only on the lab rig |
| Slow leaks make no pressure wave | High | Meter balance over days (3-day rule); kit survey of the line |
| Leaks smaller than the meters' error (about 1–2%) | High | Shown honestly as "too small to see"; better meters or zone-level checks |
| Fixed sound speed wrong on plastic | High | Measure speed on each pipe; show a range |
| Device clocks drift | High | GPS-PPS timing, drift corrected every second |
| Large steel trunk mains carry clip-on sound poorly | Medium | Stages 1–2 work as normal; kit uses hydrophones at air valves or hydrants |
| Bends, tees, valves and echoes | Medium–High | GCC-PHAT/SCOT; real pipe length from the map; crew confirms with a ground microphone |
| Missing or inaccurate pipe maps and main routes | High | Survey with CMWSSB or the zone operator; GPS-tag every device |
| Traffic, metro and suction-motor noise | High | Kit listens in quiet windows; persistence and frequency features; flag motor patterns |
| Flooded chambers, shallow groundwater, salty soil | High | IP68, corrosion-proof mounts, antenna out of the chamber |
| River and canal crossings | Medium | Loggers on both banks plus flow balance |
| Weak LoRa from underground | Medium–High | Antenna in the cover slot or on a pole; 4G backup; store-and-forward |
| Battery life | Medium | Loggers send features, not raw data; kit runs only when deployed |
| Theft or damage to devices | Medium | Locked fixings, tamper alerts, device health monitoring |
| Only 3–4% of homes metered | High | Theft check only in metered 24x7 zones |
| Big operators run zones for 15 years | High | Partner with the zone operator as a research pilot |
| Only tested in simulation | High | Lab rig, then a field pilot checked against real digs |

## Where LeakLens works

| Situation | Works? | Why / what we do |
|---|---|---|
| 24x7 zone (Area XIII, WATCO pilot) | Works | Pipes always full; meters, loggers and night listening |
| Alternate-day zone (most of Chennai now) | Partly | Loggers judge pressure after the pipe fills; kit listens during supply |
| Burst on any main | Works | Sudden pressure drop seen by two loggers |
| Trunk main (800 mm+, mild steel) | Partly | Meters and pressure loggers work; kit needs hydrophones at air valves |
| Metal street main, 100–300 mm | Works | Kit spacing 50–150 m (sound carries about 38–99 m) |
| Plastic main (PVC, HDPE) | Partly | Hydrophones, close spacing (about 25–30 m) |
| Small, slow leak | Partly | Meter balance over days, above the meters' error only |
| Leak on a house connection | Partly | Shows where it joins the main; crew confirms |
| River or canal crossing | Partly | Loggers on both banks plus flow balance |
| Flooded valve chamber | Partly | IP68 case, antenna above water |
| Very low pressure tail-end street | Partly | Leak sound weakens at low pressure; meters lead |
| Busy road, such as Usman Road | Partly | Kit listens in quiet windows |
| Theft check with home meters (DMA) | Works | Inlet minus sum of home meters, with no pressure drop |
| Theft check without home meters | No | Only zone-level loss estimates |
| Illegal suction motor | Works | Pressure dip during supply plus motor vibration |

## Field conditions and device placement

| Condition | How LeakLens handles it |
|---|---|
| Water stopped at night (alternate-day supply) | Loggers judge pressure only when full and steady; nothing is judged when empty |
| Bends in the pipe | Sound follows the pipe, so the formula uses the real pipe length from the map, not the straight-line distance |
| Valves along the pipe | Kit nodes mount on valves; correlate only between nodes with open valves between them; a peak exactly on a valve is flagged as "check valve" |
| PVC house connections | The leak sound enters the main where the house pipe joins it, so the alert names that connection; very quiet ones are caught by meter balance |
| Pipes under rivers and canals | Loggers on both banks plus flow balance across the crossing |
| Ultrasonic sensing | Fades within a short distance underground; used for clamp-on flow meters and close-range checks at fittings |
| Leak starting in the morning | Bursts show at once as a pressure drop; slow leaks show in the meter balance over days |

**Placement rules**

1. **Flow meters (Stage 1):** at the inlet and outlet of each main section, and at each zone and branch inlet. Reuse Metrowater's bulk meters where they exist.
2. **Pressure loggers (Stage 2):** about every 1.5 km on a main, at air valves or tapping points; in a street zone, at junction hydrants so every pipe has a logger at each end. Avoid spots right next to pumps or pressure-reducing valves.
3. **Kit nodes (Stage 3):** only on the flagged section, on a valve body, valve stem, hydrant or exposed pipe, using a magnet or clamp; never on soil, concrete or the chamber lid.
4. **Kit spacing by material:** about 150 m on ductile iron, 60 m on cast iron and 25–30 m on plastic (from the usable ranges of about 99 m, 38 m and 16 m). Tune in the pilot.
5. **In flood-prone chambers:** IP68 case and an antenna above the flood line.

## Pilot plan and business model

The pilot runs 6–9 months: a lab rig at CIT, then one 24x7 zone and a short trunk section, with every alert checked against what crews dig up.

| Phase | Duration | What we do | Done when |
|---|---|---|---|
| 0. Lab rig | 6–8 weeks | 20–30 m GI pipe (and PVC) with 1–3 mm holes; measure sound speed, location error and burst signatures; compare ADXL345, piezo and hydrophone | Location error measured per material |
| 1. Permissions | 4 weeks | Agreement with CMWSSB or the Area XIII operator; pipe, valve, meter and route data | Access signed, data checked |
| 2. Install | 4 weeks | Link 2 bulk meters; fit 4–6 pressure loggers and 1–2 gateways; build one 8-node kit | At least 90% of packets delivered; sync error under 0.1 ms |
| 3. Blind trial | 12 weeks | Controlled leaks at hydrants; crew-confirmed real leaks; compare with a professional correlator survey | Success measures below |
| 4. Report | 2 weeks | Publish results, including failures | Decide whether to scale up |

**Success measures:** share of real leaks found; correct section rate for bursts; false alarms per km per month; location error in metres; first-dig success rate; days from leak start to detection; litres per day saved; device uptime and battery life; cost per leak found compared with a contractor survey.

**Business model (proposed):** CMWSSB or a 24x7 zone operator buys the loggers and kit once and pays a yearly fee for the dashboard and upkeep. Area XIII's operator must bring losses below 20%, which gives it a reason to try LeakLens.

## What to tell judges

Pitch LeakLens as decision support that tells leak crews where to go first, and keep every accuracy claim labelled as simulation until the pilot measures it.

| Say | Avoid |
|---|---|
| "Find the leak, not just the loss": meters, then loggers, then the kit only where it is needed | "Sensors on every pipe" or "listens 24x7" |
| About 20 fixed devices watch a whole main; far cheaper than hundreds of acoustic nodes | "Replaces commercial correlators"; say it complements them |
| Designed for Chennai: judges pressure only when pipes are full; theft check in metered 24x7 zones | "Finds small leaks across the whole city" under alternate-day supply |
| The demo runs on real Chennai maps; the main's route is assumed because CMWSSB routes are not public | "1 m accuracy" as a real-world figure |
| Chennai's losses are estimated at 30–40%; the World Bank says about 40% | "Works on any pipe" or "works on plastic with the ADXL345" |
| Low pressure lets sewage in, as in Arumbakkam this March | "Detects theft" outside metered zones; rupee savings as measured fact |

## Impact and SDGs

Finding leaks earlier saves treated water and pumping energy, means one small pit instead of a dug-up road, steadies pressure at the end of the line, and lowers the risk of sewage entering pipes during low-pressure periods.

| SDG | Link to LeakLens |
|---|---|
| SDG 6: Clean Water and Sanitation | Less water lost, safer supply |
| SDG 9: Industry, Innovation and Infrastructure | Low-cost smart monitoring for old pipes |
| SDG 11: Sustainable Cities and Communities | Fewer cave-ins, more reliable services |
| SDG 12: Responsible Consumption and Production | Less waste of treated water and energy |

The prototype's savings figures (₹15–50 per kL) are estimates; real savings need pilot data before they can be quoted.

## Sources

- World Bank, Chennai City Partnership programme document (P175221)
- ADB, Chennai Ring Main IEE, 2026
- ADB, IEE for expanded Chennai (49107-004)
- Live Chennai, alternate-day supply, Dec 2026
- The Hindu via TheReader, alternate-day supply
- Construction World, Area XIII 24x7 plan
- Construction Times, SPML ₹344.64 crore order
- The Water Digest, WATCO 24x7 pact
- Urban Acres, Arumbakkam contamination
- Urban Acres, 97 illegal motors seized
- Hunaidi, NRC Canada patent US6453247
- Hunaidi & Chu, Applied Acoustics 1999
- Sensors 2014, acoustic filtering in buried plastic pipe
- Scussel et al., Acoustics 2024
- IWA AQUA 2026, leak-acoustic attenuation
- MDPI Water 2026
- ADXL345 datasheet
- Shekofteh et al., Sensors 2026
- Kotanmi et al., CEUR-WS 2026
- Tariq et al., Sci. Total Environ. 2021
- White Rose eprints, vibro-acoustic emission
- IEEE Access 2019, LoRa mesh underground
- OpenStreetMap contributors (maps) and the OSRM router (assumed main route), for the prototype
