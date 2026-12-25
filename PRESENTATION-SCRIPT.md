# LeakLens: 10-minute presentation script

**Team Tux · Chennai Institute of Technology · FutureX 2026**
**Slot: Saturday 26 December, 4:05–4:20 PM, online** (10 min presentation + 5 min Q&A, no extra time)

| Clock | Who | Part | Time |
|---|---|---|---|
| 0:00–2:15 | **Madhavi** | The problem | 2:15 |
| 2:15–3:45 | **Sowmiya** | The solution and what is new | 1:30 |
| 3:45–4:45 | **Kishore** | How it is built, and the maths | 1:00 |
| 4:45–6:45 | **Kishore** | Live demo | 2:00 |
| 6:45–7:45 | **Priyadarshini** | Cost and feasibility (Impact screen) | 1:00 |
| 7:45–9:15 | Video | Introduced by Madhavi | 1:30 |
| 9:15–9:45 | **Madhavi** | Close | 0:30 |
| 9:45–10:00 | | Spare: the video introduction and changing tabs | 0:15 |

Word counts assume about 140 words a minute. Practise with a timer.

## Online setup

**Kishore shares his screen for the whole talk.** Nobody else shares unless his connection drops.

### Three browser tabs, in this order

| Tab | What to open | Used for |
|---|---|---|
| 1 | `Leaklens.pdf` (the slides), fit to page | 0:00–4:45 |
| 2 | LeakLens, on the **City** view, freshly reloaded | 4:45–7:45 |
| 3 | `video/LeakLens-explainer-90s.mp4`, paused at the start | 7:45 to the end |

### Sharing with sound

The judges cannot hear the leak sound or the video unless you share audio.

- **Google Meet:** share a **browser tab** and turn on **Also share tab audio**. When you move to another tab, click **Share this tab instead** at the top. Check that the sound is still shared after each change.
- **Zoom:** tick **Share sound** before you start sharing.
- **Teams:** turn on **Include sound** before you start sharing.

The wording can differ a little between versions, and sound sharing does not work on every computer. Test it on the laptop you will use.

### If something goes wrong

| Problem | What to do |
|---|---|
| Kishore's connection drops | The backup person shares the same three tabs. Choose this person today: ____________ |
| The video freezes or has no sound | Stop after 10 seconds. Madhavi says: "The video shows the same three steps you just saw live." Go to the close. |
| The leak sound is not heard | Keep going. The two pictures lining up still show it. |
| A speaker drops out | The next speaker carries on. Everyone keeps this script open. |

LeakLens runs on Kishore's laptop, so the backup person needs their own copy running, or a public link to it.

### 30 minutes before

- Do one practice call, with someone listening on **another device**: leak sound, video, and can they read slide 3?
- Send the video link to the organisers, if they accept one.
- Restart the laptop, plug in the charger, and use a cable or sit near the Wi-Fi.
- Turn off notifications. Close every other tab.
- Use earphones with a mic, and mute yourself when you are not speaking.
- Join by **3:55 PM**.

---

## 1. Madhavi: The problem (2:15)

*Slide 1 (the cracked pipe under the street) stays up for this whole part.*

> Good afternoon, respected judges. We are Team Tux.
>
> Let me start with a question. How much of the drinking water that Chennai treats never earns anything?
>
> The answer is about **30 to 40 percent**. This is called non-revenue water. It includes theft and meter errors, but a big part of it is water leaking from pipes **under our roads**.
>
> Think about what that means. In this city, families wait for a water lorry. And under the same street, clean, treated water is soaking into the soil.
>
> The hardest part is that **nobody can see it**. Today, a leak is usually found when residents complain about low pressure, or when the road caves in. By then it may have been running for **weeks**.
>
> So why not just put sensors on the pipes and listen? A leak does make a sound. That was our first idea too.
>
> But the sound does not travel far. In reported tests, it carries about **99 metres in ductile iron, 38 metres in cast iron, and only 16 metres in plastic pipe**.
>
> So to listen to one **25-kilometre** water main, we would need somewhere between **125 and 800 sensors**. That is too many to buy, and too many to maintain.
>
> And Chennai has one more problem. In many areas, water does not flow all day. The pipes fill and empty, again and again. Every time they fill, the pressure jumps, and a simple sensor will think it has found a leak.
>
> So the real question is not "how do we listen everywhere?" It is **"how do we know where to listen?"**
>
> That is the question LeakLens answers. Sowmiya will show you how.

**Remember:** 30–40% (includes theft and meter errors) · 99 / 38 / 16 m · 25 km · 125–800 sensors

---

## 2. Sowmiya: The solution and what is new (1:30)

*Slide 2. The three stages are at the top, the innovations at the bottom.*

> Thank you, Madhavi.
>
> LeakLens does not listen everywhere. It narrows the search with **three questions**.
>
> **First: is water missing?** Flow meters compare the water going in with the water coming out. If the gap is too big, there is a leak somewhere.
>
> **Second: which section?** Pressure loggers sit about every **1.5 kilometres**. When a pipe bursts, the loggers on either side feel the pressure drop first. Now 25 kilometres has become 1.5.
>
> **Third: exactly where?** Only now do we listen. The crew takes a small portable kit to that one section, and it finds the spot.
>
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
> Kishore designed and built the software prototype. He will show you how it works.

**Remember:** 3 questions · 1.5 km · about 20 devices · 30 minutes full and steady

**If you are running late:** skip points three and four.

---

## 3. Kishore: How it is built, and the maths (1:00)

*Slide 4 (Hardware Setup) for the first part. Go back to slide 3 for the formula, which is in the Stage 3 box.*

> Thank you, Sowmiya.
>
> This is our **planned test setup**: two nodes on a pipe, with a valve between them as the leak. Each node has an **ESP32**, a pressure sensor, a vibration sensor and **GPS** for timing.
>
> Now, how do we find the exact spot? The leak sound reaches the nearer sensor first. We measure the delay and use one formula:
>
> **d equals L minus v times delta t, divided by 2.**
>
> Here is a real example from our simulation. Two sensors are **61 metres** apart. Sound travels at **1,200 metres a second** in this pipe. The delay is about **19 milliseconds**.
>
> That puts the leak **19 metres** from the first sensor.
>
> Let me show you. The streets are real. The pipes and readings are simulated.

| | Value |
|---|---|
| L, distance between the sensors | 61 m |
| v, sound speed in cast iron | 1,200 m/s |
| Δt, delay | about 19 ms = 0.019 s |
| v × Δt | 22.8 m |
| d = (61 − 22.8) ÷ 2 | **19.1 m from the first sensor** |

The delay on screen is usually between 18 and 20 ms, because the simulation varies the true sound speed a little each time. The answer stays at about 19 m. The video shows 20 ms.

---

## 4. Kishore: Live demo (2:00)

*Change to tab 2 (LeakLens) and check it is being shared, with sound.*

Kishore clicks and speaks. Say it in your own words; you built it. Move the mouse slowly and pause for a second after each click, because the judges see it slightly late.

| Time | Click | Say |
|---|---|---|
| 0:00–0:15 | **Guided demo** | "This is a 22.7-kilometre main from Chembarambakkam to T. Nagar, with 17 pressure loggers." |
| 0:15–0:35 | **Next** | "Here is a burst. The meters show water missing. The loggers on both sides feel the drop, so we know the section: L9 to L10." |
| 0:35–0:50 | **Next** | "The kit goes only to that section, and finds the spot to within about a metre." |
| 0:50–1:10 | **Next** three times, quickly | "Now the same three steps on the streets of T. Nagar. A leak on North Usman Road, losing more than 5,600 litres an hour. Dig 80 metres from this corner." |
| 1:10–1:40 | **Exit** → **Line them up yourself** → **K2** to play the sound → slide, or **Show the answer** | "This is the leak sound at the first sensor. I slide the second recording until they match. Lined up: 19 metres, the same answer as the formula." |
| 1:40–1:55 | **Close** → **Create work order** → **Open on crew phone** | "One click, and the crew has the spot, the valves to close and the safety steps." |
| 1:55–2:00 | **Impact** | "Priyadarshini will tell you what this costs." |

- **Three quick Nexts:** this skips the "main is filling" step, which Sowmiya has already explained, and the T. Nagar step before the kit arrives.
- **If the slider is fiddly,** click **Show the answer**. Do not spend time on it.
- **If you are running late,** skip the work order. The leak must still be located before Impact, so do not skip T. Nagar.
- **If the site fails,** show slide 7 (Working Prototype and Results), then go to Priyadarshini and the video.

---

## 5. Priyadarshini: Cost and feasibility (1:00)

*The Impact screen is already open. Kishore moves the mouse; Priyadarshini speaks.*

*Start with the comparison at the top.*

> Thank you, Kishore.
>
> Look at this same leak. If it takes **three weeks** to find, we lose about **2.8 million litres**. In our simulation, LeakLens finds it in about **half an hour**, and loses under **3,000 litres**.
>
> Now the cost. A two-node prototype is about **15,000 to 25,000 rupees**. For a 25-kilometre main, we estimate **7 to 13 lakh rupees**, using the bulk meters that Metrowater already has.

*Kishore scrolls down to "Does it pay for itself?" when he hears "For a bigger rollout".*

> For a bigger rollout, across **20 street zones**, our estimate is about **64 lakh**, and it pays for itself in about **14 months**.
>
> These are estimates, so our next step is to test them. First, a **20 to 30-metre test pipe** with leaks at known points. Then a **pilot** on one real section, with permission.
>
> We test, we measure, and then we grow.

**Remember:** 3 weeks vs about half an hour · 2.8 million vs under 3,000 litres · ₹15–25k prototype · ₹7–13 lakh for one 25 km main · ₹64 lakh for 20 zones · 14 months

**Do not mix these up:** ₹7–13 lakh is for **one main**. ₹64 lakh and 14 months are for **20 street zones**.

---

## 6. Video (1:30)

**Madhavi introduces it (about 6 seconds):**

> Let us show you the whole idea in 90 seconds, through one leak in **T. Nagar, Chennai**.

Say "Chennai" clearly: the video starts with "In this city…" and does not name it at first.

*While she speaks, Kishore changes to tab 3 and checks the sound is shared. Then he presses play. **Everyone mutes their mic** until it ends.*

---

## 7. Madhavi: Close (0:30)

*Leave the video's last picture on screen. It shows LeakLens, the tagline and the team, so there is no need to change tab.*

> So, to sum up.
>
> We do not listen to all 25 kilometres. We find **where water is missing**, narrow it down to **one section**, and then bring a small kit to find **the exact spot**.
>
> One small pit, instead of a whole road.
>
> **LeakLens. Find the leak, not just the loss.**
>
> Thank you. We are happy to take your questions.

---

## Q&A (5 minutes)

Keep sharing the slides, so Kishore can show one if it helps: slide 4 for hardware, slide 5 for feasibility, slide 6 for impact.

**Madhavi** takes each question and passes it on by name, so two people do not start at once: "Kishore, would you like to take that?" Keep answers under 30 seconds.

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

## The three things judges should remember

1. **Three questions:** is water missing, which section, exactly where?
2. **19 metres:** the formula, the demo and the video all give the same answer.
3. **"Find the leak, not just the loss."**

*Cost, coverage and accuracy figures are estimates or targets until the test pipe is done. Check the latest Metrowater water-loss figure before presenting.*
