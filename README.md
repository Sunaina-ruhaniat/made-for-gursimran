# Made for Gursimran · 08.12.2026
*Some connections are never planned, yet they become the most beautiful ones.*

A short birthday experience made of six full-screen scenes. It takes about 1–2 minutes. It's a plain static site: no build step, no backend, no photos to upload.

| | Scene | What happens |
|---|---|---|
| 01 | A Special Day | The date rolls in, his name is revealed with a gold sheen, and he taps **Begin** (with an optional "play soft music" switch) |
| 02 | An Unexpected Connection | August 2023 · Genboot · Hexalytics, then a light travels from work chats → Instagram → WhatsApp → Snapchat → best friends |
| 03 | Three Meetings | Amritsar and Ambala routes meet in Chandigarh; 2024 · 2025 · 2026 · "Yet to be written" |
| 04 | The Person Behind Mr. ChatGPT | His portrait in a gold ring, six short lines, then a nod to his engineering work |
| 05 | A Birthday Wish | Your message on ivory, a page at a time (tap to move faster), signed in script |
| 06 | The Birthday Moment | He taps the three candles, then soft gold fireworks and the closing lines. Tapping the sky launches more |

```
index.html   scene structure
styles.css   design and motion
app.js       scene engine, generative music, particles, countdown
config.js    ← every word on the site — edit here
music/       optional: your own instrumental mp3
```

## Editing
All the words are in `config.js`. Wrap a word in `*stars*` to give it the champagne-gold highlight.

**His portrait** loads directly from `https://gursimran.in/profile.png` and is used once, in scene 4. If that ever fails to load, his initials appear instead. To leave it out entirely, set `portrait: ""`.

## Music
Music never plays on its own. It starts when he presses **Begin** with the "Play soft music" switch on, or when he taps the sound button (top-right). The default is a soft piano-and-pad piece generated in the browser. To use your own instrumental, put an mp3 in `music/` and set `music: { src: "music/yourfile.mp3" }`.

## Preview before 8 December
| Address | What it does |
|---|---|
| `?preview=1` | Unlocks it now and shows small **1–6** buttons bottom-left to jump between scenes |
| `?preview=0` | Turns preview off |
| `?countdown=1` | Shows the countdown even in preview |
| `?midnight=1` | Countdown that unlocks after **10 seconds**, to watch the midnight moment |

Shortcut: on the countdown, **tap the date ("08.12.2026 · 00:00 IST") five times quickly**. Preview stays on in that browser until you tap **exit**.

**Send him the plain link (no `?preview`).** He sees the countdown until 12:00 AM IST on 8 December, then it opens by itself and stays open after his birthday.

## Run locally
```bash
cd made-for-gursimran
python3 -m http.server 8000
```
Then open http://localhost:8000/?preview=1

## Deploy (free)
- **Netlify:** drag this folder onto https://app.netlify.com/drop. If sign-in shows an error, use a private window.
- **Vercel:** run `npx vercel --prod` inside this folder (framework preset: Other).
- **GitHub Pages:** upload these files to a new repository, including `.nojekyll`. Then go to *Settings → Pages*, choose *Deploy from a branch*, and pick `main` / root.
