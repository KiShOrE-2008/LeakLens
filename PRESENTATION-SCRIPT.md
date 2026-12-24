# LeakLens: 10-minute presentation script

**Team Tux · Chennai Institute of Technology · FutureX 2026**
**Slot: Saturday 26 Dec, 4:05–4:20 PM** (10 min presentation + 5 min Q&A, no extra time)

Speaking pace: about 140 words a minute. Word counts are given so you can check each part with a timer.

| # | Who | Part | Time | Clock |
|---|---|---|---|---|
| 1 | Madhavi | Problem and solution | 2:45 | 0:00–2:45 |
| 2 | Kishore | Architecture and the maths | 1:30 | 2:45–4:15 |
| 3 | Sowmiya | What is new | 0:45 | 4:15–5:00 |
| 4 | Priyadarshini | Cost and feasibility | 0:45 | 5:00–5:45 |
| 5 | Kishore (drives), Madhavi (speaks) | Live demo | 2:30 | 5:45–8:15 |
| 6 | — | Project video | 1:00 | 8:15–9:15 |
| 7 | Madhavi | Close | 0:30 | 9:15–9:45 |
| | | Spare for handovers | 0:15 | 9:45–10:00 |

**Before you start:** open the site in full screen on the **City** view, time set to **06:30** (Morning supply). Have the video ready in another tab. Turn the laptop volume up for the Listen step.

---

## 1. Madhavi: Problem and solution (2:45, about 345 words)

*Slides: Problem → Why listening everywhere fails → Three stages*

> Good afternoon, respected judges.
>
> Let me start with a question. How much of the treated drinking water in Chennai never reaches a home?
>
> The answer is about **30 to 40 percent**. That is called non-revenue water. It includes leaks, theft and meter errors, and a big part of it is **underground pipe leaks**.
>
> These leaks are invisible. Today they are usually found only when residents complain about low pressure or the road caves in. By then, a leak can run for **weeks**.
>
> Chennai has one more problem: **water does not flow all day**. Many areas get water in the morning and evening only. A sensor that listens all the time will be confused when the pipe is empty or filling.
>
> Our first idea was to put vibration sensors all along the pipe. But leak sound does not travel far. In published tests it carries about **99 metres in ductile iron, 38 metres in cast iron, and only 16 metres in plastic pipe**. To cover a **25-kilometre** main, we would need **125 to 800 sensors**. That is too many and too expensive.
>
> So LeakLens does not listen everywhere. It narrows the search in **three stages**.
>
> **Stage 1, flow meters.** We compare the water going into a section with the water coming out. If more goes in than comes out, water is being lost. This tells us *that* there is a leak, not *where*.
>
> **Stage 2, pressure loggers.** We place GPS-timed pressure loggers about every **1.5 kilometres**. When a pipe bursts, pressure drops. The two loggers on either side see the drop first, so we know which 1.5-kilometre section has the leak.
>
> **Stage 3, a portable listening kit.** Only now do we listen. The crew takes a small kit of sensors to that one section. The leak sound reaches the nearer sensor first, and the time difference gives us the exact spot.
>
> The dig spot is shown on a GPS map, and the engineer confirms it before digging.
>
> So we go from **"is water missing?"** to **"which section?"** to **"exactly where?"**
>
> Kishore will now explain how it works.

**Numbers to remember:** 30–40% (non-revenue water, includes theft and meter errors) · 99 / 38 / 16 m · 25 km · 125–800 sensors · 1.5 km · 3 stages.

---

## 2. Kishore: Architecture and the maths (1:30, about 205 words)

*Slides: Architecture → Formula*

> Thank you, Madhavi.
>
> Each sensor node is built on an **ESP32**, with a pressure sensor, a piezo vibration sensor, and a **GPS module** for timing. Nodes send data over **LoRa**.
>
> For Stage 1 we use the **existing bulk flow meters** at both ends of the main.
>
> For Stage 2, the pressure loggers sample **250 to 500 times a second**. On our demo route of **22.7 kilometres**, that is **17 loggers**.
>
> For Stage 3, the portable kit has **5 to 10 nodes**, clamped **50 to 200 metres apart**: closer on plastic pipe, wider on iron.
>
> To find the spot, **cross-correlation** (GCC-PHAT) tells us how much later the sound reached the second sensor. Then:
>
> **x = (L − c × Δt) ÷ 2**
>
> Here's an example from our demo. Two kit nodes are **61 metres** apart on a cast-iron pipe. Sound travels at **1,200 metres a second**. The sound reached the second node **18.8 milliseconds** later. So x = (61 − 1,200 × 0.0188) ÷ 2, which is about **19 metres** from the first node. You will see exactly this in our demo.
>
> The dashboard is a **web app** in HTML and JavaScript on **real OpenStreetMap streets**, and we plan **Python** for field signal processing.
>
> Sowmiya will explain what is new.

**The maths, worked out:**

| | Value |
|---|---|
| L (distance between nodes) | 61 m |
| c (sound speed, cast iron) | 1,200 m/s |
| Δt (time difference) | 18.8 ms = 0.0188 s |
| c × Δt | 22.6 m |
| x = (61 − 22.6) ÷ 2 | **≈ 19 m from the first node** |

*In the live demo, Δt changes slightly from run to run (about 18–20 ms) because the simulation varies the true sound speed by up to 5%. The answer stays about 19 m. If asked, that variation is the point: we measure c on site.*

---

## 3. Sowmiya: What is new (0:45, about 105 words)

*Slide: Key innovations*

> Thank you, Kishore.
>
> What makes LeakLens different? **We don't listen to all 25 kilometres.** We find the section first, then listen only there. That means about **20 fixed devices instead of hundreds**.
>
> Four things make it work:
>
> **One, supply-aware listening.** Loggers listen only after the pipe has been **full and steady for 30 minutes**, so filling surges are not false alarms.
>
> **Two, GPS timing.** Both sensors share the same clock, so the time difference is accurate.
>
> **Three, measured sound speed.** We calibrate it for each pipe material.
>
> **Four, evidence, not guesses.** Every alert shows the meter, pressure and sound evidence, and the engineer decides.

---

## 4. Priyadarshini: Cost and feasibility (0:45, about 100 words)

*Slide: Cost and plan*

> Thank you, Sowmiya.
>
> LeakLens uses **cheap, common parts**.
>
> Our **two-node prototype** costs about **₹15,000 to ₹25,000**.
>
> For a **25-kilometre main**, the 18 pressure loggers cost about **₹6 to 12 lakh installed**. With gateways and the portable kit, the total is about **₹7 to 13 lakh**, reusing the existing bulk meters. Sensors everywhere would cost **₹8 lakh to over ₹60 lakh**, and still leave gaps.
>
> Our plan has three steps. First, a **20 to 30-metre test pipe** with two nodes. Second, measure the real sound speed and location error. Third, a **pilot** on one section, with permission.
>
> Test, measure, then scale.

**Numbers to remember:** ₹15–25k prototype · ₹6–12 lakh loggers · ₹7–13 lakh total · ₹8–60+ lakh for sensors everywhere · 20–30 m test pipe · 2 nodes.

---

## 5. Live demo (2:30)

**Kishore drives the laptop. Madhavi speaks.** Click only what is written in the "Do" column. Use the **Guided demo** button: each **Next** sets up the step automatically.

| Time | Do | Say |
|---|---|---|
| 0:00–0:20 | Click **Guided demo** (step 1) | "This is the real route of the main, 22.7 km from Chembarambakkam to T. Nagar, on real roads. The dots are pressure loggers every 1.5 km." |
| 0:20–0:45 | **Next** (step 2: burst) | "A burst. Water goes missing between the two meters: Stage 1. The two loggers either side see the pressure drop milliseconds apart: Stage 2. Now we know the section." |
| 0:45–1:00 | **Next** (step 3: kit) | "The kit goes only to that stretch, not the whole main, and finds the spot to within about a metre." |
| 1:00–1:10 | **Next** (step 4: filling) | "While the main is filling, surges look like bursts, so the loggers wait. No false alarm." |
| 1:10–1:25 | **Next**, **Next** (step 6: zone, kit found it) | "The same three stages on real T. Nagar streets. A medium leak on North Usman Road, losing 5,642 litres an hour, found in minutes." |
| 1:25–1:55 | Click **Exit**, then the **How it was found** tab → **Line them up yourself** → **K2**, then slide until it says **Lined up** | "This is the leak sound itself. *(play)* When the two recordings line up, the delay is 18.8 milliseconds, so the leak is 19 metres from K2. Exactly the formula Kishore showed." |
| 1:55–2:10 | Close the dialog → click **Create work order** → **Crew phone** | "One click sends a job to the crew's phone: map link, valves to close and a safety check." |
| 2:10–2:30 | Click **Impact** | "Today a leak like this runs about three weeks and wastes about 2.8 million litres. With LeakLens: minutes, and a few hundred litres. Across 20 zones, our estimate pays back in about 14 months." |

**If you have time to spare** (only if you're ahead): on the Street zone map, open **Resident reports → Add 3 sample reports** and say "Residents' complaints are checked against the sensors."

**If the physical prototype works by Saturday,** add 20 seconds at the start: show the two nodes on the test pipe and say only what it actually does. Take the 20 seconds from the Impact step.

**If the Wi-Fi or laptop fails:** switch straight to the video and talk over it.

---

## 6. Project video (1:00)

**Madhavi:**
> To show the full idea, here is a one-minute video.

*Play the video. Nobody speaks over it.*

---

## 7. Madhavi: Close (0:30)

> To sum up: we don't listen to all 25 kilometres. We find where water is lost, narrow it to one section with pressure loggers, then bring a small kit to find the leak to within a few metres.
>
> **LeakLens: find the leak, not just the loss.**
>
> Thank you. We're happy to take your questions.

---

## Q&A (5 minutes): who answers what

| Topic | Answers |
|---|---|
| Problem, Chennai, users | Madhavi |
| Electronics, maths, software, demo | Kishore |
| What is new, why three stages | Sowmiya |
| Cost, plan, payback | Priyadarshini |

Keep each answer under 30 seconds. If you don't know, say "we haven't measured that yet; it's part of our test-pipe plan."

**Why not sensors everywhere?**
Leak sound carries only 16–99 m depending on the pipe. Covering 25 km would take 125–800 sensors. We use about 20 fixed devices and one portable kit.

**How do you cover 25 km?**
The two bulk meters watch the whole main as one block. 17–18 pressure loggers split it into 1.5 km sections. The kit pinpoints the leak inside one flagged section.

**How accurate is it?**
Our target is within a few metres. GPS timing is accurate to about 0.1 ms, which is only about 6 cm of error. At 1,200 m/s, even 1 ms of timing error is only 0.6 m. Most of the real error comes from not knowing the exact sound speed, so we measure it on site. We still have to prove this on the test pipe.

**Why GPS?**
Both sensors must record the same moment with the same clock. Without it, the time difference, and so the location, is wrong.

**What about alternate-day supply?**
Loggers listen only after the pipe has been full and steady for 30 minutes. Readings during filling and emptying are ignored. You saw that in the demo.

**What does it cost?**
Prototype ₹15–25k. For a 25 km main, about ₹7–13 lakh in total, reusing the existing bulk meters.

**Why does the calculator say 14 months but the slide says 1–4 years?**
The calculator's numbers are editable estimates for a 20-zone rollout. The 1–4 years is our range across different assumptions. Neither is a measured saving.

**Is the data real?**
The streets and map are real. The pipes, sensors and readings in the demo are simulated. Real readings come from the test pipe next.

**Can someone fake a sensor reading?**
Every packet is signed with a key unique to the device. Fake or replayed packets are rejected. The demo has a "Send fake packet" button that shows this.

**What about traffic noise?**
The kit listens at night, when streets are quiet. Cross-correlation looks for the *same* sound at both sensors, so random noise cancels out.

**What about theft?**
If water is missing but pressure is normal, it is not a burst. LeakLens flags a possible illegal tap instead. The demo has this scenario too.

**Have you proved the accuracy?**
Not yet. Our next step is a 20–30 m test pipe with leaks at known positions. We'll measure the difference between the real spot and our estimate.

---

## The three things judges should remember

1. **25 km, 3 stages, about 20 devices**, not hundreds of sensors.
2. **19 metres from K2:** the leak sound lined up live, with the formula.
3. **About 14 months payback** (estimate), and *"Find the leak, not just the loss."*

*All cost, coverage and accuracy figures are design estimates or targets until the test-pipe results are in. The 30–40% includes theft and meter errors, not only leaks. Check the latest CMWSSB figure before presenting.*
