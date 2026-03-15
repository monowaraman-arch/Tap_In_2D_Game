# Tap In

A 2D casual football penalty game built with HTML, CSS, and JavaScript. Tap to shoot, beat the moving goalkeeper, and keep scoring until the keeper makes 3 saves.

## Screenshot

![Tap In gameplay](assets/screenshot.png)

In-game: start screen, moving goalkeeper, shooter, score bar, and result banner.

## Concept & Features

**Arcade penalty gameplay** - Tap anywhere on the field to shoot toward goal.

**Continuous match flow** - Goals do not stop the game. The run continues until the goalkeeper makes 3 saves.

**Goalkeeper difficulty scaling** - The goalkeeper moves faster as your score increases and can occasionally fake movement.

**Clear save feedback** - On a save, the ball is shown firmly secured in the goalkeeper's hands.

**Player identity** - The shooter is shown from behind with the name `AMAN` on the jersey.

**Score tracking** - Current score and high score are displayed on screen, with high score saved locally using `localStorage`.

**Simple audio system** - Button clicks, goal sounds, save sounds, and looping background music are generated with the Web Audio API.

**Responsive layout** - Designed to work on desktop and mobile with mouse or touch controls.

## Tech Stack

| Area | Technology |
|------|------------|
| Language | JavaScript |
| Markup | HTML5 |
| Styling | CSS3 |
| Rendering | HTML5 Canvas |
| Audio | Web Audio API |
| Storage | Browser `localStorage` |

## Project Structure

```text
Tap In/
├── index.html      # Main game layout and UI overlays
├── styles.css      # Visual styling, layout, transitions, responsive behavior
├── script.js       # Game loop, rendering, controls, scoring, goalkeeper AI, audio
└── README.md
```

## Prerequisites

- A modern web browser such as Chrome, Edge, Firefox, or Brave
- No build tools or package installation required

## Installation & How to Run

### Option 1: Open directly

Open `index.html` in a browser.

### Option 2: Run a local server

From the project folder:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

### Option 3: VS Code Live Server

1. Open the project folder in VS Code
2. Install the `Live Server` extension if needed
3. Right-click `index.html`
4. Choose `Open with Live Server`

## Controls

| Input | Action |
|------|--------|
| Mouse click | Shoot |
| Touch tap | Shoot |
| PLAY NOW button | Start the match |
| PLAY AGAIN button | Restart after game over |

## Gameplay Rules

- The match starts when you press `PLAY NOW`
- Each goal adds `+1` to your score
- Goals do not pause the game
- The goalkeeper keeps moving during the match
- The round ends only when the goalkeeper reaches 3 saves
- After the third save, the replay screen appears

## Game States

- `Start` - Intro screen with stadium background and play button
- `Playing` - Live penalty gameplay
- `Game Over` - Replay screen shown after 3 saves

## Customizing The Game

### Change the title or UI text

Edit [index.html](/c:/Users/user/Downloads/Tap%20In/index.html).

### Change colors, layout, or button styles

Edit [styles.css](/c:/Users/user/Downloads/Tap%20In/styles.css).

### Change gameplay behavior

Edit [script.js](/c:/Users/user/Downloads/Tap%20In/script.js).

Examples:

- goalkeeper speed and difficulty scaling
- number of saves before game over
- score flow and banners
- player name on the jersey
- generated sound effects and music

## Notes

- High score is stored in the browser, so clearing browser storage will reset it
- Audio starts after user interaction because browsers block autoplay audio by default
- This project uses only frontend files and does not require a build step

## License

No license file is currently included in this project.
