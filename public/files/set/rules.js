// The matching rules. Nothing here knows what a card looks like: a card is anything with a `code`,
// an array giving the position (0, 1, 2...) of its value for each attribute.

const distinct = (values) => new Set(values).size;

/** Whether `test` passes for each attribute, given the cards' values for it. */
const everyAttribute = (cards, test) =>
  cards[0].code.every((_, i) => test(cards.map((card) => card.code[i])));

/** Three cards are a trio if each attribute is all the same or all different. */
export const isTrio = (cards) => everyAttribute(cards, (values) => distinct(values) !== 2);

/**
 * Four cards are a quartet if each attribute is all the same, all different, or two and two. With
 * four values that is the same as saying that the positions XOR to 0.
 */
export const isQuartet = (cards) =>
  everyAttribute(cards, (values) => values.reduce((total, value) => total ^ value) === 0);

/**
 * The one code that completes a trio with two different cards, or a quartet with three. A deck with
 * gaps may have no card with this code.
 */
export function missingCode(cards) {
  const columns = cards[0].code.map((_, i) => cards.map((card) => card.code[i]));
  return cards.length === 2
    ? columns.map(([a, b]) => (a === b ? a : 3 - a - b))
    : columns.map(([a, b, c]) => a ^ b ^ c);
}

/** The positions of the attributes in which some of the cards differ. */
export const differences = (cards) =>
  [...cards[0].code.keys()].filter((i) => distinct(cards.map((card) => card.code[i])) > 1);

/**
 * Splits four different cards into two pairs, and finds the code that would make a trio with each
 * pair. The cards are a bridge if both pairs need the same code, so this picks the split where the
 * codes are most alike, and lists the attributes where they still differ. At most one split works,
 * and the missing card is then never one of the four.
 */
export function pairUp([a, b, c, d]) {
  const splits = [
    [[a, b], [c, d]],
    [[a, c], [b, d]],
    [[a, d], [b, c]],
  ].map((pairs) => {
    const missing = pairs.map(missingCode);
    return { pairs, missing, mismatches: differences(missing.map((code) => ({ code }))) };
  });
  return splits.reduce((best, split) =>
    split.mismatches.length < best.mismatches.length ? split : best
  );
}

export const isBridge = (cards) => pairUp(cards).mismatches.length === 0;

// `values` is how many values an attribute must have for the goal to make sense. `opening` picks two
// cards of an answer to start it with. For a bridge, they are one of its pairs.
const firstTwo = (cards) => cards.slice(0, 2);
export const GOALS = {
  trio: { size: 3, values: 3, isAnswer: isTrio, opening: firstTwo },
  bridge: { size: 4, values: 3, isAnswer: isBridge, opening: (cards) => pairUp(cards).pairs[0] },
  quartet: { size: 4, values: 4, isAnswer: isQuartet, opening: firstTwo },
};

/**
 * Finds an answer that uses all the cards at the `including` indexes. Returns the indexes of its
 * cards, or null if there is none.
 */
export function findAnswer(cards, goal, including = []) {
  const { size, isAnswer } = GOALS[goal];
  const candidates = [...cards.keys()].filter((i) => !including.includes(i));

  function extend(indexes, start) {
    if (indexes.length === size) return isAnswer(indexes.map((i) => cards[i])) ? indexes : null;
    for (let next = start; next < candidates.length; next++) {
      const answer = extend([...indexes, candidates[next]], next + 1);
      if (answer) return answer;
    }
    return null;
  }

  return extend(including, 0);
}

/** A code as a number. Values are at most 3, so two bits each is enough. */
export const toKey = (code) => code.reduce((key, value) => key * 4 + value, 0);

/**
 * Counts all the answers among some cards. Works through pairs instead of trying every group, so it
 * is quick enough to run on thousands of boards.
 */
export function countAnswers(cards, goal) {
  const onBoard = new Set(cards.map((card) => toKey(card.code)));
  const pairsByKey = new Map();
  let pairsWithThird = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const key = goal === 'quartet'
        ? toKey(cards[i].code.map((x, n) => x ^ cards[j].code[n]))
        : toKey(missingCode([cards[i], cards[j]]));
      if (goal === 'trio') pairsWithThird += onBoard.has(key);
      else pairsByKey.set(key, (pairsByKey.get(key) ?? 0) + 1);
    }
  }
  if (goal === 'trio') return pairsWithThird / 3;
  let total = 0;
  for (const count of pairsByKey.values()) total += (count * (count - 1)) / 2;
  // The four cards of a quartet can be paired up in three ways, and all of them count.
  return goal === 'quartet' ? total / 3 : total;
}
