# Sounds So Far: tests and review list

The page is in `public/files/reading-practice/` and is served at `/files/reading-practice/index.html`. It's plain HTML, CSS and JavaScript, with no dependencies. This folder isn't part of the built site.

## Change the words and sentences

[REVIEW.md](REVIEW.md) lists every word and sentence by the newest sound it needs. Edit `words.js` or `sentences.js`, then rewrite the list and test:

```
node tools/reading-practice/review.js
npm test
```

## Add a sound

Add a line to `sounds.js`, then words and sentences that use it. The rules, settings and drawings follow from the data.

## Where the page's code lives

- `sounds.js`, `words.js`, `sentences.js`: the data
- `rules.js`: which words and sentences suit a child
- `notation.js`: draws words with their marks
- `app.js`, `index.html`, `style.css`: the page

Names and settings are kept only in the visitor's browser.
