const ATTRIBUTES = {
  number: [1, 2, 3],
  color: ['red', 'green', 'purple'],
  texture: ['solid', 'striped', 'open'],
  shape: ['oval', 'squiggle', 'diamond'],
};

export function createDeck() {
  return Object.entries(ATTRIBUTES).reduce(
    (cards, [name, values]) =>
      cards.flatMap((card) => values.map((value) => ({ ...card, [name]: value }))),
    [{}]
  );
}

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** For each attribute, how many of the cards have each value. */
export function compareCards(cards) {
  return Object.keys(ATTRIBUTES).map((name) => {
    const values = new Map();
    for (const card of cards) values.set(card[name], (values.get(card[name]) ?? 0) + 1);
    return { name, values };
  });
}

/** Three cards are a trio if each attribute is all the same or all different. */
function isTrio(cards) {
  return compareCards(cards).every(({ values }) => values.size !== 2);
}

/** The names of the attributes in which two cards differ. */
export function differences(a, b) {
  return Object.keys(ATTRIBUTES).filter((name) => a[name] !== b[name]);
}

/** The one card that makes a trio with two different cards. */
export function completeTrio(a, b) {
  return Object.fromEntries(
    Object.entries(ATTRIBUTES).map(([name, values]) => [
      name,
      a[name] === b[name]
        ? a[name]
        : values.find((value) => value !== a[name] && value !== b[name]),
    ])
  );
}

/**
 * Splits four different cards into two pairs, and finds the missing card that would make a trio
 * with each pair. The cards are a bridge if both pairs need the same card, so this picks the split
 * where the missing cards are most alike, and lists the attributes where they still differ. At most
 * one split works, and the missing card is then never one of the four.
 */
export function pairUp([a, b, c, d]) {
  const splits = [
    [[a, b], [c, d]],
    [[a, c], [b, d]],
    [[a, d], [b, c]],
  ].map((pairs) => {
    const missing = pairs.map((pair) => completeTrio(...pair));
    return { pairs, missing, mismatches: differences(...missing) };
  });
  return splits.reduce((best, split) =>
    split.mismatches.length < best.mismatches.length ? split : best
  );
}

function isBridge(cards) {
  return pairUp(cards).mismatches.length === 0;
}

// `opening` picks two cards of an answer to start it with. For a bridge, they are one of its pairs.
export const GOALS = {
  trio: { size: 3, isAnswer: isTrio, opening: (cards) => cards.slice(0, 2) },
  bridge: { size: 4, isAnswer: isBridge, opening: (cards) => pairUp(cards).pairs[0] },
};

/**
 * Finds an answer that uses all the cards at the `including` indexes. Returns the indexes of its
 * cards, or null if there is none. Empty slots in `slots` are null.
 */
export function findAnswer(slots, goal, including = []) {
  const { size, isAnswer } = GOALS[goal];
  const candidates = [...slots.keys()].filter((i) => slots[i] && !including.includes(i));

  function extend(indexes, start) {
    if (indexes.length === size) return isAnswer(indexes.map((i) => slots[i])) ? indexes : null;
    for (let next = start; next < candidates.length; next++) {
      const answer = extend([...indexes, candidates[next]], next + 1);
      if (answer) return answer;
    }
    return null;
  }

  return extend(including, 0);
}

/** The indexes of two cards that start a random answer, or none if there is no answer. */
export function findOpening(slots, goal) {
  const cards = shuffle(slots.filter(Boolean));
  const answer = findAnswer(cards, goal)?.map((i) => cards[i]);
  return answer ? GOALS[goal].opening(answer).map((card) => slots.indexOf(card)) : [];
}
