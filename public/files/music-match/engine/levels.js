/* Everything that sets the difficulty. Pitch and rhythm each have levels 1 to 4. */

/**
 * summary, choices: what the player is told about the phrases, and about how the choices differ
 * keys:   keys to choose from
 * notes:  fewest and most notes in the phrase, when pitch is being tested
 * span:   widest distance in steps between the lowest and highest note
 * reach:  part of the scale used, in steps from the tonic; one is chosen
 * moves:  how likely each distance between neighboring notes is, by number of steps
 * accidentals: whether a note may be raised outside the key
 * change: how a wrong answer differs. 'shape' is a new melody, 'run' moves a few notes in a row,
 *         'note' moves one note by an amount that is easy to hear, and 'step' moves one by a step
 */
export const PITCH_LEVELS = {
  1: {
    summary: 'five notes, mostly steps',
    choices: 'choices have different shapes',
    keys: ['C', 'G', 'F'],
    notes: [4, 5],
    span: 4,
    reach: [[0, 4]],
    moves: { 0: 1, 1: 6, 2: 2 },
    change: 'shape',
  },
  2: {
    summary: 'steps and small skips',
    choices: 'choices differ in a few notes',
    keys: ['C', 'G', 'F', 'D'],
    notes: [5, 7],
    span: 6,
    reach: [[-1, 5], [-2, 4]],
    moves: { 0: 1, 1: 5, 2: 3, 3: 0.7, 4: 0.7 },
    change: 'run',
  },
  3: {
    summary: 'up to an octave, some minor keys',
    choices: 'choices differ in one or two notes',
    keys: ['C', 'G', 'F', 'D', 'Bb', 'Am', 'Em'],
    notes: [6, 8],
    span: 7,
    reach: [[-3, 4], [0, 7]],
    moves: { 0: 0.8, 1: 5, 2: 3, 3: 1.4, 4: 1.2, 5: 0.6, 7: 0.3 },
    change: 'note',
  },
  4: {
    summary: 'wider range and accidentals',
    choices: 'choices differ by single steps',
    keys: ['C', 'G', 'F', 'D', 'Bb', 'Am', 'Em', 'Dm'],
    notes: [7, 11],
    span: 9,
    reach: [[-3, 6], [-2, 7]],
    moves: { 0: 0.8, 1: 5, 2: 3, 3: 1.6, 4: 1.4, 5: 1, 7: 0.6 },
    accidentals: true,
    change: 'step',
  },
};

/**
 * summary, choices: as for pitch
 * notes:  fewest and most notes in the phrase, when rhythm is being tested
 * bars:   numbers of bars to choose from, by beats in the bar
 * ties:   whether notes may be tied over a bar line or the middle of a bar
 * change: how wrong answers differ. 'whole' is a new rhythm, 'stretch' rewrites one stretch of a bar,
 *         and 'twoStretches' rewrites either or both of two separate ones
 * window: longest stretch, in ticks, that is rewritten to make a wrong answer
 * shift:  fewest and most ticks that notes move in total in one change
 */
export const RHYTHM_LEVELS = {
  1: {
    summary: 'quarter and half notes',
    notes: [4, 6],
    bars: { 2: [4], 3: [2], 4: [2] },
    change: 'whole',
  },
  2: {
    summary: 'adds pairs of eighth notes and quarter rests',
    notes: [5, 8],
    bars: { 2: [4], 3: [2], 4: [2] },
    change: 'stretch',
    window: 12,
    shift: [4, 12],
  },
  3: {
    summary: 'adds dotted quarters, eighth rests and syncopation',
    notes: [6, 9],
    bars: { 2: [2, 4], 3: [2], 4: [2] },
    change: 'twoStretches',
    window: 8,
    shift: [2, 4],
  },
  4: {
    summary: 'adds sixteenths and ties',
    choices: 'choices differ by tiny shifts',
    notes: [7, 11],
    bars: { 2: [2, 4], 3: [2], 4: [2] },
    change: 'twoStretches',
    window: 8,
    shift: [1, 2],
    ties: true,
  },
};

const HALF_BAR = (beat, beats) => (beats === 3 ? beat < 2 : beat % 2 === 0);
const DOWNBEAT = (beat) => beat === 0;

/** The rhythm vocabulary. Each cell starts on a beat, and `starts` limits which one. */
export const CELLS = [
  { level: 1, weight: 5, events: [4] },
  { level: 1, weight: 3, events: [8], starts: HALF_BAR },
  { level: 1, weight: 1, events: [12], starts: DOWNBEAT },
  { level: 2, weight: 5, events: [2, 2] },
  { level: 2, weight: 1, events: [-4] },
  { level: 3, weight: 5, events: [6, 2], starts: HALF_BAR },
  { level: 3, weight: 1.5, events: [-2, 2] },
  { level: 3, weight: 2, events: [2, 4, 2], starts: HALF_BAR },
  { level: 3, weight: 0.5, events: [2, 6], starts: HALF_BAR },
  { level: 4, weight: 2, events: [1, 1, 1, 1] },
  { level: 4, weight: 3, events: [2, 1, 1] },
  { level: 4, weight: 3, events: [1, 1, 2] },
  { level: 4, weight: 3, events: [3, 1] },
  { level: 4, weight: 0.7, events: [1, 2, 1] },
  { level: 4, weight: 0.4, events: [1, 3] },
];
