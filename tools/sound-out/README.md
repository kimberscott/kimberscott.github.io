# Sound it out: recording tools

These make the recordings used by the page in `public/files/sound-out/`. They
are not part of the website.

## Try the page

Run `npm run dev` and open http://localhost:4321/files/sound-out/index.html.

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open one
of the "Network" addresses it prints, followed by `/files/sound-out/index.html`.
If the computer has both a cable and Wi-Fi, the cable's address is usually faster.

## Record

Recordings live in `~/sound-out-recordings`, outside the repository, so they are
never committed. Make that folder once, and back it up. To use another folder,
for another voice say, set `SOUND_OUT_RECORDINGS` to its address.

1. Run `tools/sound-out/start.sh` and open http://localhost:8173/.
2. Choose a batch and press Start. It asks for one thing at a time and moves on
   by itself, stopping if a take is quiet, too loud, short or unsteady. Stop
   whenever you like: it carries on from there next time.
3. Open "Compare takes" and choose the best of each by ear. "As used" plays a
   take the way the page will.

Most sounds that can be held are asked for twice: stretched inside a word, which
is easier to say naturally, and alone. The steady part of the stretched word is
found and offered as a take of the sound. If it chose badly, "Adjust" beside the
word changes which part is used.

Recording again adds a take and never replaces one. The newest take without a
problem becomes the best until you choose another.

## Add sounds and words to the page

1. Add words to `WORDS` in `public/files/sound-out/sounds.js`. A new sound also
   goes in `SOUNDS` there.
2. Run `node tools/sound-out/export.mjs` to make the small files the page loads.
   These are public once pushed.

What the recording pages ask for is all in `prompts.js`: the batches, their whole
words, the words to stretch, and the instructions.

## Check the sounds

`node --test tools/sound-out/` checks that loops join smoothly, that every word
has the recordings it needs, and that the recording tools work. It doesn't use
or change your recordings.
