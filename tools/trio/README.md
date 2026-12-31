# Trio game: tests

The game is in `public/files/set/` and is served at `/files/set/setgame.html`. It's plain HTML, CSS and JavaScript, with no dependencies. This folder isn't part of the built site.

## Test

With the Node version in `.nvmrc`:

```
node --test --test-concurrency=4 'tools/trio/test/*.test.js'
```

This plays every deck to the end in every mode using hints, with guided mode on and off, checks the rules and explanations against slower versions of the same rules, and checks the tutorial's puzzles. It does the same for several hundred decks of the kind that players can make.

## Where the game's code lives

These have no drawing or sound:

- `rules.js`: what counts as a trio, bridge or quartet, for cards described by numbers
- `round.js`: one game
- `lessons.js`: the tutorial's puzzles
- `explain.js`: why an answer is right or wrong
- `stats.js`: random boards, and how many cards to start with
- `deck.js`: turns a deck's description into cards. It starts with what a description needs.

One file per deck is in `decks/`. To add a deck, describe it there and list it in `decks/index.js`; the menu, tutorial, explanations and deck maker all work from the description.

The pages are `setgame.html` (`game.js`, with `board.js`, `cards.js` and `tutorial.js`) and `custom.html` (`custom.js`), where players make their own deck.

## How many cards to deal

Unless a deck sets `startingCards`, the game deals the smallest board, in threes, that has an answer at least 95% of the time. That depends on the number of features:

| Features | Cards in the deck | Dealt for trios | Dealt for bridges |
| --- | --- | --- | --- |
| 3 | 27 | 9 | 9 |
| 4 | 81 | 12 | 9 |
| 5 | 243 | 18 | 12 |
| 6 | 729 | 24 | 15 |

Quartets, with three features of four values, start with 9.

Dictionary decks can have combinations with no word. That barely changes the odds on a board, but some pairs then have no third card.
