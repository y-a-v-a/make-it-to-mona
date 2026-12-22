# Make It to Mona

A small browser game: you are a visitor in the crowded room where the Mona Lisa
hangs. Push your way through the crowd and touch the fence right in front of the
painting.

| [Version 1](https://y-a-v-a.github.io/make-it-to-mona/) | [Version 2](https://y-a-v-a.github.io/make-it-to-mona/v2/) |
| --- | --- |
| ![Version 1: the room from above, with you in yellow at the back of the crowd](docs/v1-crowd.jpg) | ![Version 2: a comic book panel from inside the crowd, with people making way](v2/docs/crowd.jpg) |
| ![Version 1: you made it in 19.6 seconds, and signed the leaderboard](docs/v1-ending.jpg) | ![Version 2: the Mona Lisa winks at you, and you see what she sees](v2/docs/ending.jpg) |

The whole first version is a single `index.html` (HTML, CSS and JavaScript), rendered with
[Three.js](https://threejs.org/) loaded from a CDN. `manifest.webmanifest` and
`icons/` only serve adding the game to a phone's home screen.

## Play

Play online at <https://y-a-v-a.github.io/make-it-to-mona/>, or open `index.html` in a
browser (an internet connection is needed to load Three.js).

- Arrow keys: move
- R: restart
- Enter: play again after winning

On a touchscreen, drag the on-screen joystick to walk: a small push walks slowly,
a full push at full speed. Use the button in the top-right corner to restart, and
hold your phone sideways.

To play full screen on an iPhone, tap Share, then Add to Home Screen, and start the
game from its icon: it then opens without browser tabs or address bar. On Android
and iPad there is also a full screen button next to the restart button.

The room gets busier the longer you take. When your time makes the top 10, you can
leave a name of up to 4 letters or digits. The leaderboard is stored in your
browser's localStorage, so it is local to that browser.

## Version 2

[`v2/`](v2/) holds a complete rewrite of the game as a comic book, seen from inside the
crowd. Play it online at <https://y-a-v-a.github.io/make-it-to-mona/v2/>, or read its
[README](v2/README.md) to run it yourself.

## Tweaking

All tunable values live in the `CONFIG` object at the top of the script in
`index.html`, for example:

- `CROWD_SIZE_START`, `CROWD_SIZE_MAX`: visitors in the room when you arrive, and the most it will hold
- `CROWD_GROWTH_PER_MINUTE`: how quickly the room gets busier over time
- `NPC_SPEED`, `NPC_SPEED_VARIATION`: how fast visitors walk
- `PLAYER_SPEED`: how fast you walk
- `MASS_*`: how hard people are to push aside
- `WATCH_TIME_MIN`, `WATCH_TIME_MAX`: how long visitors stand at the fence
- `LEADERBOARD_SIZE`: how many times the leaderboard keeps
- `TOUCH_DEADZONE`: how far the joystick must be pushed before you start walking

## Tests

The tests load the game in headless Chromium through Playwright, with a seeded
random generator and Three.js served from `node_modules`, so they run offline.

```sh
npm install
npx playwright install chromium   # once, if Playwright has no browser yet
npm test
```

## Deployment

`.github/workflows/pages.yml` runs the tests on every push and pull request. On
`main`, when the tests pass, it publishes both versions to GitHub Pages. This needs
Pages to be set to deploy from GitHub Actions (Settings > Pages > Source).

## License

[MIT](LICENSE)
