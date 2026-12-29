# Music Match

A prototype: hear a short phrase, then pick the notation that matches it. Plain HTML, CSS and JavaScript, with no dependencies. It isn't part of the published site.

## Try it

From the repository root:

```
python3 -m http.server 46123 --bind 127.0.0.1
```

Then open <http://127.0.0.1:46123/prototypes/music-match/>. Opening `index.html` as a file doesn't work, because browsers block modules there. To try it on a phone on the same Wi-Fi, leave out `--bind 127.0.0.1` and use the computer's address; this lets others on the network read the repository's files while it runs.

- `?seed=5` gives the same questions each time.
- `gallery.html` shows sample notation in every key and time signature at each level.

## Test

With the Node version in `.nvmrc`:

```
node --test --test-concurrency=4 'prototypes/music-match/test/*.test.js'
```

This makes and checks 12,000 questions, and reads every drawn score back into notes.

## Where things live

- `engine/`: no drawing, sound or browser features, so it could move to an Android app
  - `theory.js`: what a phrase is and what it sounds like
  - `levels.js`: everything that sets the difficulty
  - `phrases.js`: makes rhythms and melodies
  - `questions.js`: makes the wrong answers, and explains differences
- `view/`: `notation.js` and `glyphs.js` draw the SVG; `sound.js` plays phrases
- `game.js`, `index.html`, `style.css`: the page

## Limits of the notation

Treble clef, C4 to A5, two to four bars of 2/4, 3/4 or 4/4. Half to sixteenth notes, dotted halves, quarters and eighths, quarter and eighth rests, ties, and sharps, flats and naturals. No whole notes, triplets, pickup notes or compound time.
