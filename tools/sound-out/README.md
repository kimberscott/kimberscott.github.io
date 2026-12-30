# Sound it out: recording tools

These make the recordings used by the page in `public/files/sound-out/`. They
are not part of the website.

## Try the page

Run `npm run dev` and open http://localhost:4321/files/sound-out/index.html.

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open one
of the "Network" addresses it prints, followed by `/files/sound-out/index.html`.
If the computer has both a cable and Wi-Fi, the cable's address is usually faster.

## Add or replace a sound

1. Add the sound or word to `public/files/sound-out/sounds.js`. For a sound, also
   add what to say to `prompts.js`.
2. Run `tools/sound-out/start.sh` and open http://localhost:8173/ to record it.
   "As used" plays it the way the page will. Choose the best take.
3. Run `node tools/sound-out/export.mjs` to make the small files the page loads.
   These are public once pushed.

Recordings are kept in `recordings/`, which git ignores, so back that folder up.

If a vowel sounds wrong said alone, stretch it inside a word and take it from
there with `hold-vowel.mjs`. The comment at the top of that file explains how.

## Check the sounds

`node --test tools/sound-out/` checks that loops join smoothly and that every
sound and word has a file.
