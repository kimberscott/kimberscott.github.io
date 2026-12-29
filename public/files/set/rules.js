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

/** Three cards are a set if each attribute is all the same or all different. */
export function isSet(cards) {
  return Object.keys(ATTRIBUTES).every(
    (name) => new Set(cards.map((card) => card[name])).size !== 2
  );
}
