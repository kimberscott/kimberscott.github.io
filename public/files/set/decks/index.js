import colorClash from './color-clash.js';
import dictionary from './dictionary.js';
import monsters from './monsters.js';
import shapes from './shapes.js';
import signals from './signals.js';
import tunes from './tunes.js';
import zoo from './zoo.js';

// In the order they are offered. The first is the one the game starts with.
export const DECK_GROUPS = {
  Decks: [shapes, monsters, colorClash, dictionary, zoo],
  'Just for fun': [tunes, signals],
};
export const DECKS = Object.values(DECK_GROUPS).flat();
