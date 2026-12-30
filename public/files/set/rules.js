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

/** Three cards are a trio if each attribute is all the same or all different. */
export function isTrio(cards) {
  return Object.keys(ATTRIBUTES).every(
    (name) => new Set(cards.map((card) => card[name])).size !== 2
  );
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
 * Splits four different cards into two pairs that would each make a trio with the same missing
 * card. Returns the pairs and the missing card, or null if the cards are not a bridge. At most
 * one split works, and the missing card is never one of the four.
 */
export function splitBridge([a, b, c, d]) {
  const splits = [
    [[a, b], [c, d]],
    [[a, c], [b, d]],
    [[a, d], [b, c]],
  ];
  for (const pairs of splits) {
    const missing = completeTrio(...pairs[0]);
    if (isTrio([...pairs[1], missing])) return { pairs, missing };
  }
  return null;
}

export function isBridge(cards) {
  return splitBridge(cards) !== null;
}

export const GOALS = {
  trio: { size: 3, isAnswer: isTrio },
  bridge: { size: 4, isAnswer: isBridge },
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
