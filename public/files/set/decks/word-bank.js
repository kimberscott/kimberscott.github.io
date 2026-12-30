import { toValues } from './shared.js';

// Familiar words of four to six letters, by part of speech. The first word that fits a
// combination is the one used, so better words go first. No word is listed twice, even when it
// could be more than one part of speech; the card says which one is meant.

export const WORD_BANK = {
  noun: `
    bone bride bridge boat beast basket baby berry bakery bowl bagel barrel bear baker butter
    barn bacon button
    shoe snake sponge seat shirt sunset stay story subway seal snail school star sugar summer
    swan spoon salmon
    face fence fridge foot fruit forest fury fairy family foal flail funnel fear flour flower
    fern felon falcon
    cake crate candle coat chest carrot city candy cherry coal camel cereal chair collar
    coin cabin cotton
    dime dance doodle dust digit desert duty daisy donkey doll devil diesel door diner doctor
    dawn demon dragon
    pipe plate puzzle poet pilot pocket pony puppy pantry pool pedal pencil pear paper pepper
    plan prawn python
    tape table turtle tent toast ticket tray teddy turkey tool towel tunnel tiger teller
    town train turban`,
  verb: `
    bake blame bounce beat boast bought bury bully betray boil brawl befall blur bother
    burn begin beckon
    save solve sneeze sort shout select sway study survey sell steal stroll stir swear shiver
    spin spawn soften
    fade force freeze fret float forget fray ferry flurry fall falter fasten
    come carve choose cast cheat commit copy carry comply call crawl cancel char cheer confer
    churn
    dive drive decide dart doubt detect deny delay dismay dial drool dispel deter differ
    drown deepen
    poke prove pounce pelt paint permit play parry purify pull prowl propel pour prefer pardon
    take taste tickle tilt trust thwart tidy tarry tell trawl travel taper tamper turn`,
  adjective: `
    bare brave blonde bent blunt bright busy bumpy breezy banal brutal bitter born brown broken
    safe stale simple soft smart silent spry shiny sleepy small social sour super silver
    sworn sudden
    fine false fierce flat first fluent foxy funny frosty full frail formal fair fewer former
    frozen
    cute crude coarse curt cozy crazy clumsy cool cruel casual clear clever clean
    dire dense docile deft decent dewy dizzy drowsy dull droll dismal dear dapper
    pale prime polite past potent puny picky pretty papal postal poor polar proper plain proven
    tame tense triple taut tight tiny tasty tricky tall total tribal tender`,
};

export const PLACE_BANK = {
  animal: `
    bear bison beaver crow camel cougar pony panda parrot seal snake spider toad tiger turtle`,
  food: `
    bean bread banana cake candy carrot pear pizza potato soup salad sundae taco toast tomato`,
  place: `
    barn beach bakery city coast castle park plaza palace shop store school town tower temple`,
};

export const LENGTHS = [4, 5, 6].map((length) => ({ id: String(length), label: `${length} letters`, length }));
export const letters = (text) => toValues(...text);

export const toList = (bank) => Object.entries(bank).flatMap(([kind, words]) =>
  words.trim().split(/\s+/).map((word) => ({ word, kind })));

// For an attribute's `verbs`.
export const STARTS = ['starts with', 'start with', 'start with'];
export const ENDS = ['ends with', 'end with', 'end with'];

const slotOf = ({ word, kind }, parts) =>
  parts.map((part) => ({
    kind, first: word[0], last: word.at(-1), length: String(word.length),
  })[part]).join(' ');

/** A map from a combination, such as "noun b e 4", to its word. */
export function bySlot(list, parts) {
  const slots = new Map();
  for (const entry of list) {
    const slot = slotOf(entry, parts);
    if (!slots.has(slot)) slots.set(slot, entry.word);
  }
  return slots;
}

/** What to show for a combination with no word, such as "f···y". */
export const pattern = ({ first, last, length }) => {
  const end = last?.id ?? '';
  return first.id + '·'.repeat(length.length - 1 - end.length) + end;
};

/** Reads "fizzy adjective, bonk verb" and so on. Returns the words, and what couldn't be read. */
export function parseOwn(text) {
  const kinds = { n: 'noun', v: 'verb', a: 'adjective' };
  const words = [];
  const problems = [];
  for (const item of text.toLowerCase().split(/[\n,;]+/).map((part) => part.trim()).filter(Boolean)) {
    const [, word, kind] = item.match(/^([a-z]{4,6})\s+(n|v|a)[a-z]*\.?$/) ?? [];
    if (word) words.push({ word, kind: kinds[kind] });
    else problems.push(item);
  }
  return { words, problems };
}
