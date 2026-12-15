# Doom of Scroll

I was sitting and scrolling Instagram and realized I'd just spent 20 minutes on it. I even had the awareness to think I should put the phone down. I couldn't, and kept going for another 20 minutes.

Doom of Scroll is my attempt to do something about that second 20 minutes.

## Why

- Some apps treat our attention as the product they sell.
- That gives them a reason to hold onto it even when more time there doesn't make our lives better.
- Best case, you find something valuable. Worst case, it scatters your mind, saps your energy and dulls your creativity.
- The same brain mechanics that hold our attention can be used to break the loop, widen awareness, point attention at something that matters, and be fun while doing it.

So the app doesn't shame or block. It notices the autopilot pattern, breaks the trance with something light, and hands the choice back to you.

## What's here today: a Chrome extension (v0.5)

This repo is the first working prototype. It runs in desktop Chrome on LinkedIn, Instagram and Reddit. Native Android and Mac apps are next, then a lighter iPhone version.

1. **Detects** time on the site (counted from the moment you switch to the tab) or steady scrolling, both set in the popup as MM:SS (00:05 or more), whichever comes first. Either can be turned off. Messaging, settings, posting pages and typing are skipped.
2. **Builds friction** from 70% of the limit: the page fades toward gray, each scroll moves less, and a notice offers "Take a break" or "Lift it for 10 min" (lifting stops the fade, not the break).
3. **Breaks the trance** with one break picked at random, each with its own soft tone: a calm scene, a small instruction, a question, a feeling check, or a joke.
4. **Matches the moment to how you feel**: breathing if you're restless or anxious, a curious fact if you're bored, humor if you're tired.
5. **Hands you the choice**: step away, do the one thing that matters, or keep scrolling on purpose for 5 or 10 minutes, with a check-in when the time is up. There's no quiet period: after any choice the timers start again, and the only break-free time is the 5 or 10 minutes you chose.
6. **Checks back** on your next visit: better, the same or worse? The popup shows your own tally.

All data stays in Chrome's local storage on your computer. Nothing is sent anywhere.

## Install

1. Download this repo: **Code > Download ZIP** on GitHub (or grab the zip from the latest release), and unzip it somewhere you'll keep it.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder (the one containing `manifest.json`).
5. Pin it: click the puzzle icon in the toolbar, then the pin next to Doom of Scroll.

To try it straight away, open LinkedIn, Instagram or Reddit, click the toolbar icon and pick a break under "Try a break now".

To update, replace the files in the same folder and click the reload arrow on the Doom of Scroll card in `chrome://extensions`. Open feed tabs pick up the new version on their own. Your settings and stats are kept.

If the popup doesn't match this README, Chrome may be loading an older copy from another folder. Click **Details** on the card and check **Source**, or remove the card and load the right folder again (in the folder picker, Cmd+Shift+G lets you paste a path).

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
- Tested end to end on LinkedIn. Instagram and Reddit have had less testing, and the live sites change their page structure, so please open an issue if something breaks.
- Tones need your computer's sound on. Turn them off in the popup with "A soft tone with each break".

## Changelog

- **v0.5**: No quiet mode. After any choice the timers restart, and the only break-free time is the 5 or 10 minutes you choose (then a check-in). "No check-in" removed. Each break has its own soft tone.
- **v0.4**: Timers entered as MM:SS. The feed can't get stuck gray without a break. Fixed "Extension context invalidated" errors after reloading the extension.
- **v0.3**: Time on the site counts from the moment you switch to the tab. Test breaks from the popup work on any open feed tab. Go and Step away close the tab reliably after an extension reload.
- **v0.2**: Time-on-site trigger, friction and gray fade, rotating breaks, check-backs.

## Feedback

The main thing I'm trying to learn: after a break, did you feel better, the same or worse? Open an issue or reply on the LinkedIn post.
