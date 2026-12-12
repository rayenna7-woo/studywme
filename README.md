# ☕ study with me

> Pull up a chair. The fire's going, the rain is tapping on the window, and a
> ginger cat is asleep on your folder.

**study with me** is a cozy study desk that sits over hand-drawn, animated
wallpapers. It has a timer, flashcards, a notebook and a study buddy, so you
don't need five tabs open to study.

**Try it:** [studywithme-tau-teal.vercel.app](https://studywithme-tau-teal.vercel.app). On a phone,
use *Add to Home Screen* and it opens like an app.

![The study desk by the fireside: a Pomodoro timer, today's list, and a ginger cat asleep on the folder](docs/screenshot.jpg)

## 🕯️ What's on the desk

- **🍅 Pomodoro timer**: focus and break rounds, a little to-do list, gentle
  break ideas, and a full-screen focus mode where only the clock and the
  wallpaper remain.
- **🗂️ Flashcards**: Leitner boxes that space your reviews out. Write cards,
  paste them in from Anki or Quizlet, or let the AI draft them from your notes.
- **📓 Feynman notebook**: explain an idea in four guided steps, then have the
  buddy check your explanation or quiz you on it.
- **🤖 Study buddy**: a friendly AI helper (Groq or Gemini) that knows which
  tool you have open.
- **📈 Logbook**: a daily goal, your streak, a 14-day chart and a 12-week
  calendar.
- **🌧️ Background sounds**: rain, fireplace, waves and birdsong, all made in
  the browser. A small record spins while they play.
- **🎵 Spotify** (optional): put your playlists on the desk and play them in a
  small player.
- **🐈 The room**: a warm desk lamp, a touch of paper grain, and the room dims
  while you focus. You can pet the cat to hear it purr.

Press `?` on the desk for keyboard shortcuts.

## 🔥 Light the fire

You need Node 22.18 or newer. Locally, your desk is saved in a small SQLite
file in `data/`.

```sh
npm install
cp .env.example .env     # add a free Groq or Gemini key for the study buddy
npm run dev              # then open http://localhost:5173
```

Everything works without a key except the study buddy, which tells you which
key to add.

It runs for free on **Vercel** with a **Turso** database. See
[deploying](docs/DETAILS.md#deploying-on-vercel-free).

## 🧺 Made with

React 19 · TypeScript · Vite · Node · SQLite (Turso) · Vercel ·
Web Audio · hand-built animated SVG scenes

## 📜 The details

Spotify setup, production builds, the API, the project layout and how your
data is kept safe are all in **[docs/DETAILS.md](docs/DETAILS.md)**.

---

<sub>Made for long evenings and slow mornings. ☕</sub>
