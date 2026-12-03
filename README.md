# Neon Snake — Modern Classic Arcade

A polished, responsive web Snake game inspired by classic Nokia Snake mechanics with a modern retro-arcade aesthetic, custom circular character heads, looping background music, synthesized Web Audio sound effects, and full desktop + iPhone Safari support.

Built with pure **HTML5, CSS3, and Vanilla ES6+ JavaScript** — zero backend, zero database, and ready for static hosting on **GitHub Pages**.

---

## Features

- **Classic & Portal Arena Modes**:
  - **Classic Wall**: Traditional Nokia Snake rules — hitting a wall or your own body ends the run.
  - **Portal Wrap**: Pass seamlessly through any arena border and emerge from the opposite side; Game Over occurs only when colliding with your own body.
- **Difficulty Presets (`Easy`, `Medium`, `Hard`)**: Choose your speed and scoring multiplier before playing (`Easy`: `+1 pt` slow pace, `Medium`: `+2 pts` classic pace, `Hard`: `+3 pts` fast pace), with separate Best/Last scores tracked per difficulty.
- **Smooth Curved Movement & Enlarged Circular Heads**: `16×16` grid logic paired with smooth Bezier corner rounding, sub-tick interpolation, and large circular character portraits (`7` included characters in `assets/characters/`).
- **6 Game States**: Main Menu, Character Selection, Ready / 3-2-1 Countdown, Playing, Paused, and Game Over.
- **Desktop & iPhone Controls**:
  - **Desktop**: Arrow Keys or `WASD` to steer, `Space` / `P` / `Esc` to pause or resume.
  - **Mobile / iPhone Safari**: Ergonomic on-screen 4-way D-Pad (`UP`, `DOWN`, `LEFT`, `RIGHT`) with instant pointer response, plus optional swipe gestures directly on the game board.
- **Audio System**:
  - Looping background music (`./assets/music/bgm.mp3`) that restarts seamlessly when finished and starts safely after user interaction (iOS Safari compliant).
  - Synthesized Web Audio API sound effects (click, eat, countdown/start, pause, game over, new high score) with independent Music and SFX mute toggles.
- **Local Persistence (`localStorage`)**: Saves Best Score, Last Completed Score, Selected Character, and Music/SFX preferences locally per device and browser.
- **PWA-Ready**: Includes `manifest.json`, mobile viewport safe-area support, and Apple touch icons.

---

## Project Structure

```text
.
├── index.html          # App shell, 6 state screens, iOS Safari & PWA meta tags
├── style.css           # Responsive arcade UI, circular portraits, D-Pad, animations
├── script.js           # State controller, keyboard/D-Pad/swipe input, lifecycle
├── game.js             # Canvas Snake engine (fixed-step logic + smooth rAF render)
├── audio.js            # Looping BGM manager & Web Audio API sound effects
├── storage.js          # Safe LocalStorage persistence wrapper
├── characters.js       # Character roster & color/focal configuration
├── manifest.json       # Web App Manifest (relative paths)
└── assets/
    ├── characters/     # Character portrait images (char-1.jpg ... char-7.jpg)
    ├── music/          # Background music file (bgm.mp3)
    ├── sounds/         # Optional custom SFX file override folder
    ├── images/         # Extra graphics
    └── icons/          # App & Apple touch icons
```

---

## Customizing Assets

### Replacing or Adding Characters
1. Place your `.jpg` or `.png` image inside `assets/characters/`.
2. Open `characters.js` and edit or append an entry in `CHARACTERS`:
   ```js
   {
     id: 'char-8',
     name: 'New Hero',
     tagline: 'Custom Challenger',
     image: './assets/characters/char-8.jpg',
     focalX: 0.5, // Horizontal center (0.0 - 1.0)
     focalY: 0.35, // Vertical center of face (0.0 - 1.0)
     zoom: 1.2, // Gentle zoom for full-body photos
     colors: {
       primary: '#38ef7d',
       secondary: '#0ea5e9',
       glow: 'rgba(56, 239, 125, 0.55)',
       accent: '#ffffff'
     }
   }
   ```

### Replacing Background Music
Replace `assets/music/bgm.mp3` with any `.mp3` file of the same name, or update `BGM_SOURCE` in `audio.js`. The track loops automatically (`loop = true` plus an `ended` event fallback).

### Replacing Sound Effects
By default, `audio.js` generates crisp arcade sound effects using the Web Audio API. To use custom `.mp3`/`.wav` files instead, place them in `assets/sounds/` and assign their relative path in `SFX_FILES` inside `audio.js`.

---

## Local Storage & Records

All scores and settings are stored strictly on the player's own device and browser under the `localStorage` key `modern_classic_snake_v1`:
- **Best Score**
- **Last Completed Game Score**
- **Selected Snake Character**
- **Music & SFX Mute Preferences**

> **Note**: Because records are stored locally in your browser without a server or cloud account, **clearing browser website data, cookies/site storage, or playing in a Private/Incognito session** will reset or prevent saving your local scores and settings.

---

## Running Locally

You can open `index.html` directly in your browser, or serve the folder over a local HTTP server (recommended for testing PWA features):

```bash
# Python 3
python -m http.server 8080

# or Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

---

## Deploying to GitHub Pages

All asset and module references use relative paths (`./`), so the game works from both root custom domains and `https://<username>.github.io/<repo-name>/` project URLs.

1. Push all project files (including the `assets/` folder) to a GitHub repository.
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose your branch (e.g., `main`) and folder (`/ (root)`), then click **Save**.
5. Wait 1–2 minutes and open the published GitHub Pages URL on desktop or iPhone Safari.
