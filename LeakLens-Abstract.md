# LeakLens: Finding Hidden Water Leaks in Three Stages

**Flow balance, GPS-synced pressure logging and a portable acoustic kit**

Team Tux: Sowmiya R (Team Leader), Kishore K V, Priyadarshini K, Madhavi Chitturi
FutureX 2026 · Theme: Water Conservation & Resource Management

---

## Abstract

A large share of the treated water in Indian cities never reaches a paying customer; in Chennai, non-revenue water is commonly reported at about 30–40%. Most of it leaks from buried mains that nobody can see. The usual idea, clamping acoustic sensors along every pipe, does not scale: leak sound fades within tens of metres (field tests report about 99 m on ductile iron, 38 m on cast iron and 16 m on plastic), so a long main would need hundreds of nodes. Chennai adds its own problems: alternate-day supply leaves pipes empty most of the week, chambers flood, few homes are metered and illegal suction motors draw from street mains.

**LeakLens** therefore does not listen everywhere all the time. It narrows the search in three stages:

1. **Is water missing?** Flow meters at both ends of a main, or on each branch of a street zone, compare water in with water out.
2. **Which section?** Low-cost pressure loggers, one about every 1.5 km, timestamp pressure with GPS. A burst sends a pressure wave both ways, and the two loggers either side see it at slightly different times.
3. **Exactly where?** A portable kit of 5–10 GPS-timed acoustic nodes is taken only to the flagged section. Cross-correlating two nodes' recordings gives the arrival-time difference Δt, and the leak lies at x = (L − cΔt) ÷ 2 from the first node.

The system is **supply-aware**: loggers judge pressure only once the pipe has been full and steady for 30 minutes, so filling surges are not taken for bursts. A slow leak is flagged only if the meter gap stays above the meters' own error for three days in a row. Alerts are signed with HMAC-SHA256, using a per-device key and a packet counter, and sent over LoRa (865–867 MHz). A working web prototype, built on real Chennai maps, shows all three stages, from detection to a crew's work order.

## 1. Problem statement

Underground leaks are found late, usually after a road caves in, bills rise or residents complain. By then the water has been treated and pumped at roughly ₹15–50 per kL; desalinated water from Minjur costs about ₹48 per kL. When pressure falls, dirty groundwater can enter through the same crack, so leaks are a health risk as well as a loss. Commercial correlators are expensive, and walking every street with listening sticks is slow.

## 2. Proposed solution

- **Stage 1, flow balance.** Metrowater is already installing bulk electromagnetic meters. LeakLens compares inflow and outflow for each hour of the day and flags steady losses larger than the meters' error (about 1–2% of the flow). In street zones, branch meters are also compared with home meters; water missing with no pressure drop points to an illegal tap.
- **Stage 2, pressure loggers.** An ESP32 logger with a 0–10 bar transducer, a 16-bit ADC, GPS-PPS timing, LoRa and an IP68 case, fitted at air valves or tapping points (about ₹8,000–14,000 each). It samples 250–500 times a second and catches bursts and sudden pressure drops within seconds.
- **Stage 3, portable kit.** Piezo or hydrophone nodes (about ₹4,500–8,000 each), clamped 50–200 m apart depending on pipe material, record at the same GPS second. A ground microphone confirms the spot before digging.

For a 23–25 km main this means 2 flow meters and about 17–18 loggers, roughly ₹6–12 lakh installed (our estimate), instead of 125–800 permanent acoustic nodes costing ₹8 lakh to over ₹60 lakh.

## 3. Prototype and results

We built a browser prototype with three views. The maps are real (OpenStreetMap); the pipes, sensors and readings are simulated.

- **City view** (Figure 1): a 22.7 km trunk main from the Chembarambakkam plant to the T. Nagar inlet, drawn along an assumed route on real main roads (the real CMWSSB route is not public), with 17 loggers and the city's street zones ranked by water lost. In six simulated bursts in a row, Stage 2 picked the correct 1.5 km section every time and was 2–15 m off; with the kit, the dig spot was within about 1 m. Filling surges were ignored, and leaks smaller than the meters' error were honestly reported as too small to see.
- **Street zone** (Figure 2): nine pressure loggers on real T. Nagar streets, with pipe lengths that match OpenStreetMap to within 1–2 m. The kit found leaks under 1 m off on cast iron, 2 m off on ductile iron, and under 1 m off on a 458 m plastic pipe (19 kit positions, 3 moves of an 8-node kit).
- **Crew phone**: one click turns a located leak into a work order with priority, a Google Maps link, the valves to close, a contamination check and a repair photo.

A 7-step guided demo walks through the whole story. Accuracy on real pipes has not been measured yet; a 20–30 m test rig at CIT is the next step.

![Figure 1. City view: a burst flagged between loggers L9 and L10, then pinpointed by the portable kit.](docs/main.png)

![Figure 2. Street zone, T. Nagar: meters, pressure and the kit locate a leak 80 m along the pipe from logger N2.](docs/dashboard.png)

## 4. Innovation and uniqueness

- **Search narrowing, not blanket sensing.** About 20 fixed devices watch a whole main; the acoustic kit is used only where it is needed.
- **Built for Chennai.** Supply-aware listening for intermittent supply, flood-proof boxes, theft detection from the water balance, and a 3-day rule that keeps one-off meter glitches from raising false alarms.
- **Honest limits shown on screen.** The prototype shows when a leak is too small for the meters, and marks which numbers are assumed or sample data.
- **From alert to repair.** Water and money saved, a contamination warning, a printable work order and a crew phone view.
- **Secure by design.** Each device signs its packets with its own key, so made-up, stolen-key and replayed packets are rejected.

## 5. Expected impact

Finding leaks days or weeks earlier means less treated water wasted, one dig instead of an opened-up road, steadier pressure for homes at the end of the line, and a lower risk of contamination. A single medium street leak in the prototype loses about 135 kL a day, roughly ₹2,000–6,800 a day at the cost range above. The system can start with one 24x7 zone, such as the T. Nagar pilot, together with a short trunk section, and then grow zone by zone alongside Metrowater's bulk meters. It supports UN Sustainable Development Goals 6, 9, 11 and 12.

*All results are simulated. Cost and savings figures are estimates. Sources (IWA AQUA 2026 hearing ranges, CMWSSB notices, World Bank NRW estimates) are listed in the full design document.*
