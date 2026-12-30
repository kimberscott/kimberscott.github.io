# Music Match: tests and notation samples

The game is in `public/files/music-match/` and is served at `/files/music-match/index.html`. It's plain HTML, CSS and JavaScript, with no dependencies. This folder isn't part of the built site.

## Try it

Run `npm run dev` and open <http://localhost:4321/files/music-match/index.html>. Add `?seed=5` to get the same questions each time.

## Test

With the Node version in `.nvmrc`:

```
node --test --test-concurrency=4 'tools/music-match/test/*.test.js'
```

This makes and checks 12,000 questions, and reads every drawn score back into notes.

## Look at the notation

`gallery.html` shows samples in every key and time signature at each level. Serve the repository root:

```
python3 -m http.server 46123 --bind 127.0.0.1
```

Then open <http://127.0.0.1:46123/tools/music-match/gallery.html>.

## Where the game's code lives

- `engine/`: no drawing, sound or browser features, so it could move to an Android app
  - `theory.js`: what a phrase is and what it sounds like
  - `levels.js`: everything that sets the difficulty
  - `phrases.js`: makes rhythms and melodies
  - `questions.js`: makes the wrong answers, and explains differences
- `view/`: `notation.js` and `glyphs.js` draw the SVG; `sound.js` plays phrases
- `game.js`, `index.html`, `style.css`: the page

## Limits of the notation

Treble clef, C4 to A5, two to four bars of 2/4, 3/4 or 4/4. Half to sixteenth notes, dotted halves, quarters and eighths, quarter and eighth rests, ties, and sharps, flats and naturals. No whole notes, triplets, pickup notes or compound time.
