# LeakLens: slide-by-slide presentation script

**Team Tux · Chennai Institute of Technology · FutureX 2026**
**Saturday 26 December, 4:05–4:20 PM, online** (10 minutes to present + 5 minutes Q&A, no extra time)

## The whole talk on one page

| Clock | On screen | Who speaks | Time |
|---|---|---|---|
| 0:00 | **Slide 1**: Title | Madhavi | 0:40 |
| 0:40 | **Slide 2**: The problem | Madhavi | 1:35 |
| 2:15 | **Slide 3**: Our solution | Sowmiya | 1:30 |
| 3:45 | **Slide 4**: System Architecture | Kishore | 0:35 |
| 4:20 | **Slide 5**: Hardware Setup | Kishore | 0:25 |
| 4:45 | **Slide 6**: Feasibility | Priyadarshini | 0:30 |
| 5:15 | **Slide 7**: Impact | Priyadarshini | 0:40 |
| 5:55 | **Slide 8**: Working Prototype | Kishore | 0:10 |
| 6:05 | **Live demo**: LeakLens | Kishore | 1:50 |
| 7:55 | **Video**: 75 seconds | Nobody (Madhavi introduces it) | 1:15 |
| 9:10 | **Last picture of the video** | Madhavi | 0:30 |
| 9:40 | Spare, for the introduction and changing tabs | | 0:20 |
| 10:00 | **Slide 10**: Thank you, during the **Q&A** | Everyone | 5:00 |

Slide 9 (References) is only for questions.

**Kishore shares his screen the whole time and changes every slide.** Each part below ends with a **cue line**. When Kishore hears it, he clicks. Nobody needs to say "next slide please".

---

## Slide 1: Title (0:00–0:40)

**Speaker:** Madhavi
**On screen:** the dark street with the cracked pipe under it.
**How to speak:** slow and warm, like telling a story. Do not rush the start.

> Good afternoon, respected judges. We are Team Tux.
>
> Let me start with a question. How much of the drinking water that Chennai treats never earns anything?

*Pause for two seconds. Let them think. Do not answer it yet.*

> Look at this picture. Above, a normal street. Below, a cracked pipe. In this city, families wait for a water lorry. And under the same street, clean, treated water is soaking into the soil.
>
> The hardest part is that **nobody can see it**.

**Cue for Kishore:** "nobody can see it" → **slide 2**

---

## Slide 2: The problem (0:40–2:15)

**Speaker:** Madhavi
**On screen:** three boxes, left to right: leaks nobody can see, sensors everywhere won't work, water does not flow all day. The question is at the bottom.
**How to speak:** one box at a time. Kishore moves the mouse to the box she is talking about.

*Left box, red.*

> So, the answer to my question: about **30 to 40 percent**. This is called non-revenue water. It includes theft and meter errors, but a big part of it is water leaking from pipes **under our roads**.
>
> Today, a leak is usually found when residents complain about low pressure, or when the road caves in. By then it may have been running for **weeks**.
>
> The people affected are families with **low pressure**, and streets where **dirty water can enter a cracked pipe**.

*Middle box, purple.*

> So why not just put sensors on the pipes and listen? That was our first idea too.
>
> But the sound does not travel far. In reported tests, it carries about **99 metres in ductile iron, 38 metres in cast iron, and only 16 metres in plastic pipe**.
>
> So for one **25-kilometre** water main, we would need somewhere between **125 and 800 sensors**. That is too many to buy, and too many to maintain.

*Right box, orange.*

> And Chennai has one more problem. In many areas, water does not flow all day. Every time the pipes fill, the pressure swings, and a simple sensor will think it has found a leak.

*Now the blue line at the bottom. Say this slowly. It is the turning point of the talk.*

> So the real question is not "how do we listen everywhere?" It is **"how do we know where to listen?"**
>
> That is the question LeakLens answers. **Sowmiya will show you how.**

**Cue for Kishore:** "Sowmiya will show you how" → **slide 3**

---

## Slide 3: Our solution (2:15–3:45)

**Speaker:** Sowmiya
**On screen:** the three stages at the top, the key innovations at the bottom.
**How to speak:** clear and confident. Stop briefly after each number: first, second, third.

> Thank you, Madhavi.
>
> LeakLens does not listen everywhere. It narrows the search with **three questions**.

*The judges look at the top row: Flow Meters, Pressure Loggers, Portable Kit.*

> **First: is water missing?** Flow meters compare the water going in with the water coming out. If the gap is too big, there is a leak somewhere.
>
> **Second: which section?** Pressure loggers sit about every **1.5 kilometres**. When a pipe bursts, the loggers on either side feel the pressure drop first. Now 25 kilometres has become 1.5.
>
> **Third: exactly where?** Only now do we listen. The crew takes a small portable kit to that one section, and it finds the spot.

*Pause. Now move to the bottom of the slide: Key Innovations.*

> So what is new here?
>
> **One: fewer devices.** About **20 fixed devices** for 25 kilometres, instead of hundreds.
>
> **Two: it understands Chennai's water supply.** The loggers wait until the pipe has been **full and steady for 30 minutes**, so a filling pipe does not cause a false alarm.
>
> **Three: GPS timing.** Every sensor shares the same clock, so we can compare them accurately.
>
> **Four: it shows its evidence.** Every alert shows the flow, pressure and sound behind it, and the engineer makes the final decision.
>
> Kishore designed and built the software prototype. **He will show you how it works.**

**Cue for Kishore:** "He will show you how it works" → **slide 4**
**If you are late:** skip points three and four.

---

## Slide 4: System Architecture (3:45–4:20)

**Speaker:** Kishore
**On screen:** the full system. Do not read the boxes. Move the mouse only to box **5**, where the formula is.
**How to speak:** steady. Slow down for the formula.

> Thank you, Sowmiya.
>
> This is the whole system. Sensors on the left, checks in the middle, and a dig spot and work order on the right.

*Move the mouse to box 5: "Stage 3: Portable Kit".*

> The key is this formula. The leak sound reaches the nearer sensor first, so we measure the **delay**.
>
> In our simulation, two sensors are **61 metres** apart, and sound travels at **1,200 metres a second**. The delay is about **20 milliseconds**. That puts the leak about **19 metres** from the first sensor.

**Then click to slide 5 yourself.**

---

## Slide 5: Hardware Setup (4:20–4:45)

**Speaker:** Kishore
**On screen:** the planned test setup on the left, one node on the right.
**How to speak:** honest and simple. Say "planned" clearly.

> This is our **planned** test setup. Two nodes sit on a pipe, with a valve between them as the leak.
>
> Inside each node is an **ESP32**, with a pressure sensor, a vibration sensor, and **GPS** to keep both clocks together. Readings go to the dashboard by radio.
>
> **Priyadarshini will tell you if this is practical.**

**Then click to slide 6.**

---

## Slide 6: Feasibility and Viability (4:45–5:15)

**Speaker:** Priyadarshini
**On screen:** challenges and strategies on the left, the roadmap on the right.
**How to speak:** calm and sure. Do not read all six challenges.

> Thank you, Kishore.
>
> Can this really be done? We believe so. It uses low-cost parts and valve chambers that already exist.
>
> We have planned for the hard parts: traffic noise, weak sound in plastic pipes, and pipes that are not always full.
>
> Our first step is a **20 to 30-metre test pipe**, for about **15,000 to 25,000 rupees**. Then, with permission, **one small pilot**.

**Cue for Kishore:** "one small pilot" → **slide 7**

---

## Slide 7: Impact and Benefits (5:15–5:55)

**Speaker:** Priyadarshini
**On screen:** the chart on the left, "Low cost" on the right.
**How to speak:** let the big number land, then pause.

> Look at this chart. One leak of just **20 litres a minute**, unnoticed for a year, wastes about **105 lakh litres**.

*Pause for one second.*

> For one 25-kilometre main, we estimate **7 to 13 lakh rupees**, using the bulk meters already there.
>
> Across **20 street zones**, we estimate it pays for itself in about **14 months**.
>
> These are estimates, and the pilot will test them.
>
> This supports four Sustainable Development Goals, mainly **Goal 6, clean water**, and **Goal 11, sustainable cities**. **Now, let us see LeakLens working.**

**Cue for Kishore:** "let us see LeakLens working" → **slide 8**
**Do not mix these up:** ₹7–13 lakh is for **one main**. 14 months is for **20 street zones**, which cost about ₹64 lakh.

---

## Slide 8: Working Prototype (5:55–6:05)

**Speaker:** Kishore
**On screen:** two dashboard pictures and four results. This slide is only a bridge, so keep it short.

> This is our working software. The streets are real; the pipes and readings are simulated. Let me show you live.

**Then change to tab 2 (LeakLens) and check that it is being shared with sound.**

---

## Live demo: LeakLens (6:05–7:55)

**Speaker:** Kishore, clicking and speaking
**How to speak:** in your own words; you built it. Move the mouse slowly, and wait one second after each click, because the judges see it slightly late.

| Clock | Click | Say |
|---|---|---|
| 6:05 | **Guided demo** | "This is a 22.7-kilometre main from Chembarambakkam to T. Nagar, with 17 pressure loggers." |
| 6:17 | **Next** | "Here is a burst. The meters show water missing. The loggers on both sides feel the drop, so we know the section." |
| 6:35 | **Next** | "The kit goes only to that section, and finds the spot to within about a metre." |
| 6:47 | **Next** three times, quickly | "Now the same three steps on the streets of T. Nagar. This leak loses more than 5,600 litres an hour. Dig about 80 metres from this corner." |
| 7:05 | **Exit** → **Line them up yourself** → **K2** → slide, or **Show the answer** | "This is the leak sound. I slide the second recording until they match. Lined up: about 19 metres, the same answer as the formula." |
| 7:33 | **Close** → **Create work order** → **Open on crew phone** | "One click, and the crew has the spot, the valves to close and the safety steps." |
| 7:45 | **Impact** | "Found after three weeks, this leak wastes 2.8 million litres. Here, about half an hour, and under 3,000 litres." |

- **After you press K2, stay quiet for two seconds** so the judges can hear the leak.
- **The number changes a little each time.** It is usually 19 metres, but it can show 18. Say "about", or read it from the screen.
- **Slider fiddly?** Click **Show the answer**.
- **Running late?** Skip the work order.
- **Site not working?** Stay on slide 8 and read the four results: 6 out of 6 bursts in the right section, about 1 metre error on the main, under 1 metre in T. Nagar, and no false alarms. Say they are simulated. Then go to the video.

**Cue for Madhavi:** she starts when Kishore says "under 3,000 litres".

---

## Video (7:55–9:10)

**Madhavi introduces it while Kishore changes to tab 3:**

> We haven't built the hardware yet, so this 75-second video shows **how it will work**, through one leak in **T. Nagar, Chennai**.

1. Kishore changes to **tab 3** and checks the **sound is shared**.
2. He presses **Space** to play, then **F** for full screen.
3. **Everyone mutes their mic.** Nobody speaks over the video.
4. At the end, **leave it as it is**. The last picture shows LeakLens, the tagline and the team.

---

## Closing: last picture of the video (9:10–9:40)

**Speaker:** Madhavi. Unmute about five seconds before the video ends.
**How to speak:** slow and strong. Smile on the last line.

> So, to sum up.
>
> We do not listen to all 25 kilometres. We find **where water is missing**, narrow it down to **one section**, and then bring a small kit to find **the exact spot**.
>
> One small pit, instead of a whole road.

*Pause.*

> **LeakLens. Find the leak, not just the loss.**
>
> Thank you. We are happy to take your questions.

**Cue for Kishore:** "Thank you" → change to **tab 1**, press **End** to jump to **slide 10**, and check it is being shared.

---

## Q&A (10:00–15:00)

**Slide 10 (Thank you)** stays up. It shows each person's name and topic, so the judges know who to ask. Kishore shows another slide only if it helps, then goes back to slide 10: **2** for the problem, **3** for the three stages, **4** for the formula, **5** for hardware, **6** for the plan, **7** for cost, **9** for research papers.

**Madhavi** takes each question and passes it on by name: "Kishore, would you like to take that?" Keep answers under 30 seconds.

| Topic | Who answers |
|---|---|
| The problem, Chennai, residents | Madhavi |
| Why three stages, what is new, supply timings | Sowmiya |
| Sensors, maths, accuracy, software, security | Kishore |
| Cost, payback, test plan | Priyadarshini |

If you don't know, say: "We haven't measured that yet. It is part of our test-pipe plan."

### Sowmiya

**Why not put sensors everywhere?**
Leak sound carries only about 16 to 99 metres, depending on the pipe. For 25 km that means 125 to 800 sensors. We use about 20 fixed devices and one portable kit.

**What about areas with water only on alternate days?**
The loggers wait until the pipe has been full and steady for 30 minutes. They ignore the surges while it fills and empties.

**What about theft?**
If water is missing but the pressure is normal, LeakLens flags a possible illegal tap instead of a leak.

### Kishore

**Have you built the hardware?**
Not yet. The slide shows the planned test setup, and the software runs on simulated readings. The two-node test pipe is our next step, at about ₹15,000 to 25,000.

**Is the data real?**
The streets are real, from OpenStreetMap. The pipes, sensors and readings are simulated. The test pipe will give us the first real readings.

**How accurate is it?**
Our target is within a few metres. The simulation gets to about 1 metre, but we still have to prove it on a test pipe.

**Why do you need GPS?**
Both sensors need the same clock. At 1,200 m/s, a timing error of 1 millisecond moves the answer by 0.6 metres.

**What is the biggest source of error?**
The sound speed, because it depends on the pipe. So we measure it on site instead of assuming it.

**What about traffic noise?**
We listen at night when we can. We also look for the same sound at both sensors, and random noise does not match.

**What is the software?**
The dashboard is HTML and JavaScript with a small Node server. We plan to use Python to process real field recordings.

**Can someone fake a reading?**
Each device signs its data with its own key, so fake or repeated messages are rejected. The demo has a "Send fake packet" button that shows it.

### Priyadarshini

**What is in the ₹7–13 lakh?**
18 pressure loggers, installed, at ₹6 to 12 lakh, plus the gateways and one portable kit. It assumes we can use the existing bulk meters.

**Sensors everywhere could start at ₹8 lakh. Is yours really cheaper?**
₹8 lakh is the best case, with the fewest sensors on the best pipe. With plastic pipe it goes over ₹60 lakh, and there are still gaps. Ours does not grow like that.

**Where does 14 months come from?**
From our calculator, for 20 zones: 8 leaks per zone a year, 2,500 litres an hour each, found after 21 days today, and water at ₹30 per 1,000 litres. Every number can be changed on screen.

**What if those numbers are wrong?**
Payback changes a lot. With only 2 leaks per zone a year, it takes about 5 and a half years. That is why we want a pilot first.

---

## Online setup (for Kishore and the backup person)

### Three browser tabs, in this order

| Tab | What to open | Used for |
|---|---|---|
| 1 | `Leaklens.pdf` (the slides), fit to page | 0:00–6:05, then slide 10 for the Q&A |
| 2 | LeakLens, on the **City** view, freshly reloaded | 6:05–7:55 |
| 3 | `video/LeakLens-solution-75s.mp4`, paused at the start | 7:55–9:40 |

### Sharing with sound

The judges cannot hear the leak sound or the video unless you share audio.

- **Google Meet:** share a **browser tab** and turn on **Also share tab audio**. When you move to another tab, click **Share this tab instead** at the top. Check that the sound is still shared after each change.
- **Zoom:** tick **Share sound** before you start sharing.
- **Teams:** turn on **Include sound** before you start sharing.

The wording can differ a little between versions, and sound sharing does not work on every computer. Test it on the laptop you will use.

### If something goes wrong

| Problem | What to do |
|---|---|
| Kishore's connection drops | The backup person shares the same three tabs. Backup person: ____________ |
| The video freezes or has no sound | Stop after 10 seconds. Madhavi says: "The video shows the same three steps you just saw live." Go back to slide 1 and close. |
| The leak sound is not heard | Keep going. The two pictures lining up still show it. |
| A speaker drops out | The next speaker carries on. Everyone keeps this script open. |

The backup person can open LeakLens at **https://leaklens-lac.vercel.app**. The demo steps above work there. Do not click **Send fake packet** on that site unless its secret key has been set in Vercel.

### Before the call

- Do one practice call, with someone listening on **another device**: leak sound, video, and can they read slide 4?
- Send the video link to the organisers, if they accept one.
- Restart the laptop, plug in the charger, and use a cable or sit near the Wi-Fi.
- Turn off notifications. Close every other tab.
- Use earphones with a mic, and mute yourself when you are not speaking.
- Join by **3:45 PM**. Late or absent teams are disqualified, and all four of us must be there.

### Speaking tips for everyone

- Look at the camera, not at your own picture.
- Speak a little slower than normal. Calls make fast speech hard to follow.
- Learn your first and last lines by heart. Say the rest in your own words, but keep the numbers exact.
- If you make a mistake, carry on. Nobody else has the script.

---

## The three things judges should remember

1. **Three questions:** is water missing, which section, exactly where?
2. **About 19 metres:** the formula, the demo and the video all agree.
3. **"Find the leak, not just the loss."**

*Cost, coverage and accuracy figures are estimates or targets until the test pipe is done. Check the latest Metrowater water-loss figure before presenting.*
