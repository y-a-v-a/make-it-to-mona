# Make It to Mona, the comic

A complete rewrite of the game in this repository, with the same goal: get through the
crowd in front of the Mona Lisa and touch the railing. This time you are in the room
instead of looking down on it, and the room is a comic book.

![The game: a yellow beret in the middle of the crowd](docs/crowd.jpg)

## Play

Play online at <https://y-a-v-a.github.io/make-it-to-mona/v2/>.

To run it yourself, start the little server first, because JavaScript modules don't load
from `file://`:

```sh
npm run start:v2      # from the root of the repository, then open http://localhost:8711
```

Three.js comes from a CDN, so you need to be online.

| | Keyboard | Touch |
| --- | --- | --- |
| Walk | Arrow keys or WASD | Drag anywhere |
| Say pardon | Space | The Pardon! button |
| Start over | R | The round arrow |

- Your clock starts when you take your first step, and so does the growth of the crowd.
- Pushing works, slowly. People who stand and watch are much harder to move than people who walk.
- **Pardon!** makes the people ahead of you step aside for a moment. After that it takes
  five seconds before anybody listens again.
- The room gets busier the longer you take, and guided tours arrive in one block.
- The ten fastest visits are kept in this browser, separately from those of the first version.

## How it works

There is no build step. The simulation doesn't know about the screen, and everything you
see is drawn in code: there are no image files or 3D models.

| | |
| --- | --- |
| `src/config.js` | Everything worth tweaking, and the floor plan |
| `src/sim/` | The room and everyone in it: input goes in, positions and events come out. Seeded, so a visit can be replayed |
| `src/render/ink.js`, `stage.js` | The comic look. Each material writes a flat color and a shape id; a second pass draws ink lines where the ids differ |
| `src/render/people.js` | Up to 187 people in one draw call. Clothes, walking and phones all happen in the vertex shader |
| `src/render/monalisa.js`, `paintings.js` | The art, drawn on canvases |
| `src/render/museum.js`, `cameras.js` | The room, and where we look at it from |
| `src/ui/` | Input, speech balloons and what people say in them, the leaderboard |

The panels are ordinary HTML elements. The stage draws a camera view into the rectangle of
each one, so page layouts, including the last page with its two pictures, are plain CSS.

Add `?seed=11` to the address to get the same crowd every time.

## The film

`npm run film:v2` makes a 16.5 second video about the game, for social media: 1080 by 1080,
in `film/out/`. It films the game's own renderer frame by frame, which takes a few minutes,
so it is just as smooth on a slow computer. It needs [ffmpeg](https://ffmpeg.org), and
Python with `numpy` and `scipy` for the music; set `PYTHON` to use another Python than
`python3`.

| | |
| --- | --- |
| `film/film.js` | The six shots: a bot walks one real visit, always the same one, and the camera drops in |
| `film/film.html`, `film.css` | The captions, title and end card |
| `film/music.py` | The waltz, the crowd and the cameras, all synthesized. The cuts fall on its beat |
| `film/make.mjs` | Films the shots in parallel, and puts picture and sound together |

After changing one shot, `npm run film:v2 -- push` films only that one again.

## Tests

`npm test` in the root of the repository runs these too. The simulation is tested in Node,
including two simple bots that check that the room can be crossed and that being polite pays
off. The page itself is tested in headless Chromium.

## Credits

Lettering: [Londrina Solid](https://github.com/marcelommp/Londrina-Typeface) and
[Patrick Hand SC](https://fonts.google.com/specimen/Patrick+Hand+SC), both under the SIL Open
Font License (see `fonts/`). The paintings are after Leonardo, Veronese and Titian, with apologies.
