# Doom of Scroll

I was sitting and scrolling Instagram and realized I'd just spent 20 minutes on it. I even had the awareness to think I should put the phone down. I couldn't, and kept going for another 20 minutes.

Doom of Scroll is my attempt to do something about that second 20 minutes.

## Why

- Some apps treat our attention as the product they sell.
- That gives them a reason to hold onto it even when more time there doesn't make our lives better.
- Best case, you find something valuable. Worst case, it scatters your mind, saps your energy and dulls your creativity.
- The same brain mechanics that hold our attention can be used to break the loop, widen awareness, point attention at something that matters, and be fun while doing it.

So the app doesn't shame or block. It notices the autopilot pattern, breaks the trance with something light, and hands the choice back to you.

## What's here today: a Chrome extension (v0.3)

This repo is the first working prototype. It runs in desktop Chrome on LinkedIn, Instagram and Reddit. Native Android and Mac apps are next, then a lighter iPhone version.

1. **Detects** time on the site (15 seconds to 30 minutes, counted from the moment you switch to the tab) or steady scrolling (10 seconds to 10 minutes), whichever comes first. Either can be turned off. Messaging, settings, posting pages and typing are skipped.
2. **Builds friction** from 70% of the limit: the page fades toward gray, each scroll moves less, and a notice offers "Take a break" or "Lift it for 10 min".
3. **Breaks the trance** with one break picked at random: a calm scene with an optional soft chord, a small instruction, a question, a feeling check, or a joke.
4. **Matches the moment to how you feel**: breathing if you're restless or anxious, a curious fact if you're bored, humor if you're tired.
5. **Hands you the choice**: step away, do the one thing that matters, or keep scrolling on purpose with a check-in at 5 or 10 minutes. Then a quiet period with no interruptions: 30 minutes after stepping away, or as long as your shortest trigger after "Back to the feed". The toolbar icon shows **zz** while it's quiet, and the popup has a **Resume now** button. Test breaks from the popup never start a quiet period.
6. **Checks back** on your next visit: better, the same or worse? The popup shows your own tally.

All data stays in Chrome's local storage on your computer. Nothing is sent anywhere.

## Install

1. Download this repo: **Code > Download ZIP** on GitHub (or grab the zip from the latest release), and unzip it somewhere you'll keep it.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder (the one containing `manifest.json`).
5. Pin it: click the puzzle icon in the toolbar, then the pin next to Doom of Scroll.

To try it straight away, open LinkedIn, Instagram or Reddit, click the toolbar icon and pick a break under "Try a break now".

To update, replace the files in the same folder, click the reload arrow on the Doom of Scroll card in `chrome://extensions`, and reload any open tabs. Your settings and stats are kept.

## The interruption, as designed

The wireframes below are the target design for the mid-scroll moment on phone and desktop. The extension implements a first version of this flow.

![Mid-scroll interruption flow: friction, break, feeling check, matched moment, choice, check back](docs/images/wireframe-flow.png)

The break and the middle moment rotate so they never become one more thing to tap past.

![Break and moment variants: the feed dissolves, an open question, curiosity, humor](docs/images/wireframe-variants.png)

On desktop the same flow runs in a corner panel, so the page stays visible behind it.

![Desktop variant: corner panel over the browser feed](docs/images/wireframe-mac.png)

## Moments we want to target

Scrolling mid-session is one of twelve candidate moments. Different moments will probably work for different people, so the plan is to log which interruptions each person responds to.

| # | Moment | Trigger | What the user meets | iPhone | Android | Mac |
|---|---|---|---|---|---|---|
| 1 | Morning first reach | First open of a chosen app inside a wake-up window | A morning check-in: how am I arriving today, and what matters first | Yes, via a scheduled window | Yes | n/a |
| 2 | Mindless scrolling, mid-session | Continuous scrolling in a feed app past N minutes | An overlay on top of the feed with a feeling check and an exit | No overlay or scroll data; closest is a time threshold | Yes, accessibility service + overlay | Yes, accessibility API + overlay window |
| 3 | Opening a scroll app (LinkedIn, Instagram) | App launch | A varied 10 to 30 second moment (mindfulness, humor or an interesting fact), then a choice | Yes | Yes | Yes, apps and sites |
| 4 | Opening a check app (Slack, WhatsApp, email) | App launch | "Nothing new since you last looked" when true, plus a feeling check | Only email and Slack, via their APIs | Yes, from the phone's notifications | Yes, email and Slack via APIs |
| 5 | Long video session (YouTube) | Time in app past X minutes | A check-in on what this time is for | Yes, time threshold | Yes | Yes |
| 6 | The checking circuit | Three or more check apps opened within a few minutes | "You're looking for something. What is it?" | No | Yes | Yes |
| 7 | Re-check | Same app reopened within about 2 minutes of closing it | A gentle mirror: "You were just here" | Partial | Yes | Yes |
| 8 | Notification spiral | Tapped a notification, then kept browsing | "You came for one message. Done?" | No | Yes | Partial |
| 9 | Late-night scroll | Feed app open after a set bedtime | A wind-down prompt instead of a block | Yes, scheduled window | Yes | Yes |
| 10 | Work-focus drift | Feed or check app opened during focus time | A one-line reminder of the task you named | Yes, scheduled window | Yes | Yes |
| 11 | Self-triggered SOS | You feel the urge and tap a widget, Action button or menu-bar icon | The full practice: name the feeling, breathe, choose | Yes | Yes | Yes |
| 12 | Reflexive unlock | Phone unlocked, then idle home-screen swiping | A quiet "what did you pick me up for?" | No | Partial | n/a |

**MVP core:** 3, 2, 11, 1 and 4. **Next:** 6, 5, 9 and 10. **Later:** 8, 7 and 12.

## The research behind the design

- **Naming a feeling calms it.** Labeling an emotion reduced amygdala activity in a brain-imaging study (Lieberman et al., 2007).
- **Gray makes the feed less rewarding.** Grayscale for one week cut screen time by about 20 minutes a day in 84 Android users (Dekker and Baumgartner, 2023).
- **Nature rests tired attention.** Nature photos improved executive attention more than city photos (Berman et al., 2008).
- **Awe shrinks self-focus.** Short awe videos reliably produced a sense of a "small self" (Song et al., 2023).
- **Music competes with the feed's reward.** Peak moments in music release dopamine (Salimpoor et al., 2011).
- **Novelty grabs attention, then fades.** That's why breaks rotate instead of repeating.

## Known limits

- Friction works on mouse and trackpad scrolling. Keyboard scrolling isn't slowed.
- The check-back appears on your next visit to one of the sites, not as a notification.
- Jokes and facts are a small starter set.
- Mostly tested on a simulated feed. The live sites change their page structure, so expect rough edges, and please open an issue if something breaks.

## Feedback

The main thing I'm trying to learn: after a break, did you feel better, the same or worse? Open an issue or reply on the LinkedIn post.
