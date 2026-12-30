# Gamelife: Ideal Users (ICP)

Part of the Gamelife spec set. See prd.md for the product and features.md for what is built.

## 1. Who the app is for

Gamelife is built for **plan-driven builders**: people aged 18 to 30 (students, solo founders, early-career professionals) who have written down goals across at least three areas of life and want a daily system that connects what they do to what they want.

They share these traits:
- Goals have deadlines or numbers attached (a waist size, a number of clients, a skill finished by a date).
- They have already tried spreadsheets, notes or habit apps and dropped them.
- They have a budget of zero and will not pay for a tracker.
- They are motivated by friends, not by strangers.

## 2. Segments

| Segment | Description | Role in v1 |
|---|---|---|
| Primary: plan-driven builders | 3 or more life areas, written goals, comfortable on a phone | The owner and the design centre for every screen |
| Secondary: accountability pairs and small groups | 2 to 10 friends who want to see each other's consistency without revealing goals | The friend, the leaderboard and the friend view |
| Tertiary: gym-first trackers | Already log workouts elsewhere, want life context around them | Served by the Body category; openGym import arrives in v2 |

## 3. Not for (anti-ICP)

- Teams, companies and anyone who needs admin controls, SLAs or paid support.
- People who want one single-habit streak (a simple streak app does that better).
- Users under 18 (v1 is 18 and over; see the DPDP note in prd.md).
- People who want AI coaching or wearable sync (not in v1 or v1.1).

## 4. Job to be done

> When I have written down big goals, help me turn them into a few daily inputs I can log in seconds, show me honestly whether I am consistent, and let a friend see my progress, without seeing my goals, so I stay accountable.

## 5. Current alternatives and why they fail

| Alternative | Why people leave it |
|---|---|
| Spreadsheets and Notion | Heavy to maintain, no instant feedback, no social layer |
| Habit apps (single-habit streaks) | No link between habits and goals, one dimension only |
| Paper trackers and printed plans | No data, no history, no sharing |
| Gym apps | Great for training, blind to the rest of life |

## 6. Triggers

- A new year, a new semester or a written 100-day plan.
- A friend starting something and wanting company.
- A missed deadline that exposed a lack of tracking.

## 7. Objections and answers

| Objection | Answer |
|---|---|
| "Another app to maintain." | One-tap logging, starter packs, a bad-day mode. Setup takes under 3 minutes. |
| "I don't want people seeing my goals." | Friends see level, streak and hexagon shape only. Goal text never leaves your account. |
| "Will it still exist next year?" | Full JSON and CSV export, plain Postgres underneath, no lock-in. |
| "I'll cheat." | Then it only fools you. XP rewards inputs you control, and friends are the only audience. |

## 8. Archetypes (hypothetical, for design decisions)

| Archetype | Situation | What they need |
|---|---|---|
| The Builder (the owner) | 20-year-old founder and student on Android, six life areas, strict deadlines | Deadlines, pace, floor days, a hexagon of real balance |
| The Accountability Partner (the friend) | On iPhone, joins to compete and cheer | Zero-setup start from a starter pack, leaderboard, a friend view |
| The Exam-Season Student | Study, body and sleep, wants a minimum viable day | Floor and bad-day mode, weekly review |
| The Gym-First Lifter | Strong on Body, weak elsewhere | A hexagon that shows the lopsidedness and nudges balance |

## 9. How users arrive

Word of mouth through friends. A shared link and the leaderboard do the inviting. There is no paid acquisition, and the architecture is sized for about 50 users.

## 10. Signals that the user is a fit

- Finishes onboarding with at least 3 categories and 3 trackables.
- Logs on at least 4 of the first 7 days.
- Adds at least one friend within the first week.