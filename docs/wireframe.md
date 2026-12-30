# Gamelife: Wireframes

Low-fidelity mobile wireframes (about 40 characters wide). They show structure and content, not colour or final styling (see ui-ux.md). Part of the Gamelife spec set.

Legend: `[ ]` button · `( )` radio/chip · `[x]` ticked · `▓` filled · `░` empty · `>` navigates · `+` add

---

## 1. Onboarding

### 1.1 Welcome
```
┌──────────────────────────────────────┐
│                                      │
│              GAMELIFE                │
│                                      │
│   Turn your goals into a game you    │
│   actually play.                     │
│                                      │
│                                      │
│        [   Get started        ]      │
│        [   Try the demo       ]      │
│                                      │
│   18+ only · Free · No ads           │
└──────────────────────────────────────┘
```

### 1.2 Sign in and nickname
```
┌──────────────────────────────────────┐
│  < Back                              │
│  Create your account                 │
│                                      │
│  [ G  Continue with Google      ]    │
│  ───────────── or ─────────────      │
│  Email    [______________________]   │
│  Password [______________________]   │
│           12+ characters             │
│  [ Turnstile check ]                 │
│  [   Create account            ]     │
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│  Pick a nickname                     │
│  Others will only see this.          │
│  [ iron_arnesh_______ ]  ✓ available │
│  3–20 letters, digits, underscore    │
│  [   Continue                  ]     │
└──────────────────────────────────────┘
```

### 1.3 Starter pack
```
┌──────────────────────────────────────┐
│  What are you building?              │
│  Pick a starter. Edit anything later.│
│                                      │
│  ┌────────────────┐ ┌──────────────┐ │
│  │ Fit and Strong │ │ Founder      │ │
│  │ 4 categories   │ │ 5 categories │ │
│  └────────────────┘ └──────────────┘ │
│  ┌────────────────┐ ┌──────────────┐ │
│  │ Student        │ │ Mind and     │ │
│  │ 4 categories   │ │ Spirit       │ │
│  └────────────────┘ └──────────────┘ │
│  [ Start empty ]                     │
└──────────────────────────────────────┘
```

### 1.4 Tune the defaults
```
┌──────────────────────────────────────┐
│  Set your minimums                   │
│  Floor = bad-day minimum             │
│                                      │
│  BODY                                │
│  Workout   floor 1   target 1        │
│  Steps     floor 6000  target 10000  │
│  Protein   floor 100g  target 140g   │
│                                      │
│  CRAFT                               │
│  Deep work floor 30m  target 120m    │
│  ...                                 │
│  [   Looks good                ]     │
└──────────────────────────────────────┘
```

### 1.5 iPhone install (Safari only)
```
┌──────────────────────────────────────┐
│  Install Gamelife                    │
│                                      │
│  1  Tap  Share  (square with arrow)  │
│  2  Choose "Add to Home Screen"      │
│  3  Open Gamelife from your home     │
│     screen and sign in again         │
│                                      │
│  [ I installed it ]   [ Later ]      │
└──────────────────────────────────────┘
```

---

## 2. Today

```
┌──────────────────────────────────────┐
│ Tue 29 Dec        ● Synced           │
│ LV 7  ▓▓░░░░░░░░  140 / 700 XP       │
│                                      │
│ Core floors   (3 of 5)   🔥 12 days  │
│ ◔ ◔ ◔ ○ ○                            │
│ [ Bad-day mode  ○ ]                  │
│                                      │
│ BODY                                 │
│ ┌──────────────────────────────────┐ │
│ │ Workout          ▪▪▫   [  ✓  ]   │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ Steps  6,200     ▪▫▫   [ 6200 ]  │ │
│ └──────────────────────────────────┘ │
│ CRAFT                                │
│ ┌──────────────────────────────────┐ │
│ │ Outreach sends   3/20  ▪▫▫ [-][+]│ │
│ └──────────────────────────────────┘ │
│  ...                                 │
├──────────────────────────────────────┤
│ Today  Progress  Goals  Circle  Me   │
└──────────────────────────────────────┘
```
Pips: ▪ filled = tier reached (floor, target, stretch).

### 2.1 Recovery quest banner (when active)
```
│ ┌──────────────────────────────────┐ │
│ │ Recovery quest                   │ │
│ │ Hit the floor on every core item │ │
│ │ today to unlock Comeback.        │ │
│ └──────────────────────────────────┘ │
```

### 2.2 Number entry sheet
```
┌──────────────────────────────────────┐
│  Steps                               │
│  Last: 8,400   Target: 10,000        │
│                                      │
│        [ 6,200 ] steps               │
│                                      │
│  Day: (Today)  Yesterday  Pick…      │
│  XP multiplier: x1.0                 │
│                                      │
│  [  Cancel  ]      [   Save   ]      │
└──────────────────────────────────────┘
```

### 2.3 Undo toast
```
│ ┌──────────────────────────────────┐ │
│ │ Workout logged  +20 XP   [Undo]  │ │
│ └──────────────────────────────────┘ │
```

### 2.4 Day closed
```
┌──────────────────────────────────────┐
│                                      │
│            DAY CLOSED                │
│            5 of 5 floors             │
│                                      │
│            +120 XP                   │
│            🔥 13-day streak          │
│                                      │
│    New: Iron Month (30-day)          │
│                                      │
│        [        Done        ]        │
└──────────────────────────────────────┘
```

### 2.5 Level up
```
┌──────────────────────────────────────┐
│                                      │
│           LEVEL UP                   │
│               8                      │
│          Rank  E                     │
│                                      │
│          tap to continue             │
└──────────────────────────────────────┘
```

---

## 3. Progress

### 3.1 Hexagon
```
┌──────────────────────────────────────┐
│ Progress                      [ ? ]  │
│ ( Hexagon )  Lines                   │
│                                      │
│  Weekly review ready   [ Start ]     │
│                                      │
│              BODY 82                 │
│          ╱╲                          │
│   MIND 64 ╱  ╲ CRAFT 71              │
│         │ ╲╱ │                       │
│  MONEY 31╲  ╱ PEOPLE 55              │
│          ╲╱                          │
│            SPIRIT 48                 │
│                                      │
│  Last 30 days · consistency          │
│  Strongest Body · Weakest Money      │
│  [ Show as table ]                   │
├──────────────────────────────────────┤
│ Today  Progress  Goals  Circle  Me   │
└──────────────────────────────────────┘
```

### 3.2 Axis detail
```
┌──────────────────────────────────────┐
│  Money  ·  Level 3   31%             │
│  Last 30 days                        │
│                                      │
│  Outreach sends    ▓▓░░░░░░  24%     │
│  Savings deposit   ▓▓▓░░░░░  38%     │
│                                      │
│  XP this month 220                   │
└──────────────────────────────────────┘
```

### 3.3 Line graph
```
┌──────────────────────────────────────┐
│ ( Hexagon )  Lines                   │
│ Trackable: [ Weight (kg)        v ]  │
│ ( 7d )  30d   90d                    │
│                                      │
│ 76 ┤.                                │
│ 74 ┤  ..  .                          │
│ 72 ┤- - - -'.- - - target - -        │
│ 70 ┤          '.                     │
│    └───────────────────────          │
│ [ Show as table ]                    │
└──────────────────────────────────────┘
```

### 3.4 Weekly review
```
┌──────────────────────────────────────┐
│  Week review  22–28 Dec              │
│  Logs 61 · XP 910 · Missed days 1    │
│  Hexagon change: Body +6, Money -4   │
│                                      │
│  What broke?                         │
│  [____________________________]      │
│  One change for next week            │
│  [____________________________]      │
│  [   Save review               ]     │
└──────────────────────────────────────┘
```

---

## 4. Goals

### 4.1 Goals list
```
┌──────────────────────────────────────┐
│ Goals                          [ + ] │
│                                      │
│ ▌BODY       Lv 4   2 goals       >   │
│ ▌CRAFT      Lv 3   1 goal        >   │
│ ▌MONEY      Lv 2   2 goals       >   │
│                                      │
│ Goal: Reach 72 kg                    │
│ numeric · 76 → 72 · 18 days left     │
│ ▓▓▓▓▓░░░░░  50%                      │
│                                      │
│ [ Manage categories ]                │
└──────────────────────────────────────┘
```

### 4.2 Goal wizard (5 steps)
```
Step 1  Pick a category
Step 2  Pick a type: Numeric · Milestone · Weekly count · Daily threshold
Step 3  Title and "done when"
┌──────────────────────────────────────┐
│  3 / 5   Describe the goal           │
│  Title   [ Reach 72 kg          ]    │
│  Done when [ Weigh-in is ≤ 72 kg ]   │
│  Start 76   Target 72   Unit kg      │
│  Deadline  [ 22 Mar 2027 ]           │
│  [ Back ]               [ Next ]     │
└──────────────────────────────────────┘
Step 4  Link or create trackables (suggested defaults)
Step 5  Review and save
```

### 4.3 Trackable editor
```
┌──────────────────────────────────────┐
│  Trackable                           │
│  Name     [ Steps               ]    │
│  Kind     ( Tick ) Counter (Number)  │
│  Mode     (Threshold) Log only       │
│  Floor [6000] Target [10000]         │
│  Stretch [14000]  Unit [steps]       │
│  Days     M T W T F S S              │
│  Effort   1  (2)  3                  │
│  Core     [x]                        │
│  [ Archive ]         [ Save ]        │
└──────────────────────────────────────┘
```

---

## 5. Circle

### 5.1 Leaderboard
```
┌──────────────────────────────────────┐
│ Circle                               │
│ ( Leaderboard )  Friends             │
│ ( Global )  Friends                  │
│ All-time  ( Month )  Week            │
│                                      │
│      ② kabir    ① riya     ③ dev     │
│      4,210       5,030      3,980    │
│                                      │
│  1  ◯ riya     D·10   5,030   🔥 9   │
│  2  ◯ kabir    E·9    4,210   🔥 4   │
│  3  ◯ dev      E·9    3,980   🔥 6   │
│  4  ◯ sam      E·8    3,110   🔥 2   │
│  ...                                 │
│ ──────────────────────────────────── │
│  17 ◯ you      E·7      640   🔥12   │
├──────────────────────────────────────┤
│ Today  Progress  Goals  Circle  Me   │
└──────────────────────────────────────┘
```
Columns: rank, avatar, nickname, rank letter and level, XP for the period, streak.

### 5.2 Non-friend card
```
┌──────────────────────────────────────┐
│  ◯ dev                               │
│  Rank E · Level 9                    │
│  XP 3,980 (all-time)  🔥 6 days      │
│                                      │
│  [      Add friend          ]        │
└──────────────────────────────────────┘
```

### 5.3 Friends tab
```
┌──────────────────────────────────────┐
│ Leaderboard  ( Friends )   Requests 1│
│                                      │
│  ◯ riya    D·10  🔥 9            >   │
│  ◯ kabir   E·9   🔥 4            >   │
│                                      │
│  [ Invite a friend ]                 │
│  [ Enter a code    ]                 │
└──────────────────────────────────────┘
```

### 5.4 Friend view
```
┌──────────────────────────────────────┐
│  < riya                              │
│  Rank D · Level 10  🔥 9 (best 21)   │
│                                      │
│         [ hexagon, 30-day ]          │
│   category names + scores only       │
│                                      │
│  Achievements                        │
│  First Step · Week One · Squad Up    │
│                                      │
│  [ Remove friend ]                   │
└──────────────────────────────────────┘
```
No goal text, trackable names, values or notes appear here.

### 5.5 Invite
```
┌──────────────────────────────────────┐
│  Your invite code                    │
│        A3F09-C27B1                   │
│  Valid for 24 hours, single use      │
│  [ Share ]          [ Copy ]         │
└──────────────────────────────────────┘
```

---

## 6. Me

```
┌──────────────────────────────────────┐
│ Me                                   │
│ ◯ arnesh           Rank E · Level 7  │
│ XP to next level   560               │
│                                      │
│ Achievements  4 of 12                │
│ [First Step] [Week One] [Century] .. │
│ [🔒 Iron Month — streak of 30]       │
│                                      │
│ Weekly reviews                    >  │
│ Settings                          >  │
│ Export / Import                   >  │
│ Help and install guide            >  │
│ About · Privacy · Terms           >  │
└──────────────────────────────────────┘
```

### 6.1 Settings
```
┌──────────────────────────────────────┐
│ Settings                             │
│ Time zone         Asia/Kolkata    >  │
│ Week starts       Monday          >  │
│ Review day        Sunday          >  │
│ Sound             ○                  │
│ Vibration         ●                  │
│ Appear on global leaderboard  ●      │
│ Two-factor login  Off             >  │
│ Sessions  (Log out everywhere)    >  │
│ Delete account                    >  │
└──────────────────────────────────────┘
```

### 6.2 Export and import
```
┌──────────────────────────────────────┐
│ Your data                            │
│ [ Export everything (JSON) ]         │
│ [ Export logs (CSV)        ]         │
│ [ Import from a Gamelife export ]    │
│ Import is safe to repeat.            │
└──────────────────────────────────────┘
```

---

## 7. Sync chip states
```
● Synced          all events delivered
◔ 3 pending       waiting for network
○ Offline         no connection, all features work
⚠ Needs attention  2 events rejected (tap for reasons)
```