# LeakLens: judge Q&A guide

**Team Tux · FutureX 2026 · Q&A is 5 minutes, right after the 10-minute talk**

## How to handle the Q&A

- **Madhavi** takes each question and passes it on by name: "Kishore, would you like to take that?"
- **Answer first, then one reason.** Keep it under 30 seconds. Then stop.
- **One person answers.** Nobody adds to it unless asked by name.
- **Don't argue and don't guess.** If you don't know, say: "We haven't measured that yet. It is part of our test-pipe plan."
- Questions marked ★ are the ones we think are most likely. Learn those first.

| If the question is about | Who answers | Slide to show |
|---|---|---|
| The problem, Chennai, residents, impact on people | Madhavi | 2 |
| The three stages, what is new, other methods | Sowmiya | 3 |
| Sensors, maths, accuracy, software, security | Kishore | 4, 5 or 8 |
| Cost, payback, plan, permissions, SDGs | Priyadarshini | 6 or 7 |

### Numbers everyone must know

| Number | What it means |
|---|---|
| **30–40%** | Chennai's treated water that earns nothing (estimate; includes theft and meter errors) |
| **99 / 38 / 16 m** | How far leak sound travels in ductile iron / cast iron / plastic |
| **125–800** | Sensors needed to listen along a whole 25 km main (our estimate) |
| **About 20** | Fixed devices LeakLens needs for the same main |
| **1.5 km** | Distance between pressure loggers |
| **About 19 m** | Leak distance in the formula, the demo and the video |
| **₹7–13 lakh** | Cost for one 25 km main (estimate) |
| **₹15,000–25,000** | Cost of our first test pipe (estimate) |

**Always say "simulated" for results and "estimated" for costs.** We have not tested on a real pipe.

## Madhavi: the problem and the people

**★ Why did you choose this problem?**
Chennai is short of water, yet about 30 to 40 percent of its treated water earns nothing, and leaks are a big part of that. Finding leaks sooner gives the city more water without building a new source.

**★ Who is affected?**
Families with low pressure or no water, especially at the end of the line. Also streets where dirty water can enter a cracked pipe, and the water board, which pays to treat water that never arrives.

**★ How are leaks found today?**
Mostly from complaints, or when water or a cave-in appears on the road. Crews then walk the street with listening sticks. It is slow, and the leak may already have run for weeks.

**Where does the 30 to 40 percent come from?**
It is a commonly reported estimate for Chennai, and the World Bank puts it at about 40 percent. It is called non-revenue water, so it includes theft and meter errors, not only leaks. No checked figure for each zone is published.

**How much of that is only leakage?**
We don't have an exact split, because it is not published for Chennai. That is one reason Stage 1 matters: it measures what is missing in each section.

**Is this only a Chennai problem?**
No. Indian cities lose about 38 percent on average. We designed for Chennai first because its supply timings make leak detection harder.

**How can a leak make water unsafe?**
When pressure drops, dirty water outside the pipe can be pulled in through the same crack. LeakLens shows a contamination warning when pressure falls low.

**How do residents benefit?**
Leaks are found sooner, so there is steadier pressure and a lower risk of dirty water. The crew digs one small pit instead of opening up the road.

**Can residents take part?**
Yes. The prototype lets residents report a problem, and those reports sit beside the sensor alerts. The sensors still do the main work.

**Did you speak to the water board or to residents?**
Not formally yet. We used public reports, research papers and news. Speaking to Metrowater is the permissions step in our plan.

## Sowmiya: the solution and what is new

**★ What is new here? Leak detectors already exist.**
The sound method is proven, and we don't claim to have invented it. What is new is how we narrow the search: meters, then pressure loggers, then the kit only where it is needed. It is also built for water that does not flow all day.

**★ Why not put sensors everywhere?**
Leak sound travels only 16 to 99 metres, depending on the pipe. A 25-kilometre main would need 125 to 800 sensors. We use about 20 fixed devices and one portable kit.

**★ What about areas with water only on alternate days?**
The loggers wait until the pipe has been full and steady for 30 minutes. That way they ignore the pressure swings while the pipe fills. When it is empty, nothing is judged.

**What are the three stages, in one line?**
Flow meters tell us water is missing, pressure loggers tell us which section, and the portable kit tells us exactly where to dig.

**What about small, slow leaks?**
They don't cause a sudden pressure drop. So the meters must show water missing for three days in a row before we raise an alert. Then the crew checks that line with the kit.

**Is there a leak you cannot find?**
Yes. If the leak is smaller than the meters' own error, about 1 to 2 percent of the flow, we show it as "too small to see". We prefer to be honest about that.

**What about water theft?**
If water is missing but the pressure is normal, LeakLens flags a possible illegal tap. This needs working home meters, so today it suits only metered zones.

**How are you different from the leak correlators sold today?**
Those are good tools, but they are expensive and the crew must already know where to use them. We tell the crew where to go first. LeakLens can work alongside them.

**What if one stage is wrong?**
One reading alone does not send a crew to dig. The stages have to agree, the alert shows its evidence, and an engineer makes the final decision.

**What happens after a leak is found?**
The engineer creates a work order. The crew gets the spot on their phone, the valves to close and the safety steps. After the repair, the readings are checked again.

**Does it work on plastic pipes?**
Partly. Plastic carries sound poorly, so the kit's sensors must sit much closer, about 25 to 30 metres apart, and we would use hydrophones. Stages 1 and 2 don't depend on sound.

## Kishore: hardware, maths and software

**★ Have you built the hardware?**
Not yet. The software prototype works, on simulated readings. The first hardware step is two sensor nodes on a 20 to 30-metre test pipe, for about ₹15,000 to 25,000.

**★ Is the data real?**
The streets are real, from OpenStreetMap. The pipes, sensors and readings are simulated. The calculations are real: the software works out the leak spot from the simulated signals.

**★ How accurate is it?**
In simulation, within about 1 metre on the main. Our real-world target is within a few metres, and the test pipe will tell us the truth.

**★ How does the formula work?**
d = (L − v × Δt) ÷ 2. The sound reaches the nearer sensor first. With sensors 61 metres apart, sound at 1,200 metres a second and a delay of 20 milliseconds, the leak is about 19 metres from the first sensor.

**How do you measure the delay?**
We slide one recording over the other until they match best. That is called cross-correlation. How far we had to slide it is the delay.

**Why do you need GPS?**
Both sensors must share the same clock. At 1,200 metres a second, an error of 1 millisecond moves the answer by 0.6 metres.

**GPS does not work underground. What then?**
Correct, so the antenna goes outside the chamber, in the cover slot or on a pole. The kit is used by a crew at street level, so it is easier there.

**What is the biggest source of error?**
The speed of sound, because it changes with the pipe's material. We measure it on site instead of assuming it.

**What about traffic noise?**
We listen in quiet hours when we can. We also look for the same sound at both sensors, and random noise does not match.

**Why ESP32 and LoRa?**
ESP32 is cheap, easy to get and strong enough to record and timestamp signals. LoRa sends small messages over a long distance on low power. From deep chambers it can be weak, so 4G is the backup.

**How long will the battery last?**
We haven't measured it yet. To save power, the loggers sleep when there is no supply and send small messages, not raw recordings. The kit runs only when it is used.

**What if a device fails, floods or is stolen?**
Boxes are planned to be waterproof, IP68. The dashboard shows each device's battery, signal and last report, so a silent one is noticed.

**Can someone fake a reading?**
Each device signs its data with its own key, using HMAC-SHA256, and numbers every packet. Made-up, stolen-key and repeated packets are rejected.

**What did you use to build the software?**
Plain HTML, CSS and JavaScript with a small Node.js server. There are no frameworks. Python is planned for real field recordings.

**Does it use AI?**
Not today. It uses signal processing, so every alert can be explained. Once we have real recordings, machine learning could help separate leak sound from other noise.

**Did you use AI tools to build it?**
Yes, we used AI tools to help with coding and documents. The idea and the design decisions are ours, and we can explain how each part works.

**Can it cover the whole city?**
It is designed to grow zone by zone, since each zone works by itself. We have shown one main and one street zone in simulation, not a whole city.

## Priyadarshini: cost, plan and impact

**★ What does it cost?**
About ₹7 to 13 lakh for one 25-kilometre main. That is 18 installed pressure loggers at ₹6 to 12 lakh, plus the gateways and one portable kit. It assumes we can use the existing bulk meters. It is an estimate.

**★ Is this practical?**
We believe so. The parts are easy to buy, and the devices fit valve chambers that already exist. We start with a small test pipe, then one pilot zone, before anything bigger.

**★ How does it support the SDGs?**
Mainly Goal 6, clean water, because less is lost, and Goal 11, sustainable cities, because repairs are smaller and planned. It also supports Goal 9, infrastructure, and Goal 12, responsible use.

**When does it pay for itself?**
About 14 months, across 20 street zones costing about ₹64 lakh. That is from our calculator, using estimates that the pilot must check.

**What did you assume for the 14 months?**
Eight leaks per zone a year, 2,500 litres an hour each, found after 21 days today, and water at ₹30 per 1,000 litres. Every number can be changed on screen.

**What if those numbers are wrong?**
Payback changes a lot. With only 2 leaks per zone a year, it takes about five and a half years. That is why we want a pilot first.

**Sensors everywhere could start at ₹8 lakh. Is yours really cheaper?**
₹8 lakh is the best case, with the fewest sensors on the best pipe. On plastic it goes over ₹60 lakh, and there are still gaps. Ours does not grow like that.

**Who will pay for it?**
The water board, or the company running a 24-hour supply zone. They would buy the devices once and pay a yearly fee for the dashboard and upkeep. This is our proposal; nobody has agreed yet.

**Where would you run the pilot?**
In one zone with 24-hour supply and working meters, such as the planned T. Nagar pilot area or Area XIII. The pipes stay full there, so it is the best place to test.

**What permission do you need?**
Metrowater's permission to use valve chambers and see pipe and meter data. We have set aside four weeks for this, and it could take longer.

**How long until it is ready?**
About 6 to 9 months to finish the lab test and one pilot. After that we decide whether to scale up, based on the results.

**How will you know the pilot worked?**
We compare each alert with what the crew finds when they dig. We count leaks found, false alarms, the error in metres and the water saved.

**What is your biggest risk?**
Real pipes behaving differently from our simulation. That is why the first step is a cheap test pipe, before we ask anyone to spend lakhs.

## Questions for the whole team

Madhavi picks who answers, or takes it if nobody is named.

**★ What did each of you do?** (each person says one line)
Sowmiya leads the team and presents the solution. Kishore came up with the idea and built the prototype. Priyadarshini covers cost and feasibility. Madhavi covers the problem and its impact. *Change this if you did more.*

**★ What will you do next?** (Priyadarshini)
Build the 20 to 30-metre test pipe, make small leaks in it, and measure the real error. Then we ask for one small pilot.

**What was the hardest part?** (Kishore)
Realising that sensors everywhere would not work, because the sound fades so quickly. That changed our design from "listen everywhere" to "find where to listen".

**What is your weakest point?** (Kishore)
We have only simulated results. We know that, and the test pipe is planned to fix exactly that.

**Why should you win?** (Madhavi)
We picked a real problem, found out why the simple answer fails, and designed one that fits how Chennai's water really flows. We also have working software, and we are honest about what is not proven yet.

## Do not say this

| Avoid | Say instead |
|---|---|
| "It is accurate to 1 metre" | "About 1 metre in simulation" |
| "We tested it in T. Nagar" | "We simulated it on T. Nagar's real street map" |
| "It finds every leak" | "Very small leaks are shown as too small to see" |
| "Leaks waste 40% of the water" | "30 to 40 percent earns nothing, and leaks are a big part" |
| "14 months for one main" | "14 months across 20 street zones" |
| "It replaces existing tools" | "It tells crews where to use them first" |
